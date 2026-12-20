#pragma once

#include "Types.h"

enum class TacticalTouchUIMode {
	ConfirmMove,
	ConfirmAction,
	ConfirmShoot,
};

void ShowTacticalTouchUI(TacticalTouchUIMode mode);

void HideTacticalTouchUI();

bool IsPointerOnTacticalTouchUI();

void RegisterViewPortPointerPosition(INT16 x, INT16 y);

// The menu's buttons as one rect (framebuffer px) and its mode; false while it is not shown. For the
// page (WebState.cc), which lets touches on it through to the engine.
bool GetTacticalTouchUIRect(SGPRect& rect, TacticalTouchUIMode& mode);

// Mark the menu's buttons dirty, so the next RenderButtons() draws them again. The world, the mercs and
// the names above them are drawn every frame and would cover buttons that are drawn only when dirty.
void MarkTacticalTouchUIDirty();
