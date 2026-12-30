#include "Turn_Based_Input.h"
#include "Debug.h"
#include "WorldDef.h"
#include "RenderWorld.h"
#include "Soldier_Control.h"
#include "Animation_Control.h"
#include "Animation_Data.h"
#include "Isometric_Utils.h"
#include "Interface.h"
#include "Interactive_Tiles.h"
#include "English.h"
#include "Overhead.h"
#include "Soldier_Macros.h"
#include "Soldier_Find.h"
#include "Vehicles.h"
#include "GameSettings.h"
#include "Input.h"
#include "Touch_UI.h"
#include "UI_Cursors.h"
#include "UILayout.h"
#include "Interface_Items.h"
#include "Structure.h"
#include "Environment.h"
#include "TileDat.h"
#include "WorldMan.h"


// This value is used to keep a small static array of uBID's which are stacked
#define MAX_STACKED_MERCS 10


static const UINT32 gScrollSlideInertiaDirection[NUM_WORLD_DIRECTIONS] =
{
	3,
	0,
	0,
	0,
	0,
	0,
	3,
	3,
};

// Struct used for cycling through multiple mercs per mouse position
struct SOLDIER_STACK_TYPE
{
	INT8         bNum;
	SOLDIERTYPE* mercs[MAX_STACKED_MERCS];
	INT8         bCur;
	BOOLEAN      fUseGridNo;
	UINT16       sUseGridNoGridNo;
};

static SOLDIER_STACK_TYPE gSoldierStack;
static BOOLEAN            gfHandleStack = FALSE;

bool IsOwnedMerc(SOLDIERTYPE const& s)
{
	return IsOnOurTeam(s) && (
		!(s.uiStatusFlags & SOLDIER_VEHICLE) ||
		GetNumberInVehicle(GetVehicle(s.bVehicleID)) != 0);
}


SoldierFindFlags GetSoldierFindFlags(SOLDIERTYPE const& s)
{
	SoldierFindFlags flags = NO_MERC;

	if (&s == GetSelectedMan()) flags |= SELECTED_MERC;
	if (IsOnOurTeam(s))
	{
		if (!(s.uiStatusFlags & SOLDIER_VEHICLE) ||
			GetNumberInVehicle(GetVehicle(s.bVehicleID)) != 0)
		{
			// It's our own merc
			flags |= OWNED_MERC;
		}
	}
	else
	{
		// Check the side, etc
		if (!s.bNeutral && s.bSide != OUR_TEAM)
		{
			// It's an enemy merc
			flags |= ENEMY_MERC;
		}
		else
		{
			// It's not an enemy merc
			flags |= NEUTRAL_MERC;
		}
	}

	// Check for a guy who does not have an iterrupt (when applicable!)
	if (!OK_INTERRUPT_MERC(&s)) flags |= NOINTERRUPT_MERC;
	if (s.bLife < OKLIFE)       flags |= UNCONSCIOUS_MERC;
	if (s.bLife == 0)           flags |= DEAD_MERC;

	if (s.bVisible != -1 || gTacticalStatus.uiFlags & SHOW_ALL_MERCS)
	{
		flags |= VISIBLE_MERC;
	}

	return flags;
}


static void GetSoldierScreenRect(const SOLDIERTYPE* pSoldier, SGPRect* pRect);


// This function is called fairly regularly
SOLDIERTYPE* FindSoldier(GridNo const gridno, UINT32 flags)
{
	if (_KeyDown(SHIFT)) flags = FIND_SOLDIER_GRIDNO;

	if (flags & FIND_SOLDIER_BEGINSTACK)
	{
		gSoldierStack.bNum       = 0;
		gSoldierStack.fUseGridNo = FALSE;
	}

	INT16        heighest_merc_screen_y = -32000;
	SOLDIERTYPE* best_merc              = 0;
	FOR_EACH_MERC(i)
	{
		SOLDIERTYPE& s = **i;

		if (s.uiStatusFlags & SOLDIER_DEAD) continue;
		if (s.bVisible == -1 && !(gTacticalStatus.uiFlags & SHOW_ALL_MERCS)) continue;

		// Ignore if soldier is a passenger
		if (s.uiStatusFlags & (SOLDIER_PASSENGER | SOLDIER_DRIVER)) continue;

		// If we want same level, skip if soldier is not on the same level
		if (flags & FIND_SOLDIER_SAMELEVEL)
		{
			if (s.bLevel != (UINT8)(flags >> 16)) continue;
		}

		if (!(flags & FIND_SOLDIER_GRIDNO))
		{
			SGPRect soldier_rect;
			GetSoldierScreenRect(&s, &soldier_rect);

			INT16 const screen_x = gusMouseXPos;
			INT16 const screen_y = gusMouseYPos;

			bool in_screen_rect = IsPointInScreenRect(screen_x, screen_y, soldier_rect);

			// ATE: If we are an enemy
			// A finger goes for the figure, not for the tile below it: with it our mercs are found like
			// everybody else. Not the selected one, whose body would hide the tiles right behind him from a
			// tap; a long press means him anywhere.
			bool const by_finger = gfIsUsingTouch && (&s != GetSelectedMan() || IsTouchLongPressArmed());
			if (!gGameSettings.fOptions[TOPTION_SMART_CURSOR] && IsOnOurTeam(s) && !by_finger)
			{
				// ATE: NOT if we are in action or comfirm action mode
				if ((gCurrentUIMode != ACTION_MODE && gCurrentUIMode != CONFIRM_ACTION_MODE) || gUIActionModeChangeDueToMouseOver)
				{
					in_screen_rect = false;
				}
			}

			// Make sure we are always on guy if we are on same gridno
			if (!in_screen_rect && s.sGridNo != gridno) continue;

			// ATE: Refine this further
			if (&s == GetSelectedMan() &&
				(gCurrentUIMode == ACTION_MODE || gCurrentUIMode == CONFIRM_ACTION_MODE) &&
				GetActionModeCursor(&s) != AIDCURS)
			{
				continue;
			}

			// Check if we are a vehicle and refine if so
			if (s.uiStatusFlags & SOLDIER_VEHICLE)
			{
				UINT16 const anim_surface = GetSoldierAnimationSurface(&s);
				if (anim_surface != INVALID_ANIMATION_SURFACE)
				{
					INT32 const merc_screen_x =   screen_x - soldier_rect.iLeft;
					INT32 const merc_screen_y = -(screen_y - soldier_rect.iBottom);
					if (!CheckVideoObjectScreenCoordinateInData(gAnimSurfaceDatabase[anim_surface].hVideoObject, s.usAniFrame, merc_screen_x, merc_screen_y))
					{
						continue;
					}
				}
			}

			// Only break here if we're not creating a stack of these fellas
			if (flags & FIND_SOLDIER_BEGINSTACK)
			{
				gfHandleStack = TRUE;

				// Add this one!
				gSoldierStack.mercs[gSoldierStack.bNum++] = &s;

				// Determine if it's the current
				if (heighest_merc_screen_y < soldier_rect.iBottom)
				{
					heighest_merc_screen_y = soldier_rect.iBottom;
					gSoldierStack.bCur     = gSoldierStack.bNum - 1;
				}
			}
			else if (gfHandleStack) // Are we handling a stack right now?
			{
				// Are we the selected stack?
				if (gSoldierStack.fUseGridNo)
				{
					best_merc = 0;
					break;
				}
				else if (gSoldierStack.mercs[gSoldierStack.bCur] == &s)
				{
					return &s;
				}
			}
			else
			{
				// Determine if it's the best one
				if (heighest_merc_screen_y < soldier_rect.iBottom)
				{
					heighest_merc_screen_y = soldier_rect.iBottom;
					best_merc              = &s;
				}
				// Don't break here, find the rest
			}
		}
		else
		{
			// Otherwise, look for a bad guy by way of gridno
			// Selective means don't give out enemy mercs if they are not visible
			if (s.sGridNo == gridno && !NewOKDestination(&s, gridno, TRUE, gsInterfaceLevel))
			{
				return &s;
			}
		}
	}

	if (best_merc) return best_merc;

	// If we were handling a stack, and we have not found anybody, end
	if (gfHandleStack &&
		!(flags & FIND_SOLDIER_BEGINSTACK) &&
		(!gSoldierStack.fUseGridNo || gSoldierStack.sUseGridNoGridNo != gridno))
	{
		gfHandleStack = FALSE;
	}
	return 0;
}


// The player's choice (the page's option on the options screen): shots and throws reach the level not looked at without
// changing to it first, or only the one looked at, as in the original.
static bool gAimAtAnyLevel = true;

void SetAimAtAnyLevel(bool const on)
{
	gAimAtAnyLevel               = on;
	gfUIForceReExamineCursorData = TRUE;
}


// An enemy on the level the player is not looking at, from a roof down to the ground or up to a roof: with a gun or
// something to throw in hand he is a target without changing the level first. Only by his figure, as the tile under
// the pointer is one of the level looked at.
static SOLDIERTYPE* FindTargetOnOtherLevel()
{
	SOLDIERTYPE const* const sel = GetSelectedMan();
	if (!gAimAtAnyLevel || sel == NULL || gpItemPointer != NULL) return NULL;
	if (_KeyDown(SHIFT)) return NULL;                     // Shift means the tile
	if (gfHandleStack)   return NULL;                     // so does the end of a cycle through a stack
	if (sel->fDoSpread)  return NULL;                     // a burst over several tiles, all of this level

	switch (gCurrentUIMode)
	{
		case HANDCURSOR_MODE:
		case LOOKCURSOR_MODE:
		case TALKCURSOR_MODE:
			return NULL;
		default:
			break;
	}

	switch (GetActionModeCursor(sel))
	{
		case TARGETCURS:
		case TOSSCURS:
		case TRAJECTORYCURS:
			break;
		default:
			return NULL;                              // fists and knives do not reach him
	}

	INT16 const        level = gsInterfaceLevel == I_GROUND_LEVEL ? I_ROOF_LEVEL : I_GROUND_LEVEL;
	SOLDIERTYPE* const s     = FindSoldier(NOWHERE, FINDSOLDIERSAMELEVEL(level));
	if (s == NULL) return NULL;

	SoldierFindFlags const flags = GetSoldierFindFlags(*s);
	if (!(flags & ENEMY_MERC) || !(flags & VISIBLE_MERC) || flags & DEAD_MERC) return NULL;

	// Looking at the roofs, somebody in a house shows through his, but a tap there means the roof, to walk on
	if (level == I_GROUND_LEVEL && FindStructure(s->sGridNo, STRUCTURE_ROOF) != NULL) return NULL;

	return s;
}


// Whom the pointer is on: somebody on the level the player looks at, else a target on the other one
SOLDIERTYPE* FindSoldierAtPointer(GridNo const gridno)
{
	SOLDIERTYPE* const s = FindSoldier(gridno, FINDSOLDIERSAMELEVEL(gsInterfaceLevel));
	return s != NULL ? s : FindTargetOnOtherLevel();
}


// The tile of the other level that is seen at the pointer. A roof is drawn one storey above its tile's ground, and
// with the roofs shown everything one storey lower: the ground seen there is that of a tile further up on the screen
// than the pointer's own, and looking at the ground, the roof seen there is that of one further down.
GridNo GetOtherLevelAtPointer()
{
	if (_KeyDown(SHIFT)) return NOWHERE;                  // Shift means the tile
	INT16 x, y;
	if (!GetMouseWorldCoords(&x, &y)) return NOWHERE;
	INT16 dx, dy;
	FromScreenToCellCoordinates(0, gsInterfaceLevel == I_GROUND_LEVEL ? ROOF_LEVEL_HEIGHT : -ROOF_LEVEL_HEIGHT, &dx, &dy);
	x += dx;
	y += dy;
	if (x < 0 || y < 0 || x >= WORLD_COLS * CELL_X_SIZE || y >= WORLD_ROWS * CELL_Y_SIZE) return NOWHERE;
	return MAPROWCOLTOPOS(y / CELL_Y_SIZE, x / CELL_X_SIZE);
}


// A roof to stand on that is drawn: once somebody of ours has looked into a room, the engine leaves its roof away
static bool IsFlatRoofSeen(GridNo const grid)
{
	if (gfBasement || gfCaves || FindStructure(grid, STRUCTURE_NORMAL_ROOF) == NULL) return false;
	for (UINT32 type = FIRSTROOF; type <= FOURTHROOF; ++type)
	{
		LEVELNODE const* const roof = FindTypeInRoofLayer(grid, type);
		if (roof != NULL && !(roof->uiFlags & LEVELNODE_HIDDEN)) return true;
	}
	return false;
}


// Something to throw goes to what the player sees at the pointer, without changing the level first. Looking at the
// roofs: to the ground, where there is no roof at the pointer and none hides that ground (a wall is there, or the
// inside of a house). Looking at the ground: to a roof, and where that is left away, into the room below.
static bool IsThrowToOtherLevel()
{
	if (!gAimAtAnyLevel || gUIFullTarget != NULL || gpItemPointer != NULL)           return false;
	if (gCurrentUIMode != ACTION_MODE && gCurrentUIMode != CONFIRM_ACTION_MODE)      return false;
	if (guiCurrentCursorGridNo == NOWHERE || guiOtherLevelAtCursorGridNo == NOWHERE) return false;

	SOLDIERTYPE const* const sel = GetSelectedMan();
	if (sel == NULL) return false;
	ItemCursor const cursor = GetActionModeCursor(sel);
	if (cursor != TOSSCURS && cursor != TRAJECTORYCURS) return false;

	if (gsInterfaceLevel == I_GROUND_LEVEL) return IsFlatRoofSeen(guiOtherLevelAtCursorGridNo);
	return FindStructure(guiCurrentCursorGridNo,      STRUCTURE_ROOF) == NULL &&
	       FindStructure(guiOtherLevelAtCursorGridNo, STRUCTURE_ROOF) == NULL;
}


// The tile the pointer means: the one of the level looked at, or for a throw the one of the other level seen there
GridNo GetTileAtPointer()
{
	return IsThrowToOtherLevel() ? guiOtherLevelAtCursorGridNo : guiCurrentCursorGridNo;
}


// Where a shot or a throw at the pointer goes: to the level of whom it is on, else to the one of the tile
INT8 GetLevelOfTargetAtPointer()
{
	if (gUIFullTarget != NULL) return gUIFullTarget->bLevel;
	if (IsThrowToOtherLevel()) return gsInterfaceLevel == I_GROUND_LEVEL ? I_ROOF_LEVEL : I_GROUND_LEVEL;
	return (INT8)gsInterfaceLevel;
}


BOOLEAN CycleSoldierFindStack( UINT16 usMapPos )
{
	// Have we initalized for this yet?
	if (!gfHandleStack &&
		FindSoldier(usMapPos, FINDSOLDIERSAMELEVEL(gsInterfaceLevel) | FIND_SOLDIER_BEGINSTACK) != NULL)
	{
		gfHandleStack = TRUE;
	}

	if ( gfHandleStack )
	{
		// we are cycling now?
		if ( !gSoldierStack.fUseGridNo )
		{
			gSoldierStack.bCur++;
		}

		gfUIForceReExamineCursorData = TRUE;

		if ( gSoldierStack.bCur == gSoldierStack.bNum )
		{
			if ( !gSoldierStack.fUseGridNo )
			{
				gSoldierStack.fUseGridNo = TRUE;
				gUIActionModeChangeDueToMouseOver = FALSE;
				gSoldierStack.sUseGridNoGridNo = usMapPos;
			}
			else
			{
				gSoldierStack.bCur = 0;
				gSoldierStack.fUseGridNo = FALSE;
			}
		}


		if ( !gSoldierStack.fUseGridNo )
		{
			gUIFullTarget        = gSoldierStack.mercs[gSoldierStack.bCur];
			guiUIFullTargetFlags = GetSoldierFindFlags(*gUIFullTarget);
			gUITargetSoldier     = gUIFullTarget;
		}
		else
		{
			gUIFullTarget        = NULL;
			guiUIFullTargetFlags = NO_MERC;
		}
	}

	// Return if we are in the cycle mode now...
	return( gfHandleStack );
}


BOOLEAN IsValidTargetMerc(const SOLDIERTYPE* const s)
{
	// CHECK IF ACTIVE!
	if (!s->bActive) return FALSE;

	// CHECK IF DEAD
	//if (s->bLife == 0) return FALSE;

	// IF BAD GUY - CHECK VISIVILITY
	if (s->bTeam != OUR_TEAM &&
		s->bVisible == -1 &&
		!(gTacticalStatus.uiFlags & SHOW_ALL_MERCS))
	{
		return( FALSE  );
	}

	return( TRUE );
}


static void GetSoldierScreenRect(const SOLDIERTYPE* const pSoldier, SGPRect* const pRect)
{
		INT16 sMercScreenX, sMercScreenY;

		GetSoldierScreenPos( pSoldier, &sMercScreenX, &sMercScreenY );

		pRect->iLeft = sMercScreenX;
		pRect->iTop = sMercScreenY;
		pRect->iBottom = sMercScreenY + pSoldier->sBoundingBoxHeight;
		pRect->iRight = sMercScreenX + pSoldier->sBoundingBoxWidth;
}


void GetSoldierScreenPos(const SOLDIERTYPE* const s, INT16* const psScreenX, INT16* const psScreenY)
{
	GetSoldierTRUEScreenPos(s, psScreenX, psScreenY);
	*psScreenX += s->sBoundingBoxOffsetX;
	*psScreenY += s->sBoundingBoxOffsetY;
}


// THE TRUE SCREN RECT DOES NOT TAKE THE OFFSETS OF BUDDY INTO ACCOUNT!
void GetSoldierTRUEScreenPos(const SOLDIERTYPE* const s, INT16* const psScreenX, INT16* const psScreenY)
{
	UINT16 const usAnimSurface = GetSoldierAnimationSurface(s);
	if (usAnimSurface == INVALID_ANIMATION_SURFACE)
	{
		*psScreenX = 0;
		*psScreenY = 0;
		return;
	}

	// Get 'TRUE' merc position
	FLOAT const dOffsetX = s->dXPos - gsRenderCenterX;
	FLOAT const dOffsetY = s->dYPos - gsRenderCenterY;

	FLOAT dTempX_S;
	FLOAT dTempY_S;
	FloatFromCellToScreenCoordinates(dOffsetX, dOffsetY, &dTempX_S, &dTempY_S);

	INT16 sMercScreenX = g_ui.m_tacticalMapCenterX + (INT16)dTempX_S;
	INT16 sMercScreenY = g_ui.m_tacticalMapCenterY + (INT16)dTempY_S;

	// Adjust starting screen coordinates
	sMercScreenX -= gsRenderWorldOffsetX;
	sMercScreenY -= gsRenderWorldOffsetY;

	// Adjust for render height
	sMercScreenY += gsRenderHeight;
	sMercScreenY -= gpWorldLevelData[s->sGridNo].sHeight;

	sMercScreenY -= s->sHeightAdjustment;

	*psScreenX = sMercScreenX;
	*psScreenY = sMercScreenY;
}


bool GridNoOnScreen(GridNo const gridno)
{
	INT16 world_x;
	INT16 world_y;
	GetAbsoluteScreenXYFromMapPos(gridno, &world_x, &world_y);
	INT16 const allowance = gsVIEWPORT_WINDOW_START_Y == 20 ? 40 : 20;
	// ATE: Adjust the top value so that it's a tile and a bit over, because of
	// our mercs.
	return gsTopLeftWorldX <= world_x && world_x <= gsBottomRightWorldX &&
		gsTopLeftWorldY + allowance <= world_y && world_y <= gsBottomRightWorldY + 20;
}


BOOLEAN SoldierOnScreen(const SOLDIERTYPE* s)
{
	return GridNoOnScreen(s->sGridNo);
}


BOOLEAN SoldierLocationRelativeToScreen(const INT16 sGridNo, INT8* const pbDirection, UINT32* const puiScrollFlags)
{
	INT16 sWorldX;
	INT16 sWorldY;
	static BOOLEAN fCountdown = 0;
	INT16 sScreenCenterX, sScreenCenterY;
	INT16 sDistToCenterY, sDistToCenterX;

	*puiScrollFlags = 0;

	GetAbsoluteScreenXYFromMapPos(sGridNo, &sWorldX, &sWorldY);

	// Find the diustance from render center to true world center
	sDistToCenterX = gsRenderCenterX - gCenterWorldX;
	sDistToCenterY = gsRenderCenterY - gCenterWorldY;

	// From render center in world coords, convert to render center in "screen" coords
	FromCellToScreenCoordinates( sDistToCenterX , sDistToCenterY, &sScreenCenterX, &sScreenCenterY );

	// Subtract screen center
	sScreenCenterX += gsCX;
	sScreenCenterY += gsCY;

	// Adjust for offset origin!
	sScreenCenterX += 0;
	sScreenCenterY += 10;

	// Get direction
	//*pbDirection = atan8( sScreenCenterX, sScreenCenterY, sWorldX, sWorldY );
	*pbDirection = atan8(gsRenderCenterX, gsRenderCenterY, CenterX(sGridNo), CenterY(sGridNo));

	// Check values!
	if ( sWorldX > ( sScreenCenterX + 20 ) )
	{
		(*puiScrollFlags) |= SCROLL_RIGHT;
	}
	if ( sWorldX < ( sScreenCenterX - 20 ) )
	{
		(*puiScrollFlags) |= SCROLL_LEFT;
	}
	if ( sWorldY > ( sScreenCenterY + 20 ) )
	{
		(*puiScrollFlags) |= SCROLL_DOWN;
	}
	if ( sWorldY < ( sScreenCenterY - 20 ) )
	{
		(*puiScrollFlags) |= SCROLL_UP;
	}


	// If we are on screen, stop
	if (sWorldX >= gsTopLeftWorldX && sWorldX <= gsBottomRightWorldX &&
		sWorldY >= gsTopLeftWorldY && sWorldY <= (gsBottomRightWorldY + 20))
	{
		// CHECK IF WE ARE DONE...
		if ( fCountdown > gScrollSlideInertiaDirection[ *pbDirection ] )
		{
			fCountdown = 0;
			return( FALSE );
		}
		else
		{
			fCountdown++;
		}
	}

	return( TRUE );
}

BOOLEAN IsPointInSoldierBoundingBox( SOLDIERTYPE *pSoldier, INT16 sX, INT16 sY )
{
	SGPRect aRect;

	// Get Rect contained in the soldier
	GetSoldierScreenRect( pSoldier, &aRect );

	return IsPointInScreenRect(sX, sY, aRect);
}


UINT16 FindRelativeSoldierPosition(const SOLDIERTYPE* const pSoldier, const INT16 sX, const INT16 sY)
{
	SGPRect aRect;
	INT16   sRelX, sRelY;
	FLOAT   dRelPer;


	// Get Rect contained in the soldier
	GetSoldierScreenRect( pSoldier, &aRect );

	if ( IsPointInScreenRectWithRelative( sX, sY, &aRect, &sRelX, &sRelY ) )
	{
		dRelPer = (FLOAT)sRelY / ( aRect.iBottom - aRect.iTop );

		// Determine relative positions
		switch( gAnimControl[ pSoldier->usAnimState ].ubHeight )
		{
			case ANIM_STAND:
				if (dRelPer < .2) return TILE_FLAG_HEAD;
				if (dRelPer < .6) return TILE_FLAG_MID;
				return TILE_FLAG_FEET;

			case ANIM_CROUCH:
				if (dRelPer < .2) return TILE_FLAG_HEAD;
				if (dRelPer < .7) return TILE_FLAG_MID;
				return TILE_FLAG_FEET;
		}
	}

	return 0;
}


void GetGridNoScreenPos( INT16 sGridNo, UINT8 ubLevel, INT16 *psScreenX, INT16 *psScreenY )
{
	INT16 sScreenX, sScreenY;
	FLOAT dOffsetX, dOffsetY;
	FLOAT dTempX_S, dTempY_S;

	// Get 'TRUE' merc position
	dOffsetX = (FLOAT)( CenterX( sGridNo ) - gsRenderCenterX );
	dOffsetY = (FLOAT)( CenterY( sGridNo ) - gsRenderCenterY );

	// OK, DONT'T ASK... CONVERSION TO PROPER Y NEEDS THIS...
	dOffsetX -= CELL_Y_SIZE;

	FloatFromCellToScreenCoordinates( dOffsetX, dOffsetY, &dTempX_S, &dTempY_S );

	sScreenX = ( g_ui.m_tacticalMapCenterX ) + (INT16)dTempX_S;
	sScreenY = ( g_ui.m_tacticalMapCenterY ) + (INT16)dTempY_S;

	// Adjust starting screen coordinates
	sScreenX -= gsRenderWorldOffsetX;
	sScreenY -= gsRenderWorldOffsetY;

	sScreenY += gsRenderHeight;

	// Adjust for world height
	sScreenY -= gpWorldLevelData[ sGridNo ].sHeight;

	// Adjust for level height
	if ( ubLevel )
	{
		sScreenY -= ROOF_LEVEL_HEIGHT;
	}

	*psScreenX = sScreenX;
	*psScreenY = sScreenY;
}
