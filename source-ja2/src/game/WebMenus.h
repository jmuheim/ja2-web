#pragma once

#ifdef __EMSCRIPTEN__
#include <string>

// The menus the engine has open over the battlefield, for the page, which shows them bigger: see WebMenus.cc.
// Called by ReportWebGameState (WebState.cc): the state's "menus".
void AppendWebMenus(std::string& json);
#endif
