# "Hint", not "tip"

- **Status:** implemented
- **Date:** 2026-12-30

## Context

The guide called its entries "tips", and the first step of each one a "hint" ("Tap for a hint"). Two words for nearly the same thing. The user on 2026-12-30: use "hint" everywhere instead of "tip".

## Decision

- **Everything players read says "hint":** the guide, the list on the battlefield, the start page, the README and the list of changes. "Tap for a hint", "Tap for more" and "Tap for the solution" stay.
- **Sources keep their own word** (user, the same day: in a citation the original's "Tipp" is fine, otherwise "hint"): "GameStar 8/1999 Tipp 7", because the magazine is German, and "GameFAQs §8 tip 3". So a player finds the place in the source. For a few hours they were cited as "no. 7". `build-guide.py` writes the "Tipp"; the source lines in `walkthrough/guide/` say `GS tip 7`. Addresses with `/tips/` in them stay as they are.
- **The code still says `tip`:** class names, `data-tip`, the key `tips` in `guide.json`, and the notes on how the guide is written. Nobody who plays sees them, and renaming them would touch the build script, the data, the page and the tests for nothing.
- **Older decisions** keep their words and file names.
