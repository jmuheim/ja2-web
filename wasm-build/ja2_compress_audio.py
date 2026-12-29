#!/usr/bin/env python3
"""
ja2_compress_audio.py - shrink the audio inside Jagged Alliance 2 SLF archives.

Every *.wav entry in the chosen SLF archives is re-encoded to MP3 (LAME VBR), but
KEEPS its .wav name. JA2 Stracciatella decodes sound through miniaudio, which
detects the format from the file content (WAV, FLAC, MP3, Ogg Vorbis), so the
game plays the MP3 data under the old name.

Why MP3 and not Ogg Vorbis: the engine seeks the decoder before every ring-buffer
refill. miniaudio 0.11.9, which is built into the engine, lands a Vorbis seek at
half the target position, so every sound longer than the ring buffer (about 11 s)
jumps back. Its MP3 decoder seeks exactly and cheaply, for speech, sound effects
and music alike.

sounds.slf and ambient.slf stay WAV by default: they hold the sounds the game plays
in a loop (the helicopter, machines, water). An MP3 decodes about 75 ms longer than
its WAV (50 ms encoder delay at the start, padding at the end), and the engine's
MP3 decoder plays both, so every loop had a gap.

The input must be the original Data folder: entries that are not RIFF WAV (for
example already compressed ones) are kept unchanged. The input folder is never
modified: the result goes to a new folder. Files other than the chosen archives
are copied unchanged.

Usage:
    python3 wasm-build/ja2_compress_audio.py <Data folder> <output folder> [options]

Example:
    python3 wasm-build/ja2_compress_audio.py ~/ja2/Data ~/ja2-small/Data

Requires: Python 3.8+ and ffmpeg with libmp3lame (Homebrew's ffmpeg has it).
"""

import argparse
import concurrent.futures
import os
import shutil
import struct
import subprocess
import sys

HEADER_BYTES = 532
ENTRY_BYTES = 280
STATE_OK = 0

# Not sounds and ambient: their loops need the exact length of a WAV (see above).
DEFAULT_ARCHIVES = ["speech", "npc_speech", "battlesnds", "music"]
SFX_ARCHIVES = {"sounds.slf", "battlesnds.slf", "ambient.slf"}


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


# ----------------------------------------------------------------------- ffmpeg

def check_tools():
    try:
        out = subprocess.run(["ffmpeg", "-hide_banner", "-encoders"],
                             capture_output=True, text=True, check=True).stdout
    except (OSError, subprocess.CalledProcessError):
        sys.exit("ffmpeg was not found. Install it with: brew install ffmpeg")
    if "libmp3lame" not in out:
        sys.exit("This ffmpeg has no libmp3lame encoder. Install one that has it: brew install ffmpeg")


def to_mp3(wav, quality):
    """Encode WAV bytes to MP3 bytes (LAME VBR, -V quality). Returns None if encoding fails.

    Sample rate and channels stay as they are. No Xing/Info frame and no ID3 tags:
    the engine's MP3 decoder (dr_mp3 0.6.33) does not read them and would play the
    Info frame as extra silence at the start.
    """
    try:
        res = subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error",
                              "-f", "wav", "-i", "pipe:0", "-vn", "-map_metadata", "-1",
                              "-c:a", "libmp3lame", "-q:a", str(quality),
                              "-write_xing", "0", "-id3v2_version", "0",
                              "-f", "mp3", "pipe:1"],
                             input=wav, capture_output=True, timeout=300)
    except (OSError, subprocess.TimeoutExpired):
        return None
    mp3 = res.stdout
    if res.returncode != 0 or len(mp3) < 2 or mp3[0] != 0xFF or (mp3[1] & 0xE0) != 0xE0:
        return None
    return mp3


# ------------------------------------------------------------------------- work

def human(n):
    return f"{n / 1048576:,.1f} MB"


def compress_archive(src, dst, quality, label, jobs):
    header, entries, blob = read_slf(src)
    payloads = [blob[e["offset"]:e["offset"] + e["length"]] for e in entries]
    todo = [i for i, e in enumerate(entries)
            if e["state"] == STATE_OK and e["name"].lower().endswith(".wav")]

    def work(i):
        wav = payloads[i]
        if wav[:4] != b"RIFF":   # already compressed, or not a WAV at all
            return i, None, "not_wav"
        mp3 = to_mp3(wav, quality)
        if mp3 is None:
            return i, None, "failed"
        if len(mp3) >= len(wav):
            return i, None, "bigger"
        return i, mp3, "ok"

    stats = {"ok": 0, "failed": 0, "bigger": 0, "not_wav": 0}
    failed = []
    done = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=jobs) as pool:
        for i, mp3, status in pool.map(work, todo):
            stats[status] += 1
            if mp3 is not None:
                payloads[i] = mp3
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
    print(f"  {stats['ok']} converted to MP3 -V {quality:g}, {stats['bigger']} kept (MP3 not smaller), "
          f"{stats['not_wav']} kept (not a RIFF WAV), {stats['failed']} kept (encoding failed) [{label}]")
    if failed:
        print("  encoding failed on: " + ", ".join(failed[:10]) + (" ..." if len(failed) > 10 else ""))
    if stats["not_wav"]:
        print("  Entries that are not RIFF WAV were left as they are. If the input was already "
              "compressed, start again from the original Data folder.")
    print(f"  {human(before)} -> {human(after)}  ({after / before:.0%})")
    return before, after


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("data", help="your original JA2 Data folder (left unchanged)")
    ap.add_argument("out", help="new Data folder to create")
    ap.add_argument("--archives", default=",".join(DEFAULT_ARCHIVES),
                    help=f"comma-separated SLF names without .slf (default: {','.join(DEFAULT_ARCHIVES)})")
    ap.add_argument("--speech-quality", type=float, default=8,
                    help="LAME VBR quality for speech and other archives, 0 (best) .. 9 (default 8)")
    ap.add_argument("--sfx-quality", type=float, default=4,
                    help="LAME VBR quality for battlesnds, and sounds and ambient if named in --archives (default 4)")
    ap.add_argument("--music-quality", type=float, default=2,
                    help="LAME VBR quality for music (default 2)")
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
        if key == "music.slf":
            quality, label = args.music_quality, "music"
        elif key in SFX_ARCHIVES:
            quality, label = args.sfx_quality, "sfx"
        else:
            quality, label = args.speech_quality, "speech"
        print(f"\n{os.path.basename(src)}")
        b, a = compress_archive(src, dst, quality, label, args.jobs)
        total_before += b
        total_after += a

    if found:
        print(f"\nConverted archives: {human(total_before)} -> {human(total_after)}")
    data_size = sum(os.path.getsize(os.path.join(d, f))
                    for d, _, fs in os.walk(dst_root) for f in fs)
    print(f"New Data folder: {human(data_size)}  ({dst_root})")


if __name__ == "__main__":
    main()
