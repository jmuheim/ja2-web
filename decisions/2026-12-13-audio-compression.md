# Compress the audio inside the SLF archives

- **Status:** superseded by [Encode all audio as MP3](2026-12-14-audio-as-mp3.md) on 2026-12-14 (Vorbis made long sounds jump back)
- **Date:** 2026-12-13

## Decision

`ja2_compress_audio.py` re-encodes the `.wav` entries inside the SLF archives and **keeps their `.wav` names**:

| Archives | Format |
|---|---|
| `speech`, `npc_speech` | Ogg Vorbis, quality 0 |
| `sounds`, `battlesnds`, `ambient` | Ogg Vorbis, quality 2 |
| `music` | FLAC (lossless) |

Command used for the current package:

```sh
python3 ja2_compress_audio.py <JA2>/Data ~/ja2-small2/Data \
  --archives speech,npc_speech,music,sounds,battlesnds,ambient \
  --speech-quality 0
```

## Reasons

- **Why the names can stay `.wav`:** the engine decodes sound with miniaudio, which detects the format from the content (`SoundMan.cc`). The file names are fixed to `.wav` in code and JSON (`Dialogs.cc`, `music.json`).
- **Why music is FLAC, not Vorbis:** Vorbis music stuttered and jumped back every few seconds. The engine seeks the decoder before every ring-buffer refill, about every 1.5 s (`SoundMan.cc`, `FillRingBuffer`). For Vorbis, miniaudio 0.11.9 (stb_vorbis in push mode) decodes from the start of the track for every seek. FLAC (dr_flac) seeks cheaply.
  - *Correction 2026-12-14:* the refill comes every 5.5 s, not 1.5 s. The jumping back was a bug: miniaudio 0.11.9 counts every frame twice while seeking Vorbis and lands at half the target position. It also hit speech lines longer than 10.9 s. See [Encode all audio as MP3](2026-12-14-audio-as-mp3.md).
- **Sound effects get a higher quality than speech:** quality 0 makes gunshots too dull.

## Alternatives

- **Opus:** rejected, the engine has no decoder for it.
- **Music as IMA-ADPCM WAV** (about −30 MB): not done, untested in the engine and noisier.
- **Vorbis music at 48 kHz** (no resampler, so no seeking): rejected, it would stutter again on devices running at 44.1 kHz.

## Result

| | before | after |
|---|---|---|
| Speech | 509 MB | about 175 MB |
| Sound effects | about 35 MB | about 10 MB |
| Music | 100 MB | 59 MB |
| Package | 860 MB | 577 MB (508 MB without videos) |

The graphics archives (maps, tilesets, animations, load screens: about 230 MB) cannot shrink without engine changes.

## Tooling

Homebrew's ffmpeg 8.x has no libvorbis encoder. The script then decodes with ffmpeg to PCM and encodes with sox.
