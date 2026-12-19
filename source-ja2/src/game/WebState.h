#pragma once

#ifdef __EMSCRIPTEN__
// The game state for the page, see WebState.cc. Called by ja2_pump_frame after each frame.
void ReportWebGameState();
#endif
