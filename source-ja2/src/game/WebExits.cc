#ifdef __EMSCRIPTEN__
// The ways out of a sector as icons on the page (decisions/2026-12-30-exit-icons.md). To leave, the player
// has to click the very tile of a ladder, or the last 15 px of the screen with the view at the map's edge, and
// nothing shows either place until the pointer is on it. While ja2_mark_exits is on, the game state lists
// them, and ja2_exit does what the player wants there: open the menu that asks who leaves, or walk there first.
//
// Vehicles are in the list too: getting in needs a click on the very vehicle, getting out one on a small picture
// under a portrait, and to drive off one has to know that it only goes on the map screen.
//
// Whether somebody may leave decides OKForSectorExit alone, as for a click. It changes how the mercs move and
// searches paths, so it runs for a tap only, never for the state.
#include "WebExits.h"
#include "WebState.h"

#include "Campaign_Types.h"
#include "Exit_Grids.h"
#include "Font_Control.h"
#include "GameScreen.h"
#include "Handle_UI.h"
#include "Interface.h"
#include "Interface_Control.h"
#include "Interface_Dialogue.h"
#include "Interface_Items.h"
#include "Isometric_Utils.h"
#include "Map_Edgepoints.h"
#include "Map_Information.h"
#include "MapScreen.h"
#include "Message.h"
#include "Overhead.h"
#include "Overhead_Map.h"
#include "PathAI.h"
#include "RenderWorld.h"
#include "Render_Fun.h"
#include "ScreenIDs.h"
#include "Soldier_Add.h"
#include "Soldier_Control.h"
#include "Soldier_Macros.h"
#include "Squads.h"
#include "Strategic_Exit_GUI.h"
#include "Strategic_Movement.h"
#include "StrategicMap.h"
#include "Tactical_Placement_GUI.h"
#include "Text.h"
#include "Touch_UI.h"
#include "Turn_Based_Input.h"
#include "UILayout.h"
#include "Vehicles.h"
#include "WorldDef.h"

#include <emscripten.h>
#include <algorithm>
#include <utility>
#include <vector>

extern ScreenID guiCurrentScreen;

namespace {

struct Edge { char const* name; INT8 move; UINT8 direction; };
Edge const EDGES[] =
{
	{ "north", NORTH_STRATEGIC_MOVE, NORTH },
	{ "east",  EAST_STRATEGIC_MOVE,  EAST  },
	{ "south", SOUTH_STRATEGIC_MOVE, SOUTH },
	{ "west",  WEST_STRATEGIC_MOVE,  WEST  },
};
int const NUM_EDGES = 4;

// The tiles of one way out: the mouth of a mine is several of them, all to the same sector
struct Way { GridNo grid; SGPSector to; std::vector<GridNo> tiles; };

bool gMarkExits = false;
int const NO_EXIT = -100;
// Less the vehicle's id; a number for each, so a late tap never does another one
int const GET_IN = -1000, GET_OUT = -2000, DRIVE = -3000;
int gExitWant = NO_EXIT;       // ja2_exit: the exit tapped, a tile or -1 - n for EDGES[n], or a vehicle's
int gExitSent = NO_EXIT;       // ... to which the mercs were sent last
std::vector<Way> gWays;        // the exit grids of gWaysSector
bool gEdgeKnown[NUM_EDGES];    // ... and whether the player knows its edges
SGPSector gWaysSector;
double gWaysTime = -1;         // when they were collected (emscripten_get_now)

// The pointer shows an exit where there is no room or the room was seen (Handle_UI.cc SetUIMouseCursor).
// Underground everything not seen yet is dark, and an icon there would give it away. A tile next to it counts
// too: the mouth of a cave lies under the rock, and such tiles never become seen (FOV.cc).
bool isKnown(GridNo const grid)
{
	if (gWorldSector.z == 0) return GetRoom(grid) == NO_ROOM || gpWorldLevelData[grid].uiFlags & MAPELEMENT_REVEALED;
	int const x = grid % WORLD_COLS, y = grid / WORLD_COLS;
	for (int dy = -2; dy <= 2; ++dy) for (int dx = -2; dx <= 2; ++dx)
	{
		if (x + dx < 0 || x + dx >= WORLD_COLS || y + dy < 0 || y + dy >= WORLD_ROWS) continue;
		if (gpWorldLevelData[(y + dy) * WORLD_COLS + x + dx].uiFlags & MAPELEMENT_REVEALED) return true;
	}
	return false;
}

// The tiles at an edge of the map where people come in, so where one can go out on foot
std::vector<GridNo> edgeTiles(Edge const& e)
{
	std::vector<GridNo> tiles;
	auto const add = [&](std::vector<INT16> const& points)
	{
		for (INT16 const g : points) if (IsNearSectorEdge(g, e.move)) tiles.push_back(g);
	};
	switch (e.direction)
	{
		case NORTH: add(gps1stNorthEdgepointArray); add(gps2ndNorthEdgepointArray); break;
		case EAST:  add(gps1stEastEdgepointArray);  add(gps2ndEastEdgepointArray);  break;
		case SOUTH: add(gps1stSouthEdgepointArray); add(gps2ndSouthEdgepointArray); break;
		case WEST:  add(gps1stWestEdgepointArray);  add(gps2ndWestEdgepointArray);  break;
	}
	return tiles;
}

// Goes through all tiles, so only for another sector and once a second: a pit can open, a room be seen.
void collectWays()
{
	double const now = emscripten_get_now();
	if (gWaysTime >= 0 && gWaysSector == gWorldSector && now - gWaysTime < 1000) return;
	gWaysTime   = now;
	gWaysSector = gWorldSector;
	gWays.clear();

	for (int i = 0; i < NUM_EDGES; ++i)
	{
		std::vector<GridNo> const at = edgeTiles(EDGES[i]);
		gEdgeKnown[i] = gWorldSector.z == 0 || std::any_of(at.begin(), at.end(), isKnown);
	}

	std::vector<std::pair<GridNo, SGPSector>> tiles;
	for (UINT16 i = 0; i < WORLD_MAX; ++i)
	{
		EXITGRID x;
		if (gpWorldLevelData[i].pShadowHead && GetExitGrid(i, &x) && x.ubGotoSector.IsValid()) tiles.push_back({ i, x.ubGotoSector });
	}
	while (!tiles.empty())
	{
		Way w;
		w.to = tiles.back().second;
		w.tiles.push_back(tiles.back().first);
		tiles.pop_back();
		for (size_t n = 0; n < w.tiles.size(); ++n)
		{
			for (size_t t = tiles.size(); t-- > 0;)
			{
				if (tiles[t].second != w.to || PythSpacesAway(w.tiles[n], tiles[t].first) > 2) continue;
				w.tiles.push_back(tiles[t].first);
				tiles.erase(tiles.begin() + t);
			}
		}
		if (std::none_of(w.tiles.begin(), w.tiles.end(), isKnown)) continue;

		// Its place is the tile nearest the middle; always the same one, as the page knows the exit by it
		std::sort(w.tiles.begin(), w.tiles.end());
		int x = 0, y = 0, best = -1;
		for (GridNo const g : w.tiles) { x += g % WORLD_COLS; y += g / WORLD_COLS; }
		int const n = (int)w.tiles.size();
		for (GridNo const g : w.tiles)
		{
			int const dx = g % WORLD_COLS * n - x, dy = g / WORLD_COLS * n - y, d = dx * dx + dy * dy;
			if (best >= 0 && d >= best) continue;
			best = d;
			w.grid = g;
		}
		gWays.push_back(std::move(w));
	}
}

Way const* findWay(int const id)
{
	collectWays();
	for (Way const& w : gWays) if (w.grid == id) return &w;
	return nullptr;
}

bool isEdgeOpen(Edge const& e, SOLDIERTYPE const& sel)
{
	if (gWorldSector.z) return CanLeaveUnderground(e.move);
	GROUP const* const g = GetGroup(sel.ubGroupID);
	return g && (UINT32)GetSectorMvtTimeForGroup(gWorldSector.AsByte(), e.move, g) != TRAVERSE_TIME_IMPOSSIBLE;
}

// Where an edge of the map is on the screen, in framebuffer px: x for east and west, y for north and south
int edgePos(UINT8 const direction)
{
	switch (direction)
	{
		case NORTH: return -gsTopLeftWorldY;
		case SOUTH: return gsBottomY - gsTopY - gsTopLeftWorldY;
		case WEST:  return -gsTopLeftWorldX;
		default:    return gsRightX - gsLeftX - gsTopLeftWorldX;
	}
}

// The view stops up to 50 px before the edge (SCROLL_*_PADDING, Interface.h)
bool isEdgeOnView(UINT8 const direction)
{
	int const at = edgePos(direction), slack = 60;
	switch (direction)
	{
		case NORTH: return at >= gsVIEWPORT_WINDOW_START_Y - slack;
		case SOUTH: return at <= gsVIEWPORT_WINDOW_END_Y + slack;
		case WEST:  return at >= gsVIEWPORT_START_X - slack;
		default:    return at <= gsVIEWPORT_END_X + slack;
	}
}

// On the battlefield with somebody selected and nothing open over it
bool canShowExits()
{
	return guiCurrentScreen == GAME_SCREEN && gfWorldLoaded && gWorldSector.IsValid() && GetSelectedMan() &&
		!gfInSectorExitMenu && !gfTacticalIsModal && !gfInTalkPanel && !gfTacticalPlacementGUIActive && !InOverheadMap() &&
		!(gTacticalStatus.uiFlags & ENGAGED_IN_CONV);
}

// The interface takes an order: our turn, no lock, and in a mode where a click on the battlefield would
bool canUseExits()
{
	if (!canShowExits() || gTacticalStatus.ubCurrentTeam != OUR_TEAM || gfUserTurnRegionActive || gfDisableRegionActive ||
			gpItemPointer || !OkControllableMerc(GetSelectedMan())) return false;
	switch (gCurrentUIMode)
	{
		case IDLE_MODE: case MOVE_MODE: case CONFIRM_MOVE_MODE: case ACTION_MODE: case CONFIRM_ACTION_MODE:
		case HANDCURSOR_MODE: case LOOKCURSOR_MODE: case TALKCURSOR_MODE:
			return true;
		default:
			return false;
	}
}

// How far a merc is from a tile on foot; 0 when there is no way. guiPathingData then has the steps.
INT32 pathTo(SOLDIERTYPE& s, GridNo const grid)
{
	return FindBestPath(&s, grid, s.bLevel, WALKING, NO_COPYROUTE, PATH_THROUGH_PEOPLE);
}

// The tile from which a merc can leave by an exit grid: the last one before it on the way there. Nobody can
// be sent onto the exit itself, the engine keeps such tiles for leaving.
GridNo placeBefore(SOLDIERTYPE& s, Way const& w)
{
	std::vector<GridNo> tiles = w.tiles;
	std::stable_sort(tiles.begin(), tiles.end(), [&](GridNo const a, GridNo const b)
		{ return PythSpacesAway(s.sGridNo, a) < PythSpacesAway(s.sGridNo, b); });
	for (GridNo const t : tiles)
	{
		gfPlotPathToExitGrid = TRUE;
		INT32 const steps = std::min<INT32>(pathTo(s, t), lengthof(guiPathingData));
		gfPlotPathToExitGrid = FALSE;
		GridNo at = s.sGridNo, best = NOWHERE;
		for (INT32 i = 0; i < steps; ++i)
		{
			at = NewGridNo(at, DirectionInc(guiPathingData[i]));
			if (ExitGridAtGridNo(at)) break;
			if (NewOKDestination(&s, at, FALSE, s.bLevel)) best = at;
		}
		if (best != NOWHERE) return best;
	}
	return NOWHERE;
}

// The nearest tile at an edge of the map that he can walk to
GridNo placeAtEdge(SOLDIERTYPE& s, Edge const& e)
{
	std::vector<GridNo> tiles = edgeTiles(e);
	std::stable_sort(tiles.begin(), tiles.end(), [&](GridNo const a, GridNo const b)
		{ return PythSpacesAway(s.sGridNo, a) < PythSpacesAway(s.sGridNo, b); });
	int tries = 0;
	for (GridNo const g : tiles)
	{
		if (!NewOKDestination(&s, g, FALSE, s.bLevel)) continue;
		if (pathTo(s, g)) return g;
		if (++tries == 20) break;   // each goes through the whole map when there is no way
	}
	return NOWHERE;
}

// Somebody else of the group is still too far away to leave with the selected merc
bool isGroupBehind(INT8 const move, GridNo const grid)
{
	if (!gTacticalStatus.fAtLeastOneGuyOnMultiSelect) return false;
	FOR_EACH_IN_TEAM(s, OUR_TEAM)
	{
		if (!s->bInSector || !(s->uiStatusFlags & SOLDIER_MULTI_SELECTED) || !OkControllableMerc(s)) continue;
		if (!SoldierOKForSectorExit(s, move, grid)) return true;
	}
	return false;
}

// The vehicle he sits in, or is: with somebody in it, the vehicle itself is selected. nullptr on foot.
SOLDIERTYPE* vehicleOf(SOLDIERTYPE& s)
{
	if (s.uiStatusFlags & SOLDIER_VEHICLE) return &s;
	if (s.uiStatusFlags & (SOLDIER_DRIVER | SOLDIER_PASSENGER)) return &GetSoldierStructureForVehicle(GetVehicle(s.iVehicleId));
	return nullptr;
}

// Those who can get out by themselves. Somebody unconscious stays: nobody could put him back in.
std::vector<SOLDIERTYPE*> passengers(SOLDIERTYPE const& vehicle)
{
	std::vector<SOLDIERTYPE*> who;
	CFOR_EACH_PASSENGER(GetVehicle(vehicle.bVehicleID), i)
	{
		if ((*i)->bLife >= OKLIFE && !(*i)->bCollapsed) who.push_back(*i);
	}
	return who;
}

// Tanks are enemies only, OK_ENTERABLE_VEHICLE leaves them out; the helicopter is boarded on the map screen and is
// no soldier here.
bool isVehicle(SOLDIERTYPE const& s)
{
	return s.bInSector && OK_ENTERABLE_VEHICLE(&s) && s.sGridNo != NOWHERE;
}

bool canGetIn(SOLDIERTYPE const& vehicle, SOLDIERTYPE& sel)
{
	return !vehicleOf(sel) && vehicle.bVisible != -1 && OKUseVehicle(vehicle.ubProfile) && IsEnoughSpaceInVehicle(GetVehicle(vehicle.bVehicleID));
}

// Getting out and driving off are for those in it, whoever is selected: the key for the next merc does not lead
// from somebody on foot back to them.
bool canGetOut(SOLDIERTYPE const& vehicle)
{
	return !passengers(vehicle).empty();
}

// Not in a battle: nobody can leave by the map then
bool canDrive(SOLDIERTYPE const& vehicle)
{
	return canGetOut(vehicle) && !(gTacticalStatus.uiFlags & INCOMBAT);
}

// All get out. The engine puts each into a squad of his own, as it does for one; here they stay together.
void getOut(SOLDIERTYPE const& vehicle)
{
	std::vector<SOLDIERTYPE*> const who = passengers(vehicle);
	for (SOLDIERTYPE* const s : who) ExitVehicle(s);
	SOLDIERTYPE& first = *who.front();
	for (SOLDIERTYPE* const s : who) if (s != &first) AddCharacterToSquad(s, first.bAssignment);
	SetCurrentSquad(first.bAssignment, TRUE);
	SelectSoldier(&first, SELSOLDIER_FORCE_RESELECT);
}

void runVehicle(int const id)
{
	SOLDIERTYPE& sel = *GetSelectedMan();
	int const what = id <= DRIVE ? DRIVE : id <= GET_OUT ? GET_OUT : GET_IN;
	SOLDIERTYPE const* vehicle = nullptr;
	CFOR_EACH_SOLDIER(s) if (isVehicle(*s) && what - s->bVehicleID == id) vehicle = s;
	if (!vehicle || !(what == DRIVE ? canDrive(*vehicle) : what == GET_OUT ? canGetOut(*vehicle) : canGetIn(*vehicle, sel))) return;
	if (what == DRIVE)
	{
		HideTacticalTouchUI();
		ErasePath();
		OpenMapToTravel(*passengers(*vehicle).front());
		return;
	}

	INT32 x, y;
	if (!WebOnView(vehicle->dXPos, vehicle->dYPos, false, x, y))
	{
		WebLookAtTile(vehicle->sGridNo, false);
		return;
	}
	if (what == GET_OUT)
	{
		HideTacticalTouchUI();
		ErasePath();
		getOut(*vehicle);
		return;
	}

	bool const battle = gTacticalStatus.uiFlags & INCOMBAT;
	FOR_EACH_IN_TEAM(s, OUR_TEAM)
	{
		if (s == &sel || (gTacticalStatus.fAtLeastOneGuyOnMultiSelect && s->uiStatusFlags & SOLDIER_MULTI_SELECTED))
		{
			s->usUIMovementMode = GetMoveStateBasedOnStance(s, gAnimControl[s->usAnimState].ubEndHeight);
		}
	}
	// In a battle only from the tile beside it, which costs nothing: the way there the player chooses himself
	if (sel.bLevel > 0 || (battle && FindGridNoFromSweetSpotWithStructDataFromSoldier(&sel, sel.usUIMovementMode, 5, 0, vehicle) != sel.sGridNo))
	{
		ScreenMsg(FONT_MCOLOR_LTYELLOW, MSG_UI_FEEDBACK, st_format_printf(TacticalStr[MERC_IS_TOO_FAR_AWAY_STR], sel.name));
		return;
	}
	HideTacticalTouchUI();
	ErasePath();
	guiPendingOverrideEvent = A_CHANGE_TO_MOVE;
	if (SendSelectedIntoVehicle(*vehicle) == 0) ScreenMsg(FONT_MCOLOR_LTYELLOW, MSG_UI_FEEDBACK, TacticalStr[NO_PATH]);
}

} // namespace

void AppendWebExits(std::string& j)
{
	j += ",\"exits\":";
	if (!gMarkExits || !canShowExits())
	{
		j += "null";
		return;
	}
	bool first = true;
	auto const add = [&](int const id, char const* const dir, SGPSector const& to, INT32 const x, INT32 const y, bool const on)
	{
		j += first ? "{\"id\":" : ",{\"id\":";
		first = false;
		j += std::to_string(id);
		j += ",\"dir\":\"";   j += dir;
		j += "\",\"to\":\"";  j += to.AsShortString().c_str();
		j += "\",\"level\":"; j += std::to_string(to.z);
		j += ",\"x\":";       j += std::to_string(x);
		j += ",\"y\":";       j += std::to_string(y);
		j += ",\"on\":";      j += on ? "true}" : "false}";
	};
	j += '[';
	SOLDIERTYPE& sel = *GetSelectedMan();
	bool const drives = vehicleOf(sel) != nullptr;   // then the vehicle's buttons only: see RunWebExit
	collectWays();
	for (int i = 0; i < NUM_EDGES; ++i)
	{
		Edge const& e = EDGES[i];
		if (drives || !gEdgeKnown[i] || !isEdgeOpen(e, sel)) continue;
		bool const across = e.direction == NORTH || e.direction == SOUTH;
		int const midX = (gsVIEWPORT_START_X + gsVIEWPORT_END_X) / 2, midY = (gsVIEWPORT_WINDOW_START_Y + gsVIEWPORT_WINDOW_END_Y) / 2;
		SGPSector to = gWorldSector;
		to.x += e.direction == EAST  ? 1 : e.direction == WEST  ? -1 : 0;
		to.y += e.direction == SOUTH ? 1 : e.direction == NORTH ? -1 : 0;
		add(-1 - i, e.name, to, across ? midX : edgePos(e.direction), across ? edgePos(e.direction) : midY, isEdgeOnView(e.direction));
	}
	CFOR_EACH_SOLDIER(s)
	{
		if (!isVehicle(*s)) continue;
		INT32 x, y;
		bool const on = WebOnView(s->dXPos, s->dYPos, false, x, y);
		if (canGetIn(*s, sel)) add(GET_IN - s->bVehicleID, "in", gWorldSector, x, y, on);
		if (!on && vehicleOf(sel) != s) continue;   // out of view one button is enough
		if (canGetOut(*s)) add(GET_OUT - s->bVehicleID, "out", gWorldSector, x, y, on);
		if (canDrive(*s)) add(DRIVE - s->bVehicleID, "drive", gWorldSector, x, y, on);
	}
	for (Way const& w : gWays)
	{
		if (drives) break;
		INT16 cx, cy;
		INT32 x, y;
		ConvertGridNoToCenterCellXY(w.grid, &cx, &cy);
		bool const on = WebOnView(cx, cy, false, x, y);
		add(w.grid, w.to.z < gWorldSector.z ? "up" : w.to.z > gWorldSector.z ? "down" : "through", w.to, x, y, on);
	}
	j += ']';
}

void RunWebExit()
{
	if (gExitWant == NO_EXIT) return;
	int const id = gExitWant;
	gExitWant = NO_EXIT;
	if (!canUseExits()) return;
	if (id <= GET_IN)
	{
		runVehicle(id);
		return;
	}

	SOLDIERTYPE& sel = *GetSelectedMan();
	// Vehicles travel by the map screen only. One sent across the battlefield would wait there for ever, and over an
	// edge it goes without the people in it.
	if (vehicleOf(sel))
	{
		ScreenMsg(FONT_MCOLOR_LTYELLOW, MSG_UI_FEEDBACK, TacticalStr[VEHICLE_CANT_MOVE_IN_TACTICAL]);
		return;
	}
	Edge const* const edge = id < 0 && id >= -NUM_EDGES ? &EDGES[-1 - id] : nullptr;
	Way const* const way = edge ? nullptr : findWay(id);
	if (!edge && !way) return;
	bool const battle = gTacticalStatus.uiFlags & INCOMBAT;
	INT8 const move = edge ? edge->move : -1;
	GridNo const grid = edge ? 0 : way->grid;

	// Somebody can leave: ask who. With others of the group still on their way the first tap sends for them;
	// the second one always opens the menu.
	BOOLEAN const ok = OKForSectorExit(move, grid);
	if (ok && (ok == 2 || battle || gExitSent == id || !isGroupBehind(move, grid)))
	{
		gExitSent = NO_EXIT;
		HideTacticalTouchUI();
		ErasePath();
		InitSectorExitMenu(edge ? edge->direction : DIRECTION_EXITGRID, grid);
		return;
	}

	// Not on the screen: show it first
	INT16 cx, cy;
	INT32 x, y;
	if (edge)
	{
		if (!isEdgeOnView(edge->direction))
		{
			bool const across = edge->direction == NORTH || edge->direction == SOUTH;
			int const d = edgePos(edge->direction) - (across ? g_ui.m_tacticalMapCenterY : g_ui.m_tacticalMapCenterX);
			FromScreenToCellCoordinates(across ? 0 : d, across ? d : 0, &cx, &cy);
			INT32 const row = (gsRenderCenterY + cy) / CELL_Y_SIZE, col = (gsRenderCenterX + cx) / CELL_X_SIZE;
			INT32 const to = std::clamp<INT32>(row, 0, WORLD_ROWS - 1) * WORLD_COLS + std::clamp<INT32>(col, 0, WORLD_COLS - 1);
			WebLookAtTile(to, false);
			return;
		}
	}
	else
	{
		ConvertGridNoToCenterCellXY(grid, &cx, &cy);
		if (!WebOnView(cx, cy, false, x, y))
		{
			WebLookAtTile(grid, false);
			return;
		}
	}

	// Too far away, or not allowed: this side is closed, a robot nobody controls, somebody who may not go alone
	// (then those of the group who are behind are sent for). In a battle every step costs, so there the player
	// walks himself.
	bool const alone = (gfLoneEPCAttemptingTraversal || gubLoneMercAttemptingToAbandonEPCs) && !isGroupBehind(move, grid);
	bool const robot = AM_A_ROBOT(&sel) && !CanRobotBeControlled(&sel);
	if (!robot) gfRobotWithoutControllerAttemptingTraversal = FALSE;
	if (battle || gfInvalidTraversal || alone || robot || sel.bLevel > 0)
	{
		SayWhyNoExit(sel);
		return;
	}
	GridNo const place = edge ? placeAtEdge(sel, *edge) : placeBefore(sel, *way);
	if (place == NOWHERE)
	{
		ScreenMsg(FONT_MCOLOR_LTYELLOW, MSG_UI_FEEDBACK, TacticalStr[NO_PATH]);
		return;
	}
	gExitSent = id;
	HideTacticalTouchUI();
	SendSelectedTo(place);
}

// For the exit icons (exits.js): while on, the game state has exits.
extern "C" EMSCRIPTEN_KEEPALIVE void ja2_mark_exits(int const on)
{
	gMarkExits = on != 0;
	gWaysTime  = -1;
}

// A tap on the icon of an exit (its id in the state): opens the menu that asks who leaves when somebody is near
// enough, else brings the view there, else sends the selected mercs; in a battle, or when leaving is not
// possible at all, it says why in the game's own words. On a vehicle's: the selected mercs get in, all in it get
// out, or the map opens to choose where it goes. Runs at the end of the frame, like the quick save.
// Returns 1 when the interface takes orders now.
extern "C" EMSCRIPTEN_KEEPALIVE int ja2_exit(int const id)
{
	if (!canUseExits()) return 0;
	gExitWant = id;
	return 1;
}
#endif
