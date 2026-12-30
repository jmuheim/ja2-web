#pragma once

#ifdef __EMSCRIPTEN__
#include "Types.h"

// The game state for the page, see WebState.cc. Called by ja2_pump_frame after each frame.
void ReportWebGameState();

// Where a place of the battlefield is in framebuffer px, also when it is off the view: false then.
bool WebOnView(FLOAT cellX, FLOAT cellY, bool roof, INT32& x, INT32& y);

// Slides the view to a tile, as ja2_look_at_tile does; mark: the state's look then points it out.
void WebLookAtTile(INT32 grid, bool mark);
#endif
