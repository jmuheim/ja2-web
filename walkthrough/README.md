# Walkthrough: research and proposal

Groundwork for an in-game guide of our own: tips per sector and per screen that spoil as little as possible, with more detail only when the player asks for it. See the idea in [decisions/2026-12-15-walkthroughs-in-game-idea.md](../decisions/2026-12-15-walkthroughs-in-game-idea.md).

- [sources.md](sources.md): the rated sources, best first.
- [coverage.md](coverage.md): which source covers which sector, screen and topic, and the gaps.
- [notes/](notes/): facts collected per region, with sources and contradictions; the basis for the guide.
- [guide/](guide/): the guide itself, in our own words: north, west, south, and screens and mechanics (first draft 2026-12-19: 91 places, 182 tips); since 2026-12-29 also [how-to.md](guide/how-to.md): money, repairs, traps, locks, healing, and the obscure tips ([decision](../decisions/2026-12-29-obscure-tips.md)); 103 places, 278 tips.
- `raw/`: saved copies of sources, for rating only. Ignored by git, never committed.

**Game version:** the original JA2 (English data, Gold patch level) in JA2 Stracciatella. No 1.13, Unfinished Business or Wildfire. A statement that differs in 1.13 or a mod is marked.

**Copyright:** no text from the sources enters the repository. Facts are written down in our own words, each with its source (URL and section). The guide itself is written in our own words too, because the repository may become public.

## Proposal: spoiler levels 0–3

Each tip has up to four levels. The guide shows level 0 at once and each further level only after a tap on that tip. A tap opens one level at a time, so the player never skips past what they wanted to see.

| Level | Name | Gives away | Rule of thumb |
|---|---|---|---|
| 0 | Orientation | Nothing the game does not already show. | What the strategic map, the sector info box or the laptop tell anyway: town, SAM site, mine, airport, whether militia can be trained. |
| 1 | Nudge | That there is something to find, and roughly what kind. | One sentence, no names, no places inside the sector. |
| 2 | Direction | Who or where, but not how it plays out. | Names a person, building or item, and the sector. |
| 3 | Solution | Everything: steps, choices, rewards, consequences, timing. | May name exact dialogue choices and what is lost otherwise. |

**Example, all four levels from the same place (Omerta, A9/A10).** The facts are illustrative and still have to be checked against the sources before they go into the guide:

- **Level 0:** A9 and A10 are Omerta, where you land. A small town without a mine; you cannot train militia here.
- **Level 1:** The local resistance does not trust strangers. Someone in town can vouch for you.
- **Level 2:** Fatima in A9 carries a letter from Enrico. The rebels are in a hideout below A10.
- **Level 3:** Talk to Fatima and let her take the letter to the hideout, then follow her down. Once Miguel has read it, the rebels work with you: Ira joins for free, and Miguel and others can join later. If Fatima is hurt or the town turns hostile, the rebels stay closed.

The category chip of a tip (see the idea file) is shown together with level 0. Only `essential` and `warning` are visible by default; the player switches the other categories on.

## Proposal: data format

### Keys: how the guide finds the current place

The guide is keyed by what the app can detect:

| Place | Detected through | Key | Examples |
|---|---|---|---|
| Surface sector | engine log `Loading map: …` with the map file name | sector, upper case | `A9`, `P3` |
| Underground level | same, file name with `_b1` … `_b3` | sector + level | `A10_B1`, `H8_B3` |
| Alternate map | same, file name with `_a` (or Meduna's `p3_m`) | the base key; the variant is noted inside the entry | `E13_b1_a.dat` → `E13_B1` |
| Screen | `window.__ja2Screen` (screen constants in `page/side-panel.js`) | `screen:` + name | `screen:map`, `screen:tactical`, `screen:shop`, `screen:laptop` |
| Laptop page | laptop mode, if the app can read it (open, see coverage.md) | `screen:laptop/` + page | `screen:laptop/aim`, `screen:laptop/imp` |
| General topic | not detected; chosen from the guide's index | `topic:` + name | `topic:militia`, `topic:interrupts` |

A place without an entry of its own (most mine levels, most wilderness sectors) shows the entry of its mine or town if it has one, otherwise only its name. On the strategic map the guide opens at the sector selected there; everywhere the player can pick another one on the guide's own map.

### Shipped file

One JSON file, `guide.json`, next to `index.html`. It is added to `OTHER_FILES` in `sw.js`, so it is cached at install and works offline even if the guide was never opened (today `sw.js` caches other files only after their first fetch). Estimated size: a few hundred KB, much less gzipped (`server.py` serves `.gz` siblings).

```json
{
  "version": 1,
  "game": "JA2 original, Gold patch level, JA2 Stracciatella",
  "categories": {
    "essential":   { "label": "Essential",   "default": true },
    "warning":     { "label": "Warning",     "default": true },
    "recommended": { "label": "Recommended", "default": false },
    "subquest":    { "label": "Side quest",  "default": false },
    "loot":        { "label": "Loot",        "default": false },
    "recruit":     { "label": "Recruit",     "default": false },
    "secret":      { "label": "Secret",      "default": false },
    "mechanic":    { "label": "How it works","default": false }
  },
  "places": {
    "A9": {
      "name": "Omerta",
      "kind": "town",
      "summary": "Level-0 text: what the map shows anyway.",
      "related": ["A10", "A10_B1"],
      "tips": [
        {
          "id": "omerta-letter",
          "category": "essential",
          "flags": ["missable"],
          "levels": ["Level 1 text", "Level 2 text", "Level 3 text"],
          "disputed": "Optional: the sources disagree; the variants, each with its source.",
          "differs": "Optional: how 1.13 or a mod differs.",
          "sources": [
            { "url": "https://example.org/omerta", "section": "Omerta" }
          ]
        }
      ]
    },
    "screen:laptop/imp": { "name": "I.M.P.", "kind": "screen", "summary": "…", "tips": [] },
    "topic:militia":     { "name": "Militia", "kind": "topic", "summary": "…", "tips": [] }
  }
}
```

- `levels` holds levels 1–3; level 0 is the place's `summary`. A tip may have fewer than three levels.
- `flags`: `missable`, `time-limited`.
- `disputed`: where the sources contradict each other, the guide names the variants and does not decide (decided 2026-12-19, see the idea file). The overlay shows it as a short note under the tip.
- `sources` is kept in the shipped file, so the guide can show where a fact comes from and so it can be checked later.
- The player's choices (which categories are on, which levels are open) are a per-viewer convenience and live in `localStorage`, wrapped in try/catch.

### Authoring

The guide is written in Markdown, one file per region in [guide/](guide/), and built into `guide.json` by a small script (Python, standard library only) when it is integrated. Markdown gives readable diffs; the script is written together with the overlay.

```markdown
# South: Alma, Balime, Tixa, Orta, Meduna

## H13 · Alma
kind: town
summary: Level 0 text: what the map shows anyway.

### alma-detonator · warning · missable
1. Level 1 text.
2. Level 2 text.
3. Level 3 text.
disputed: Optional; the variants, each with its source.
sources: P §5.3; DE walkthrough/h13
```

- `## <key> · <name>` starts a place. Keys as in the table above.
- `kind:` one of `town`, `sam`, `mine`, `underground`, `wilderness`, `special`, `screen`, `topic`. `hidden: yes` keeps a place out of the guide's index until it is found in the game being played (secret sectors such as Tixa and Orta).
- `### <id> · <category> · <flags>` starts a tip. The numbered lines are levels 1–3.
- `sources:` uses the tags from [notes/README.md](notes/README.md); the build resolves them to URLs.
- `quest:` (optional) ties a tip to one of the engine's quests, by the slugs in `QUESTS` in [build-guide.py](build-guide.py). The guide's Quests tab lists the tips of each quest.
- `done:` (optional) says when the [live game data](../decisions/2026-12-19-live-game-data-in-the-guide.md) shows that the tip no longer applies; the guide then folds it away. Conditions joined by ` and `: `quest <slug>` (done), `recruited <name>`, `dead <name>`, `fact <number> (<what it means>)` (`Facts.h`; stored facts and those `CheckFact` works out from the game's state, not those that belong to a conversation, see "Limits" in the decision), `cleared <sector>` (no enemies there now), `found <sector>` (a secret place found). Names are the nicknames in the game data.
- No gestures of our touch controls (long press, two taps, two fingers): they can be switched off and do not exist with a mouse. Say what to do ("use it on the wounded merc") and name the game's own buttons and menus.
- Statements that hold only before patch 1.05 (bugs, exploits) or only in 1.13 are left out.

## Open work

State of 2026-12-19:

1. **GameFAQs facts:** merged 2026-12-19 from [notes/gamefaqs.md](notes/gamefaqs.md): 24 new tips (233 in all) and additions to existing tips and `disputed:` lines. Left out on purpose: early-patch bugs and exploits (ND is written for 1.03, BR for 1.0, see the version notes there), the helicopter fees and BR's mine base values (1.0x figures from memory), and statements too vague to use (army stations holding gear, two trainers sharing leadership). Three of the bug reports were checked against the Stracciatella source (master of 2026-12-18) and do not hold there, see "Checked in the source" in [notes/gamefaqs.md](notes/gamefaqs.md): the nugget and item respawns, the loyalty loss for taking nuggets, and the Kingpin gas kill.
2. **Fandom not mined yet:** the wiki is rated in [sources.md](sources.md) (CC BY-SA; quests, NPCs, sectors, traders). Its quest and NPC pages could fill gaps and settle disputes. Plain fetches get HTTP 402; it opens in the user's Chrome.
3. **Gaps no source fills:** the laptop pages Finances, History, Florist and Funeral; most mine levels and wilderness sectors (see [coverage.md](coverage.md)).
4. **Build script and overlay:** done 2026-12-19. After editing `guide/*.md`, run `python3 walkthrough/build-guide.py`; it checks the format and writes `guide.json`. See [the decision](../decisions/2026-12-19-guide-overlay.md).
5. **Detecting the place and screen:** done 2026-12-19 without an engine change: the sector from the maps the engine reads, the laptop page from the graphics it reads, the screen through `__ja2Screen`. A new laptop page key (`screen:laptop/<page>`) only works if `LAPTOP_PAGES` in `guide.js` knows the page; the funeral home is detected as `funeral` and has no entry yet.
