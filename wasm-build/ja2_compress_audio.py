#!/usr/bin/env python3
"""
ja2_compress_audio.py - shrink the audio inside Jagged Alliance 2 SLF archives.

Every *.wav entry in the chosen SLF archives is re-encoded to Ogg Vorbis, but
KEEPS its .wav name. JA2 Stracciatella decodes sound through miniaudio, which
detects the format from the file content (WAV, MP3, FLAC, Ogg Vorbis), so the
game plays the Vorbis data under the old name.

music.slf is converted to FLAC by default instead (lossless, about half the
size): the engine re-seeks the decoder before every buffer refill, and Vorbis
seeking in miniaudio re-decodes from the start of the track, so long music
tracks stutter. FLAC seeks within the current frame for free.

The input Data folder is never modified: the result goes to a new folder.
Files other than the chosen archives are copied unchanged.

Usage:
    python3 ja2_compress_audio.py <Data folder> <output folder> [options]

Example:
    python3 ja2_compress_audio.py ~/ja2/Data ~/ja2-small/Data

Requires: Python 3.8+ and ffmpeg. Encoding uses ffmpeg's libvorbis if it has
it; otherwise ffmpeg decodes to PCM and sox encodes the Vorbis (recent Homebrew
ffmpeg builds ship without libvorbis: brew install sox).
"""

import argparse
import concurrent.futures
import os
import shutil
import struct
import subprocess
import sys
import tempfile

HEADER_BYTES = 532
ENTRY_BYTES = 280
STATE_OK = 0
OGG_MAGIC = b"OggS"
FLAC_MAGIC = b"fLaC"

DEFAULT_ARCHIVES = ["speech", "npc_speech", "music"]
SFX_ARCHIVES = {"sounds.slf", "battlesnds.slf", "ambient.slf"}

ENCODER = None   # "ffmpeg" (libvorbis) or "sox", set by check_tools()


# --------------------------------------------------------------------------- SLF

def read_slf(path):
    """Return (header bytes, list of entries, whole file bytes).

    Each entry is a dict: name, offset, length, state, raw (the 280 raw bytes).
    Layout follows rust/stracciatella/src/file_formats/slf.rs.
    """
    with open(path, "rb") as f:
        blob = f.read()
    if len(blob) < HEADER_BYTES:
        raise ValueError(f"{path}: too small to be an SLF archive")
    header = blob[:HEADER_BYTES]
    num_entries = struct.unpack_from("<i", header, 512)[0]
    if num_entries <= 0:
        raise ValueError(f"{path}: unexpected number of entries {num_entries}")
    table_start = len(blob) - num_entries * ENTRY_BYTES
    if table_start < HEADER_BYTES:
        raise ValueError(f"{path}: entry table does not fit in the file")
    entries = []
    for i in range(num_entries):
        raw = blob[table_start + i * ENTRY_BYTES: table_start + (i + 1) * ENTRY_BYTES]
        name = raw[:256].split(b"\0", 1)[0].decode("latin-1")
        offset, length = struct.unpack_from("<II", raw, 256)
        state = raw[264]
        if offset + length > table_start:
            raise ValueError(f"{path}: entry {name!r} points outside the data area")
        entries.append({"name": name, "offset": offset, "length": length,
                        "state": state, "raw": raw})
    return header, entries, blob


def write_slf(path, header, entries, payloads):
    """Write an SLF with the original header and entry order, new data and offsets."""
    tmp = path + ".tmp"
    with open(tmp, "wb") as f:
        f.write(header)
        new_raw = []
        for entry, data in zip(entries, payloads):
            offset = f.tell()
            f.write(data)
            raw = bytearray(entry["raw"])
            struct.pack_into("<II", raw, 256, offset, len(data))
            new_raw.append(bytes(raw))
        for raw in new_raw:
            f.write(raw)
    os.replace(tmp, path)


# ------------------------------------------------------------------ ffmpeg / sox

def check_tools():
    global ENCODER
    try:
        out = subprocess.run(["ffmpeg", "-hide_banner", "-encoders"],
                             capture_output=True, text=True, check=True).stdout
    except (OSError, subprocess.CalledProcessError):
        sys.exit("ffmpeg was not found. Install it with: brew install ffmpeg")
    if "libvorbis" in out:
        ENCODER = "ffmpeg"
        return
    try:
        fmts = subprocess.run(["sox", "-h"], capture_output=True, text=True).stdout
    except OSError:
        fmts = ""
    if "vorbis" not in fmts:
        sys.exit("This ffmpeg has no libvorbis encoder and sox with Vorbis support was "
                 "not found. Install sox: brew install sox")
    ENCODER = "sox"


def probe_channels(wav):
    """Channel count of a WAV held in memory (None if unknown)."""
    if wav[:4] != b"RIFF" or wav[8:12] != b"WAVE":
        return None
    pos = 12
    while pos + 8 <= len(wav):
        chunk_id = wav[pos:pos + 4]
        size = struct.unpack_from("<I", wav, pos + 4)[0]
        if chunk_id == b"fmt " and pos + 12 <= len(wav):
            return struct.unpack_from("<H", wav, pos + 10)[0]
        pos += 8 + size + (size & 1)
    return None


def run(cmd, data):
    try:
        res = subprocess.run(cmd, input=data, capture_output=True, timeout=300)
    except (OSError, subprocess.TimeoutExpired):
        return None
    return res.stdout if res.returncode == 0 else None


def to_vorbis(wav, quality, mono):
    """Encode WAV bytes to Ogg Vorbis bytes. Returns None if encoding fails."""
    ac = ["-ac", "1"] if mono else []
    if ENCODER == "ffmpeg":
        ogg = run(["ffmpeg", "-hide_banner", "-loglevel", "error",
                   "-f", "wav", "-i", "pipe:0", "-vn",
                   "-c:a", "libvorbis", "-q:a", str(quality)] + ac +
                  ["-f", "ogg", "pipe:1"], wav)
    else:
        # ffmpeg decodes anything (PCM, IMA ADPCM, ...) to 16-bit PCM; sox encodes.
        # A WAV written to a pipe has no final length, hence --ignore-length.
        pcm = run(["ffmpeg", "-hide_banner", "-loglevel", "error",
                   "-f", "wav", "-i", "pipe:0", "-vn"] + ac +
                  ["-c:a", "pcm_s16le", "-f", "wav", "pipe:1"], wav)
        ogg = pcm and run(["sox", "-V1", "--ignore-length", "-t", "wav", "-",
                           "-t", "ogg", "-C", str(quality), "-"], pcm)
    if not ogg or not ogg.startswith(OGG_MAGIC):
        return None
    return ogg


def to_flac(wav):
    """Encode WAV bytes to FLAC bytes (lossless). Returns None if encoding fails.

    Written to a real file, not a pipe: only then can ffmpeg go back and fill in
    the SEEKTABLE and the total length in STREAMINFO. The engine re-seeks the
    decoder before every ring-buffer refill; with a seek table that is cheap,
    while Vorbis (stb_vorbis push mode in miniaudio) re-decodes from the start
    of the track each time, which makes long music tracks stutter.
    """
    fd, path = tempfile.mkstemp(suffix=".flac")
    os.close(fd)
    try:
        res = subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
                              "-f", "wav", "-i", "pipe:0", "-vn",
                              "-c:a", "flac", "-compression_level", "8", path],
                             input=wav, capture_output=True, timeout=300)
        if res.returncode != 0:
            return None
        with open(path, "rb") as f:
            flac = f.read()
    except (OSError, subprocess.TimeoutExpired):
        return None
    finally:
        os.unlink(path)
    return flac if flac.startswith(FLAC_MAGIC) else None


# ------------------------------------------------------------------------- work

def human(n):
    return f"{n / 1048576:,.1f} MB"


def compress_archive(src, dst, quality, force_mono, jobs, music, flac=False):
    header, entries, blob = read_slf(src)
    payloads = [blob[e["offset"]:e["offset"] + e["length"]] for e in entries]
    todo = [i for i, e in enumerate(entries)
            if e["state"] == STATE_OK and e["name"].lower().endswith(".wav")]

    def work(i):
        wav = payloads[i]
        if wav[:4] in (OGG_MAGIC, FLAC_MAGIC):   # already converted earlier
            return i, None, "already"
        if flac:
            ogg = to_flac(wav)
        else:
            channels = probe_channels(wav)
            mono = force_mono or channels == 1
            ogg = to_vorbis(wav, quality, mono)
        if ogg is None:
            return i, None, "failed"
        if len(ogg) >= len(wav):
            return i, None, "bigger"
        return i, ogg, "ok"

    stats = {"ok": 0, "failed": 0, "bigger": 0, "already": 0}
    failed = []
    done = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=jobs) as pool:
        for i, ogg, status in pool.map(work, todo):
            stats[status] += 1
            if ogg is not None:
                payloads[i] = ogg
            if status == "failed":
                failed.append(entries[i]["name"])
            done += 1
            if done % 200 == 0 or done == len(todo):
                print(f"\r  {done}/{len(todo)} files", end="", flush=True)
    print()
    write_slf(dst, header, entries, payloads)

    # Re-read what we wrote: same entries, same order, data where the table says.
    _, check, out_blob = read_slf(dst)
    assert [e["name"] for e in check] == [e["name"] for e in entries]
    for e, data in zip(check, payloads):
        assert out_blob[e["offset"]:e["offset"] + e["length"]] == data

    before, after = os.path.getsize(src), os.path.getsize(dst)
    label = "music" if music else "sfx" if os.path.basename(src).lower() in SFX_ARCHIVES else "speech"
    codec = "FLAC" if flac else "Vorbis"
    print(f"  {stats['ok']} converted to {codec}, {stats['bigger']} kept ({codec} not smaller), "
          f"{stats['already']} already compressed, {stats['failed']} kept (encoding failed) [{label}]")
    if failed:
        print("  encoding failed on: " + ", ".join(failed[:10]) + (" ..." if len(failed) > 10 else ""))
    print(f"  {human(before)} -> {human(after)}  ({after / before:.0%})")
    return before, after


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("data", help="your JA2 Data folder (left unchanged)")
    ap.add_argument("out", help="new Data folder to create")
    ap.add_argument("--archives", default=",".join(DEFAULT_ARCHIVES),
                    help="comma-separated SLF names without .slf "
                         f"(default: {','.join(DEFAULT_ARCHIVES)}; "
                         "also possible: sounds,battlesnds,ambient)")
    ap.add_argument("--speech-quality", type=float, default=1,
                    help="Vorbis quality for speech and other archives, -1..10 (default 1)")
    ap.add_argument("--sfx-quality", type=float, default=2,
                    help="Vorbis quality for sounds, battlesnds and ambient, -1..10 (default 2)")
    ap.add_argument("--music-format", choices=["flac", "vorbis"], default="flac",
                    help="codec for music.slf (default flac: lossless, about half size, "
                         "seeks cheaply; vorbis is smaller but long tracks stutter "
                         "in the engine because every refill re-decodes from the start)")
    ap.add_argument("--music-quality", type=float, default=3,
                    help="Vorbis quality for music.slf with --music-format vorbis, -1..10 (default 3)")
    ap.add_argument("--mono-speech", action="store_true",
                    help="also downmix stereo files outside music.slf to mono")
    ap.add_argument("--jobs", type=int, default=os.cpu_count() or 4,
                    help="parallel encoder processes (default: number of CPU cores)")
    args = ap.parse_args()

    src_root = os.path.abspath(os.path.expanduser(args.data))
    dst_root = os.path.abspath(os.path.expanduser(args.out))
    if not os.path.isdir(src_root):
        sys.exit(f"Not a folder: {src_root}")
    if dst_root == src_root or dst_root.startswith(src_root + os.sep):
        sys.exit("The output folder must be outside the input Data folder.")
    if os.path.exists(dst_root) and os.listdir(dst_root):
        sys.exit(f"Output folder is not empty: {dst_root}")
    check_tools()
    print(f"Encoder: {'ffmpeg (libvorbis)' if ENCODER == 'ffmpeg' else 'ffmpeg + sox'}")

    wanted = {a.strip().lower() + ".slf" for a in args.archives.split(",") if a.strip()}
    found = {}
    print(f"Copying {src_root}\n     -> {dst_root}")
    for dirpath, dirnames, filenames in os.walk(src_root):
        rel = os.path.relpath(dirpath, src_root)
        os.makedirs(os.path.join(dst_root, rel), exist_ok=True)
        for fn in filenames:
            src = os.path.join(dirpath, fn)
            dst = os.path.join(dst_root, rel, fn)
            if rel == "." and fn.lower() in wanted:
                found[fn.lower()] = (src, dst)       # written by the converter
            else:
                shutil.copy2(src, dst)

    missing = sorted(wanted - set(found))
    if missing:
        print("Not found in the Data folder (skipped): " + ", ".join(missing))

    total_before = total_after = 0
    for key in sorted(found):
        src, dst = found[key]
        music = key == "music.slf"
        quality = (args.music_quality if music else
                   args.sfx_quality if key in SFX_ARCHIVES else args.speech_quality)
        print(f"\n{os.path.basename(src)}")
        b, a = compress_archive(src, dst, quality,
                                force_mono=(args.mono_speech and not music),
                                jobs=args.jobs, music=music,
                                flac=(music and args.music_format == "flac"))
        total_before += b
        total_after += a

    if found:
        print(f"\nConverted archives: {human(total_before)} -> {human(total_after)}")
    data_size = sum(os.path.getsize(os.path.join(d, f))
                    for d, _, fs in os.walk(dst_root) for f in fs)
    print(f"New Data folder: {human(data_size)}  ({dst_root})")


if __name__ == "__main__":
    main()
