#include "Touch_UI.h"
#include "Animation_Control.h"
#include "Assignments.h"
#include "Button_System.h"
#include "ContentManager.h"
#include "GameInstance.h"
#include "ItemModel.h"
#include "Map_Screen_Interface.h"
#include "Soldier_Find.h"
#include "Timer_Control.h"
#include "Cursor_Control.h"
#include "Font_Control.h"
#include "Handle_UI.h"
#include "Interface.h"
#include "Interface_Cursors.h"
#include "Interface_Items.h"
#include "Isometric_Utils.h"
#include "Overhead.h"
#include "UI_Cursors.h"
#include "RenderWorld.h"
#include "Weapons.h"
#include "Turn_Based_Input.h"
#include "Interactive_Tiles.h"
#include "Structure_Wrap.h"
#include "Structure.h"
#include "Message.h"
#include "Text.h"
#include "Soldier_Macros.h"
#include "Vehicles.h"

#include <algorithm>
#include <memory>

// Buttons a finger can hit, beside the spot they act on: the finger that tapped it does not cover them.
#define TACTICAL_TOUCH_UI_BUTTON_SIZE 48
#define TACTICAL_TOUCH_UI_GAP 28

void TacticalTouchUIConfirmCallback(GUI_BUTTON*, UINT32);
void TacticalTouchUICancelCallback(GUI_BUTTON*, UINT32);

// For modifying attacks
void TacticalTouchUIIncreaseAimCallback(GUI_BUTTON*, UINT32);
void TacticalTouchUIBurstCallback(GUI_BUTTON*, UINT32);

// For modifying move
void TacticalTouchUIItemCallback(GUI_BUTTON*, UINT32);
void TacticalTouchUIRunCallback(GUI_BUTTON*, UINT32);

SGPPoint gLastViewPortCursorPosition = SGPPoint{};

class TacticalTouchUI {
	public:
		TacticalTouchUI(TacticalTouchUIMode mode);
		~TacticalTouchUI();
		void changeMode(TacticalTouchUIMode mode);
		void changeCursor(UINT16 const crsr);
		void moveTo(SGPPoint target);
		bool isPointerOver() const;
		TacticalTouchUIMode getMode() const { return mode; }
		SGPPoint getTarget() const { return target; }
		SGPRect getRect() const;
		void markDirty();
		bool shown() const { return !buttons.empty(); }
		GridNo getGridNo() const { return gridNo; }
		void setGridNo(GridNo g) { gridNo = g; }
	private:
		TacticalTouchUIMode mode;
		SGPPoint target;
		std::vector<GUIButtonRef> buttons;
		GridNo gridNo = NOWHERE; // the tile of the tap that brought it up: a second tap there is Do

		void rebuiltButtons();
};

static bool gOriginalControls = false;

void SetOriginalTouchControls(bool const on) {
	if (gOriginalControls == on) return;
	HideTacticalTouchUI();
	gOriginalControls = on;
}

bool AreTouchControlsOriginal() { return gOriginalControls; }

// Only the shot menu (Do, Aim, Mode) still shows buttons: the gestures took over the rest
// (decisions/2026-12-20-no-touch-menu.md). For a move or an action the object stays without buttons: it
// keeps the tap's target and tile, pins the cursor there, and says what a second tap there means.

TacticalTouchUI::TacticalTouchUI(TacticalTouchUIMode mode) {
	this->mode = mode;
	this->target = gLastViewPortCursorPosition;
	rebuiltButtons();
}

void TacticalTouchUI::moveTo(SGPPoint target) {
	if (target.iX != this->target.iX || target.iY != this->target.iY) {
		this->target = target;
		rebuiltButtons();
	}
}

TacticalTouchUI::~TacticalTouchUI() {
	for (auto& button : buttons) {
		RemoveButton(button);
	}
	SetRenderFlags(RENDER_FLAG_FULL);
}

bool TacticalTouchUI::isPointerOver() const {
	for (auto const& button : buttons) {
		if (button->Area.uiFlags & MSYS_MOUSE_IN_AREA) {
			return true;
		}
	}
	return false;
}

SGPRect TacticalTouchUI::getRect() const {
	SGPRect r;
	r.set(UINT16_MAX, UINT16_MAX, 0, 0);
	for (auto const& button : buttons) {
		r.iLeft   = std::min<UINT16>(r.iLeft,   button->X());
		r.iTop    = std::min<UINT16>(r.iTop,    button->Y());
		r.iRight  = std::max<UINT16>(r.iRight,  button->BottomRightX());
		r.iBottom = std::max<UINT16>(r.iBottom, button->BottomRightY());
	}
	return r;
}

void TacticalTouchUI::markDirty() {
	for (auto& button : buttons) {
		MarkAButtonDirty(button);
	}
}

void TacticalTouchUI::changeMode(TacticalTouchUIMode mode) {
	if (this->mode != mode) {
		this->mode = mode;
		// If we change the mode rebuild buttons
		rebuiltButtons();
	}
}

void TacticalTouchUI::changeCursor(UINT16 const crsr) {
	for (auto& button : buttons) {
		button->SetCursor(crsr);
	}
}

void TacticalTouchUI::rebuiltButtons() {
	for (auto& button : buttons) {
		RemoveButton(button);
	}
	buttons.clear();
	if (mode != TacticalTouchUIMode::ConfirmShoot && !gOriginalControls) return;
	// A column beside the target: right of it, or left where the viewport ends; centred on it
	// across, kept inside the viewport. Do at the bottom, Mode at the top.
	INT32 const size = TACTICAL_TOUCH_UI_BUTTON_SIZE;
	INT32 const count = !gOriginalControls ? 3 :   // Do, Aim, Mode
		mode == TacticalTouchUIMode::ConfirmAction ? 3 : 4;   // Do, Run, X; the others have two between Do and X
	INT32 const left = gViewportRegion.RegionTopLeftX, top = gViewportRegion.RegionTopLeftY;
	INT32 const right = gViewportRegion.RegionBottomRightX, bottom = gViewportRegion.RegionBottomRightY;
	INT32 bx = target.iX + TACTICAL_TOUCH_UI_GAP;
	if (bx + size > right) bx = target.iX - TACTICAL_TOUCH_UI_GAP - size;
	bx = std::max(left, std::min(right - size, bx));
	INT32 by = target.iY + count * size / 2 - size;
	by = std::max(top + (count - 1) * size, std::min(bottom - size, by));
	INT16 const x = bx;
	INT16 y = by;

	buttons.push_back(CreateTextButton("Do", FONT12POINT1, FONT_BLACK, FONT_BLACK, x, y, TACTICAL_TOUCH_UI_BUTTON_SIZE, TACTICAL_TOUCH_UI_BUTTON_SIZE, MSYS_PRIORITY_HIGH, TacticalTouchUIConfirmCallback));
	y -= TACTICAL_TOUCH_UI_BUTTON_SIZE;
	switch (mode) {
		case TacticalTouchUIMode::ConfirmShoot: {
			buttons.push_back(CreateTextButton("Aim", FONT12POINT1, FONT_BLACK, FONT_BLACK, x, y, TACTICAL_TOUCH_UI_BUTTON_SIZE, TACTICAL_TOUCH_UI_BUTTON_SIZE, MSYS_PRIORITY_HIGH, TacticalTouchUIIncreaseAimCallback));
			y -= TACTICAL_TOUCH_UI_BUTTON_SIZE;
			buttons.push_back(CreateTextButton("Mode", FONT12POINT1, FONT_BLACK, FONT_BLACK, x, y, TACTICAL_TOUCH_UI_BUTTON_SIZE, TACTICAL_TOUCH_UI_BUTTON_SIZE, MSYS_PRIORITY_HIGH, TacticalTouchUIBurstCallback));
			y -= TACTICAL_TOUCH_UI_BUTTON_SIZE;
			break;
		}
		case TacticalTouchUIMode::ConfirmAction: {
			buttons.push_back(CreateTextButton("Run", FONT12POINT1, FONT_BLACK, FONT_BLACK, x, y, TACTICAL_TOUCH_UI_BUTTON_SIZE, TACTICAL_TOUCH_UI_BUTTON_SIZE, MSYS_PRIORITY_HIGH, TacticalTouchUIRunCallback));
			y -= TACTICAL_TOUCH_UI_BUTTON_SIZE;
			break;
		}
		case TacticalTouchUIMode::ConfirmMove: {
			buttons.push_back(CreateTextButton("Item", FONT12POINT1, FONT_BLACK, FONT_BLACK, x, y, TACTICAL_TOUCH_UI_BUTTON_SIZE, TACTICAL_TOUCH_UI_BUTTON_SIZE, MSYS_PRIORITY_HIGH, TacticalTouchUIItemCallback));
			y -= TACTICAL_TOUCH_UI_BUTTON_SIZE;
			buttons.push_back(CreateTextButton("Run", FONT12POINT1, FONT_BLACK, FONT_BLACK, x, y, TACTICAL_TOUCH_UI_BUTTON_SIZE, TACTICAL_TOUCH_UI_BUTTON_SIZE, MSYS_PRIORITY_HIGH, TacticalTouchUIRunCallback));
			y -= TACTICAL_TOUCH_UI_BUTTON_SIZE;
			break;
		}
		default:
			break;
	}
	// Else no X: the page's Esc closes it, and so does a tap anywhere else (it moves the target).
	if (gOriginalControls) {
		buttons.push_back(CreateTextButton("X", FONT12POINT1, FONT_BLACK, FONT_BLACK, x, y, TACTICAL_TOUCH_UI_BUTTON_SIZE, TACTICAL_TOUCH_UI_BUTTON_SIZE, MSYS_PRIORITY_HIGH, TacticalTouchUICancelCallback));
	}
}

std::unique_ptr<TacticalTouchUI> gTacticalTouchUI = nullptr;

void ShowTacticalTouchUI(TacticalTouchUIMode mode) {
	// Never show touch ui on non-touch devices
	if (!gfIsUsingTouch) return;

	if (gTacticalTouchUI) {
		gTacticalTouchUI->setGridNo(GetTileAtPointer());
		gTacticalTouchUI->changeMode(mode);
		gTacticalTouchUI->moveTo(gLastViewPortCursorPosition);
		gTacticalTouchUI->changeCursor(gUICursors[guiCurrentUICursor].usFreeCursorName);
	} else {
		gTacticalTouchUI.reset(new TacticalTouchUI(mode));
		gTacticalTouchUI->setGridNo(GetTileAtPointer());
		gTacticalTouchUI->changeCursor(gUICursors[guiCurrentUICursor].usFreeCursorName);
	}
	SetManualCursorPos(gLastViewPortCursorPosition);
}

void HideTacticalTouchUI() {
	if (gTacticalTouchUI) {
		gTacticalTouchUI.reset();
		ClearManualCursorPos();
	}
}

bool GetTacticalTouchUIRect(SGPRect& rect, TacticalTouchUIMode& mode) {
	if (!gTacticalTouchUI || !gTacticalTouchUI->shown()) {
		return false;
	}
	rect = gTacticalTouchUI->getRect();
	mode = gTacticalTouchUI->getMode();
	return true;
}

bool GetTacticalTouchUISpot(SGPPoint& spot) {
	if (!gTacticalTouchUI || !gTacticalTouchUI->shown()) return false;
	spot = gTacticalTouchUI->getTarget();
	return true;
}

void MarkTacticalTouchUIDirty() {
	if (gTacticalTouchUI) gTacticalTouchUI->markDirty();
}

bool IsPointerOnTacticalTouchUI() {
	if (!gTacticalTouchUI) {
		return false;
	}
	return gTacticalTouchUI->isPointerOver();
}

bool GetTacticalTouchUITarget(TacticalTouchUIMode& mode) {
	if (!gTacticalTouchUI) return false;
	mode = gTacticalTouchUI->getMode();
	return true;
}

bool IsPointerOnEnterableVehicle() {
	SOLDIERTYPE const* const tgt = gUIFullTarget;
	return tgt && OK_ENTERABLE_VEHICLE(tgt) && tgt->bVisible != -1 && OKUseVehicle(tgt->ubProfile);
}

void RegisterViewPortPointerPosition(INT16 x, INT16 y) {
	gLastViewPortCursorPosition.iX = x;
	gLastViewPortCursorPosition.iY = y;
}

// The long press (controls.js): the page replays the finger's down, calls ja2_long_press(), and replays
// the up. At that up the engine does what a long press means on the spot
// (decisions/2026-12-20-long-press-on-the-battlefield.md):
//  • on the selected merc: the movement menu (stances, look, action, talk, hand), which the right
//    button held opens elsewhere;
//  • on another merc of ours: with a first aid kit in hand he is bandaged at once; otherwise his
//    assignment menu opens, as with the right button held on him;
//  • with a tool in hand on a spot that fits it (a fence for wire cutters ...): it is used at once
//    (UseToolInHand);
//  • on a vehicle: the selected mercs get in, also when somebody already sits in it (a tap selects it then);
//  • on a door, open or closed, a container, a switch or items: the hand is used on it;
//  • anywhere else the up is a plain tap (its touch menu comes up).
// A second tap on the tile of the first one (the touch UI stands there): Do. Not for a shot, which has its
// menu. The first finger's down is read in HandleTouchSecondTapDown, which keeps the
// engine's own down handling from changing the mode (it would hide the menu's target), and the up acts.
static bool gSecondTap = false;
static GridNo gSecondTapGrid = NOWHERE;                      // the tile at the down: the frames in between may move the touch UI's own

bool HandleTouchSecondTapDown() {
	gSecondTap = !gOriginalControls && gUIFingersDown == 0 && gTacticalTouchUI && guiCurrentCursorGridNo != NOWHERE &&
		gTacticalTouchUI->getMode() != TacticalTouchUIMode::ConfirmShoot &&   // a shot has its menu
		gTacticalTouchUI->getGridNo() == GetTileAtPointer() && GetSelectedMan() != NULL;
	if (gSecondTap) gSecondTapGrid = GetTileAtPointer();
	return gSecondTap;
}

bool HandleTouchSecondTapUp() {
	if (!gSecondTap) return false;
	gSecondTap = false;
	if (!gTacticalTouchUI || gSecondTapGrid != GetTileAtPointer()) return false;
	SOLDIERTYPE* const sel = GetSelectedMan();
	if (sel == NULL) return false;
	TacticalTouchUIConfirmCallback(NULL, MSYS_CALLBACK_REASON_TFINGER_UP);   // Do
	return true;
}

// A tool in the hand is used at once on a fitting spot (user, 2026-12-22): wire cutters on a fence,
// a tool kit on a vehicle, a gas can on a vehicle, a jar on a corpse, a tin can on a door, a first aid
// kit on someone not of ours (ours are handled above). As a click in action mode and then its
// confirmation: the merc walks there and does it. Weapons and explosives are left out: a long press
// must not fire or throw without the shot's menu. On a spot that does not fit, the up stays a tap.
static bool UseToolInHand(SOLDIERTYPE* const sel, SOLDIERTYPE const* const tgt) {
	bool fits;
	switch (GetActionModeCursor(sel)) {
		case WIRECUTCURS: case REPAIRCURS: case REFUELCURS:
			fits = UIMouseOnValidAttackLocation(sel);
			break;
		case AIDCURS:
			if (tgt == NULL) return false;
			fits = UIMouseOnValidAttackLocation(sel);  // says why not (no skill, no wound)
			if (!fits) return true;
			break;
		case JARCURS:
			fits = sel->bLevel == 0 && IsCorpseAtGridNo(guiCurrentCursorGridNo, sel->bLevel);
			break;
		case TINCANCURS: {
			STRUCTURE* structure;
			INT16      grid_no;
			fits = GetCurInteractiveTileGridNoAndStructure(&grid_no, &structure) != NULL &&
				structure->fFlags & STRUCTURE_ANYDOOR;
			break;
		}
		default:
			return false;
	}
	if (!fits) return false;
	if (SelectedMercCanAffordAttack()) {
		sel->sStartGridNo       = guiCurrentCursorGridNo;
		guiPendingOverrideEvent = CA_MERC_SHOOT;
	}
	return true;
}

enum class LongPress { None, Armed };
static LongPress gLongPress      = LongPress::None;
static UINT32    gLongPressTime  = 0;              // when it was armed
#define LONG_PRESS_TIMEOUT 1000                    // ms from the arming to the up

void ArmTouchLongPress() {
	gLongPress     = LongPress::Armed;
	gLongPressTime = GetJA2Clock();
}

bool IsTouchLongPressArmed() {
	return gLongPress == LongPress::Armed && GetJA2Clock() - gLongPressTime <= LONG_PRESS_TIMEOUT;
}

bool HandleTouchLongPressUp() {
	if (gLongPress != LongPress::Armed) return false;
	gLongPress = LongPress::None;
	if (GetJA2Clock() - gLongPressTime > LONG_PRESS_TIMEOUT) return false;
	switch (gCurrentUIMode) {
		case IDLE_MODE: case MOVE_MODE: case CONFIRM_MOVE_MODE: case ACTION_MODE: case CONFIRM_ACTION_MODE:
		case HANDCURSOR_MODE: case LOOKCURSOR_MODE: case TALKCURSOR_MODE:
			break;
		default:
			return false;
	}
	SOLDIERTYPE* const sel = GetSelectedMan();
	if (sel == NULL || guiCurrentCursorGridNo == NOWHERE) return false;

	SOLDIERTYPE* const tgt = gUIFullTarget;
	bool const ours = gpItemPointer == NULL && tgt != NULL && guiUIFullTargetFlags & OWNED_MERC &&
		guiUIFullTargetFlags & VISIBLE_MERC && !(guiUIFullTargetFlags & DEAD_MERC);
	bool const kit = GCM->getItem(sel->inv[HANDPOS].usItem)->getItemClass() == IC_MEDKIT;
	if (ours && !(tgt->uiStatusFlags & SOLDIER_VEHICLE) && tgt->sGridNo != guiCurrentCursorGridNo &&
			!(kit && (tgt != sel || (sel->bBleeding > 0 && sel->bMedical > 0)))) {
		// Only his figure is under the finger, on the picture of another tile: a door, a container or items
		// there, or a spot for the tool in hand, come before his menu.
		SoldierFindFlags const flags = guiUIFullTargetFlags;
		gUIFullTarget        = NULL;
		guiUIFullTargetFlags = NO_MERC;
		if (UseToolInHand(sel, NULL) || UseHandAtPointer()) return true;
		gUIFullTarget        = tgt;
		guiUIFullTargetFlags = flags;
	}
	if (ours && tgt == sel) {
		// A medic who bleeds and holds a first aid kit bandages himself (user, 2026-12-20); else the movement
		// menu. The checks of a click in action mode say why not (no APs ...).
		if (sel->bBleeding > 0 && sel->bMedical > 0 && kit) {
			if (UIMouseOnValidAttackLocation(sel) && SelectedMercCanAffordAttack()) {
				sel->sStartGridNo       = guiCurrentCursorGridNo;
				guiPendingOverrideEvent = CA_MERC_SHOOT;
			}
			return true;
		}
		// As the right button held does (Real_Time_Input.cc, Turn_Based_Input.cc): the assignment menu
		// closes, and the movement menu opens at the pointer.
		fShowAssignmentMenu = FALSE;
		CreateDestroyAssignmentPopUpBoxes();
		DetermineWhichAssignmentMenusCanBeShown();
		guiPendingOverrideEvent = U_MOVEMENT_MENU;
		return true;
	}
	if (ours && !(tgt->uiStatusFlags & SOLDIER_VEHICLE)) {
		if (kit) {
			// As a click in action mode: the checks say why not (no medical skill, no wound, no APs).
			if (UIMouseOnValidAttackLocation(sel) && SelectedMercCanAffordAttack()) {
				sel->sStartGridNo       = guiCurrentCursorGridNo;
				guiPendingOverrideEvent = CA_MERC_SHOOT;
			}
			return true;
		}
		if (!(guiUIFullTargetFlags & UNCONSCIOUS_MERC)) {
			// The menu takes the merc under the pointer (GetSelectedAssignSoldier). It ignores the first
			// click on its mask, which with the right button held is that button's release; here the
			// finger is up already, so the next tap beside the menu closes it.
			PopupAssignmentMenuInTactical();
			fFirstClickInAssignmentScreenMask = FALSE;
			return true;
		}
	}
	if (gpItemPointer == NULL && UseToolInHand(sel, tgt)) return true;
	if (EnterVehicleAtPointer()) return true;
	if (UseHandAtPointer()) return true;
	return false;                                // anywhere else the up stays a plain tap
}

// Turn-based: may the merc set out for the tile the first tap chose? The mouse checks this when its button
// goes down and changes to confirm move mode only then; a finger changes to it with every tap, so the check
// comes with the confirmation: the second tap, the menu's Do, and the click the page's double tap ends with
// (Turn_Based_Input.cc). Says why not. Vehicles, doors and items under the finger are used here too.
bool CanConfirmMove(SOLDIERTYPE const& s, GridNo const pos) {
	INT8 const click = HandleMoveModeInteractiveClick(pos);
	if (click == -2) return SelectedMercCanAffordMove();
	if (click != 0) return false;
	if (gsCurrentActionPoints == 0) {
		ScreenMsg(FONT_MCOLOR_LTYELLOW, MSG_UI_FEEDBACK, TacticalStr[NO_PATH]);
		return false;
	}
	if (!SelectedMercCanAffordMove()) return false;
	BOOLEAN const ok = UIOKMoveDestination(&s, pos);
	if (ok == 2) ScreenMsg(FONT_MCOLOR_LTYELLOW, MSG_UI_FEEDBACK, TacticalStr[NOBODY_USING_REMOTE_STR]);
	return ok == 1;
}

void TacticalTouchUIConfirmCallback(GUI_BUTTON*, UINT32 reason) {
	if (reason & MSYS_CALLBACK_REASON_POINTER_UP) {
		auto const& selected = GetSelectedMan();

		if (guiCurrentCursorGridNo == NOWHERE || selected == NULL) return;

		if ( gpItemPointer != NULL ) {
			if ( HandleItemPointerClick( guiCurrentCursorGridNo ) )
			{
				// getout of mode
				EndItemPointer( );

				guiPendingOverrideEvent = A_CHANGE_TO_MOVE;
			}
		} else {
			switch( gCurrentUIMode )
			{
				case CONFIRM_MOVE_MODE: {
					if (gTacticalStatus.uiFlags & INCOMBAT) {
						if (CanConfirmMove(*selected, guiCurrentCursorGridNo)) guiPendingOverrideEvent = C_MOVE_MERC;
					} else {
						auto returnCode = HandleMoveModeInteractiveClick(guiCurrentCursorGridNo);
						if (returnCode == -2) {
							BeginDisplayTimedCursor(GetInteractiveTileCursor( guiCurrentUICursor, TRUE ), 300);

							if (selected->usAnimState != RUNNING)
							{
								guiPendingOverrideEvent = C_MOVE_MERC;
							}
							else if (GetCurInteractiveTile() != NULL)
							{
								selected->fUIMovementFast = TRUE;
								guiPendingOverrideEvent = C_MOVE_MERC;
							}
						} else if (returnCode == 0) {
							if (UIOKMoveDestination(selected, guiCurrentCursorGridNo) == 1)
							{
								if ( gsCurrentActionPoints != 0 )
								{
									guiPendingOverrideEvent = C_MOVE_MERC;
								}
							}
						}
					}
					break;
				}
				case CONFIRM_ACTION_MODE:
					guiPendingOverrideEvent = CA_MERC_SHOOT;
					break;
				case LOOKCURSOR_MODE:
					guiPendingOverrideEvent = LC_LOOK;
					break;
				case TALKCURSOR_MODE:
					if ( HandleTalkInit( ) )
					{
						guiPendingOverrideEvent = TA_TALKINGMENU;
					}
					break;
				case HANDCURSOR_MODE:
					HandleHandCursorClick( guiCurrentCursorGridNo, &guiPendingOverrideEvent );
				default:
					break;
			}
		}
	}
}

void TacticalTouchUICancelCallback(GUI_BUTTON*, UINT32 reason) {
	if (reason & MSYS_CALLBACK_REASON_POINTER_UP) {
		ResetCurrentCursorTarget();
		guiPendingOverrideEvent = I_CHANGE_TO_IDLE;
	}
}

void TacticalTouchUIIncreaseAimCallback(GUI_BUTTON*, UINT32 reason) {
	if (reason & MSYS_CALLBACK_REASON_POINTER_UP) {
		auto const& selected = GetSelectedMan();

		if (guiCurrentCursorGridNo == NOWHERE || selected == NULL) return;

		HandleRightClickAdjustCursor(selected, guiCurrentCursorGridNo);
	}
}

void TacticalTouchUIBurstCallback(GUI_BUTTON*, UINT32 reason) {
	if (reason & MSYS_CALLBACK_REASON_POINTER_UP) {
		auto const& selected = GetSelectedMan();

		if (guiCurrentCursorGridNo == NOWHERE || selected == NULL) return;

		ChangeWeaponMode(selected);
	}
}

void TacticalTouchUIItemCallback(GUI_BUTTON*, UINT32 reason) {
	if (reason & MSYS_CALLBACK_REASON_POINTER_UP) {
		auto const& sel = GetSelectedMan();

		if (sel == NULL || gpItemPointer != NULL) return;

		guiPendingOverrideEvent = A_ON_TERRAIN;
	}
}

void TacticalTouchUIRunCallback(GUI_BUTTON*, UINT32 reason) {
	if (reason & MSYS_CALLBACK_REASON_POINTER_UP) {
		auto const& sel = GetSelectedMan();

		if (guiCurrentCursorGridNo == NOWHERE || sel == NULL) return;
		if (MercInWater(sel) || (sel->uiStatusFlags & SOLDIER_ROBOT)) return;

		// Change selected merc to run
		if (sel->usUIMovementMode != WALKING && sel->usUIMovementMode != RUNNING)
		{
			UIHandleSoldierStanceChange(sel, ANIM_STAND);
		}
		else
		{
			sel->usUIMovementMode = RUNNING;
			gfPlotNewMovement     = TRUE;
		}
		sel->fUIMovementFast = 1;
	}
}

// The page's double tap (controls.js) calls this just before its mouse double click: the mercs about to
// move run, as with the R key (user, 2026-12-20: in turn-based combat a double click walked, and in real
// time the first one after a stop did). A crouched or prone merc keeps his stance, which R would not.
int RunNextMove() {
	int n = 0;
	auto run = [&n](SOLDIERTYPE* const s) {
		if (s == NULL || MercInWater(s) || (s->uiStatusFlags & (SOLDIER_ROBOT | SOLDIER_VEHICLE))) return;
		if (s->usUIMovementMode != WALKING && s->usUIMovementMode != RUNNING) return;
		s->usUIMovementMode = RUNNING;
		s->fUIMovementFast  = 1;
		++n;
	};
	if (gTacticalStatus.fAtLeastOneGuyOnMultiSelect) {
		FOR_EACH_IN_TEAM(s, OUR_TEAM) {
			if (s->bInSector && (s->uiStatusFlags & SOLDIER_MULTI_SELECTED)) run(s);
		}
	} else {
		run(GetSelectedMan());
	}
	gfPlotNewMovement = TRUE;
	return n;
}

// The page's drag puts the pointer where the finger landed, presses there and follows the finger, each a few frames
// after the one before, or the band starts in the wrong place. In those frames the cursor flashed there and went away
// when the band came (user, 2026-12-30). Armed for one band, and for BAND_TIMEOUT at most: where none comes (the drag
// began on a merc) the cursor is back after it. A mouse and Stracciatella's own controls never arm it.
static bool   gBandComing     = false;
static UINT32 gBandComingTime = 0;                 // when it was armed
#define BAND_TIMEOUT 500                           // ms from the arming to the band

bool ArmRubberBand() {
	gBandComing     = !gOriginalControls && !(gTacticalStatus.uiFlags & INCOMBAT);   // turn-based combat has no band
	gBandComingTime = GetJA2Clock();
	return gBandComing;
}

bool IsRubberBandComing() {
	if (gBandComing && (gRubberBandActive || GetJA2Clock() - gBandComingTime > BAND_TIMEOUT)) gBandComing = false;
	return gBandComing;
}
