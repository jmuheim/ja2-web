#ifndef MAINMENUSCREEN_H
#define MAINMENUSCREEN_H

#include "ScreenIDs.h"


void InitMainMenu(void);
void ClearMainMenu(void);
// As the button "Continue saved game", and then the quick save at once
void QuickLoadFromMainMenu();

ScreenID MainMenuScreenHandle(void);

#endif
