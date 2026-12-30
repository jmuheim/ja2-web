#pragma once

#ifdef __EMSCRIPTEN__
#include <string>

// The ways out of the loaded sector for the page's icons, see WebExits.cc. Both are called by
// ReportWebGameState (WebState.cc): the state's "exits", and the tap on an icon at the end of the frame.
void AppendWebExits(std::string& json);
void RunWebExit();
#endif
