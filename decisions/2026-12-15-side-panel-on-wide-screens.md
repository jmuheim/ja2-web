# Side panel on wide screens

- **Status:** implemented; works on the user's iPhone (2026-12-15)
- **Date:** 2026-12-15

## Context

On a phone in landscape (about 2.2:1) the engine renders at least 640×480. The image is scaled down to the screen height, black bars remain left and right, and the bottom panel takes a quarter of the height. The user asked for the merc panel beside the battlefield instead: on the right, switched on automatically.

## Decision

- **Web layer only.** The engine still draws its bottom panel. `index.html` (`sidePanel`) shows the battlefield down to the panel's top edge and the panel in a column on the right, cut into three pieces:
  - team panel: three mercs | three mercs | buttons and radar
  - single-merc panel: portrait, stats and actions | body | pockets and radar
  
  The pieces are stacked at the bottom of the column, at their original size, so the radar row is always at the bottom right. Tried and dropped after the first screenshots: stacking from the top with the height left over filled by scaling the pieces up (the buttons and radar to about 1.8×), because the scaled pieces looked blurred. Stacking from the top at original size was tried too; the user chose the bottom.
- **Automatic, decided at boot** (`sideRes`), because the resolution is fixed then. Battlefield and column share one zoom. The column is 255 framebuffer px wide, and the three single-merc pieces need 420 px of height. The side panel is taken when battlefield and panel come out at least as large as without it, and either larger or with more battlefield in view:

  | Screen (CSS px) | Result |
  |---|---|
  | iPhone in landscape, inside the safe area (about 734×393) | side panel, same zoom as before (0.82); battlefield 640×479 instead of 734×360 framebuffer px |
  | iPhone at full width (852×393) | side panel, zoom 0.94 instead of 0.82 |
  | iPhone SE (667×375) | without: everything would get smaller (0.75 instead of 0.78) |
  | iPad 11" in landscape, every scale factor | without |
  | Desktop 16:9 | without |

  `?side=1` forces it, `?side=0` turns it off, and so does `?res=…`. None of them is remembered.
- **Background:** around the pieces and in the strip under the clipped battlefield, a brown texture instead of black, so the pieces blend in (user's request). It is a seamless SVG tile (`feTurbulence`): darker patches and a light brown grain over the panel's average brown (#2f2417). It is drawn by the browser, not by the engine, and only on the screens with the side panel.
- **Clip:** the canvas gets a `clip-path` at the top of the panel: 120 px for the team panel, 140 px for the taller single-merc panel (the engine leaves black beside it, too). A fixed 140 px would hide the bottom of the Do/Run/X touch menu, which sits on the team panel's top edge.
- **Copy without reading the GPU back:** the engine uploads every frame it draws with one `texSubImage2D` call: the whole frame, BGRA, straight from the wasm heap. A hook on that call converts the panel rows to RGBA and puts the three pieces into the column. In desktop Chrome this costs about 0.6 ms per frame, the upload included.
- **Which panel is up:** 16 pixels of the single-merc panel's top border, which is the same for every merc. They lie outside x 214–534, where the item description box and the stack popups cover the panel. The pieces switch once two frames in a row agree.
- **Input:** a touch on the column is replayed as a touch on the canvas at the same spot of the panel, so the engine stays in touch mode. A long press on a portrait still opens the merc's panel. The replayed touches are plain objects with their own ids. On the desktop, mouse events are replayed the same way; the column stops its own `mouseup`, since SDL listens for it on the whole document. A release reaches the canvas at least 50 ms after its press, because the engine looks at the button once a frame. A quick click to put an item back was lost without that.
- Applies to the tactical screen and the shop. All other screens stay as they were.
- `controls.js`: the arrow pad goes to the battlefield's bottom left, as there is no black strip beside the panel.

## Known limits

- The item description box covers the middle of the single-merc panel and is cut at x 385. The picture, the attachment slots and the stats stay readable, but the description text lines are split across two pieces.
- Panel detection uses the exact colors of the current game data. With other data (another language version, a mod with its own panel art) it may not detect the single-merc panel.
- Not tested: the shop, and the placement panel at sector entry (it would be cut like the team panel).
- After rotating the phone, a restart is needed, as before.

## Alternatives

- **A vertical panel in the engine:** far more work, and engine builds are deferred (see [No engine changes yet](2026-12-13-no-engine-changes-yet.md)).
- **Copy with `drawImage` from the WebGL canvas:** works, but only in the same task right after a frame was drawn. What that read-back costs on iOS is unknown; the `texSubImage2D` copy needs none.
- **Wider pieces (two of 320 px) or a wider column:** on an iPhone the engine's 640 px minimum width would then make everything smaller than before.
- **A switch on the options screen:** the user chose automatic.

## Ideas

- Show the item description box unsplit as an overlay over the battlefield.
- `viewport-fit=cover`, to also use the screen beside the camera cutout (then the column must keep clear of it).
- The pieces as floating windows over a battlefield that fills the screen, see [Floating panel pieces](2026-12-15-floating-panel-pieces-idea.md).
