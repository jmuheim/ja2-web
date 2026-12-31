#pragma once

#include "JA2Types.h"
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

// The spot its buttons stand beside, in framebuffer px. False without buttons.
bool GetTacticalTouchUISpot(SGPPoint& spot);

// Mark the menu's buttons dirty, so the next RenderButtons() draws them again. The world, the mercs and
// the names above them are drawn every frame and would cover buttons that are drawn only when dirty.
void MarkTacticalTouchUIDirty();

// The long press of the page (ja2_long_press in WebState.cc): arm it, so the next finger up on the
// viewport is a long press. HandleTouchLongPressUp() runs at that up and returns true when the long
// press took it instead of the tap.
void ArmTouchLongPress();
bool IsTouchLongPressArmed();                      // between the arming and that up
bool HandleTouchLongPressUp();

// A second tap on the tile of the first one: Do (not for a shot, which has its menu). The down is asked first; if it is
// a second tap the engine's own down handling is skipped, and the up does it.
bool HandleTouchSecondTapDown();
bool HandleTouchSecondTapUp();

// Whether the merc may set out for the tile of a confirmed tap in turn-based combat; says why not.
bool CanConfirmMove(SOLDIERTYPE const& s, GridNo pos);

// Stracciatella's own touch controls (the page's option): its menu beside the target for every tap (Do, Run,
// Item, Aim, Mode, X), and no second tap that does it.
void SetOriginalTouchControls(bool on);
bool AreTouchControlsOriginal();

// The mode of the tap's target (move, action, shoot) while the touch UI stands, with or without buttons.
bool GetTacticalTouchUITarget(TacticalTouchUIMode& mode);

// Whether the pointer is on a vehicle a merc can get into (a second tap there is no double click).
bool IsPointerOnEnterableVehicle();

// Makes the mercs about to move run (not crouched or prone ones); returns how many. The page calls it
// before the mouse double click of its double tap (ja2_run_next in WebState.cc).
int RunNextMove();

// The page's drag (ja2_band_next in WebState.cc) is about to draw the rubber band with the mouse: until the band is
// there, the cursor under the pointer is not drawn (Interface_Cursors.cc). Only the drawing: the modes, the cursor's
// kind and what a click does stay as they are. False where no band can come, and with Stracciatella's own controls.
bool ArmRubberBand();
bool IsRubberBandComing();
