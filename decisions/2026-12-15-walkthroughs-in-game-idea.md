# Walkthroughs and guides one tap away, with tips for the current sector

- **Status:** in progress: sources rated and a first guide written in [walkthrough/](../walkthrough/) (2026-12-19); the overlay is built and finds the sector without an engine change, see [The in-game guide](2026-12-19-guide-overlay.md) (2026-12-19)
- **Date:** 2026-12-15

## Idea

1. **A link collection:** walkthroughs, guides and wikis for JA2, always one tap away. *(Superseded 2026-12-19: no outside pages in a frame, see below.)*
2. **Later, a walkthrough of our own:** written from what the known guides say, split by sector, so the overlay can show tips for the sector the player is in.

## Context

- **There is a model for the overlay:** the Log button already opens a page in a full-screen frame over the running game, with a Close button (see [Show the engine log](2026-12-14-engine-log-on-options-screen.md)).
- **The page can probably learn the current sector without an engine change:** the engine logs `Loading map: {}` when it loads a map (the text is in the build). The engine's output reaches the page through `print`/`printErr` in `index.html`, and its log goes to `ja2.log`. Whether this line is written at the default log level, and where it shows up, remains to be checked.
- **Memory on the iPad is tight** (see [Live with the iPad memory limit for now](2026-12-13-ipad-memory-limit.md)). A large website with ads in a frame takes memory from the same page, and iPadOS may kill the game.
- **Offline play:** the game runs without a network. Outside pages need one; our own walkthrough could be cached by the service worker.

## Possible shape

- **Opening it:** a small button that is always there in the tactical view and on the strategic map (e.g. among the helper buttons of [Floating panel pieces](2026-12-15-floating-panel-pieces-idea.md)), or next to the Log button on the options screen.
- **Link collection:** a short page of our own with the links, opened in the frame. A link goes into the frame if the site allows framing, otherwise into a new tab (Safari's in-app view in the home-screen app).
- **Walkthrough of our own:** one entry per sector (e.g. A9, B13, underground sectors like `A10_B1`), each with a short tip first and the full solution behind a further tap, so it does not spoil more than wanted. The overlay opens at the current sector, and the player can browse the other sectors too.

## No outside pages in a frame (decided by the user, 2026-12-19)

The guide is a page of our own, shown over the game and cached for offline play. Outside sites are not embedded in a frame: the sources serve only as the basis for our own text. If a link collection is kept at all, its links open in a new tab. This drops the framing check for sources and avoids loading heavy outside pages into the memory the game needs on the iPad.

## Contradicting sources are named, not settled (decided by the user, 2026-12-19)

Where the sources disagree (e.g. when Vince joins, enemy counts, a possible Skyrider sector), the guide does not try to find out in the game who is right; that would never end. It says that the sources differ and gives the variants with their sources.

## Tip categories (suggested by the user, 2026-12-16)

Each tip gets a category besides its spoiler level. The category says what kind of tip it is, the level says how much it gives away; they are independent. A first list, to be refined when the guide is planned:

- **essential:** needed to get on in the main story.
- **recommended:** not required, but makes the game much easier (mercs, militia, equipment).
- **subquest:** a side quest, with its trigger and reward.
- **loot:** extra or hidden items, shops and stock.
- **recruit:** a person who can be hired or won over.
- **secret:** easter eggs and hidden places.
- **warning:** something that can be missed for good, a trap, a point of no return, a known bug.
- **mechanic:** how a rule or a screen works.

Possible extra flags on a tip instead of categories: `missable`, `time-limited`, and the game version a statement holds for (original, differs in 1.13 or a mod).

A category label gives something away by itself: a "secret" chip on a sector tells the player that there is a secret. So the player can choose which categories are shown. **Decided by the user, 2026-12-16:** `essential` and `warning` are shown by default, because the tips appear only when the player opens the guide and can be ignored completely; the other categories stay hidden until the player switches them on.

## Work to investigate

- **Collect the sources:** candidates are the JA2 guides on GameFAQs, the Jagged Alliance wiki on Fandom and the Bear's Pit forum (ja-galaxy-forum.com). Links still to be collected and checked.
- **Framing:** many sites forbid being shown in a frame (`X-Frame-Options`, CSP `frame-ancestors`). Check each source.
- **Copyright:** the guides belong to their authors. Our own walkthrough must be written in our own words, with the sources named, and must not copy their text. This matters even more if the repository becomes a [public fork](2026-12-14-public-fork-of-ja2-web.md).
- **The sector name:** whether `Loading map:` gives the file name (`A9.DAT`) or something else, and what to show on the strategic map, where no map is loaded (probably the last sector loaded).
- **Where the walkthrough lives:** a data file served next to `index.html` and cached for offline play.

## Reminder: sources the user still has to deliver by hand

The 2026-12-16 research session could not read these three sources: the sites refuse automated fetches (Fandom HTTP 402, StrategyWiki and GameFAQs HTTP 403). They are not rated yet. When the work on the guide continues, ask the user for them first:

- **Jagged Alliance Wiki on Fandom** (jaggedalliance.fandom.com): the pages for Jagged Alliance 2, the towns, SAM Site, Character creation, and the category pages for sectors, quests and NPCs.
- **StrategyWiki** (strategywiki.org): the Jagged Alliance 2 table of contents and the walkthrough pages per town.
- **GameFAQs** (gamefaqs.gamespot.com): the list of FAQs for Jagged Alliance 2 (PC), and the FAQ by "ND" (2002), of which only a Scribd copy without text was reachable.

What is needed from each: the saved page (browser "Save as" or "Print to PDF") so the source can be rated for coverage, depth, version (original, 1.13 or a mod), spoilers and licence. The framing headers of these sites are unknown too, because the Cloudflare check page hides them; the user can read them in the browser's developer tools (Network tab, response headers of the page).

Also to assess, suggested by the user and not fetched yet: the beginner tips on the German fan site `https://www.jaggedalliance.de/ja2/tips/anfangstips.shtml`. The research found that jas-guide.pages.dev says its walkthrough is a translation of this site, and it has a page "General Tips from Dr. Kill" (`/en/resources/jaggedalliance.en/tips/anfangstips`); whether that page is the translation of this one is not checked. One survey agent reported an invalid SSL certificate on jaggedalliance.de, so reachability, framing and licence still need checking. Compare the original with the translation, because the translation is licensed CC BY-NC-ND.

The saved pages go into a folder that git ignores (add it to `.gitignore` first), because they must not enter the repository.

## Open questions

- Which sources go into the link collection?
- How much should the sector tips give away by default: a hint, or the full solution?
