#ifdef __EMSCRIPTEN__
// The game state for the page: what JavaScript cannot see from outside the engine. The page has it as
// window.__ja2GameState (index.html, window.__ja2State); its controls and guide read it, and its
// tests check it. One JSON object, sent only when something in it changed:
//
//   screen    the current ScreenID, also the message box (14) and fades (13)
//   sector    the loaded tactical sector ("B13") and its level (0 surface, 1-3 below), or null
//   battle    turn-based combat (INCOMBAT); ourTurn: the player's team is to move
//   enemies   enemies are in the loaded sector (tactical status)
//   uiMode    the tactical UI mode (Handle_UI.h UI_MODE)
//   lock      what holds the interface behind the clock cursor: "turn" the player's own order that is still
//             being carried out (Handle_UI.cc SetUIBusy), "ui" the other side's turn, an explosion, a talk,
//             ...; else null. Not the same as uiMode, which can be another one while the lock is on.
//   touchMenu the Do/Run/X menu: its mode ("move", "action", "shoot") and the rect of its buttons
//             in framebuffer px, or null
//   assignMenu a merc's assignment menu is open on the tactical screen (the long press, Touch_UI.cc)
//   talking   on the tactical screen: "panel" while a talk panel is open, "quote" while someone speaks
//             without one (DialogueActive), else false; subtitles: the subtitles option is on
//   laptop    the laptop page (Laptop.h LaptopMode) on the laptop screen, else null
//   mapSel    the sector selected on the strategic map, on that screen, else null
//   minute    the game clock (GetWorldTotalMin)
//   canSave   a quick save is possible now (ja2_quick_save); canLoad: a quick load (ja2_quick_load)
//   mercs     the player's mercs in the loaded sector: profile id, name, selected, in the multi-
//             selection, action points, and on the tactical screen where they stand, in framebuffer px (null when
//             off screen)
//   itemMarks while ja2_mark_items is on, on the tactical screen: the items not seen yet and the
//             traps, one per tile, in framebuffer px, with their kind (trap, hidden, buried, box,
//             unseen); else null
#include "WebState.h"

#include "ContentManager.h"
#include "Game_Clock.h"
#include "GameInstance.h"
#include "GameScreen.h"
#include "GameSettings.h"
#include "Campaign_Types.h"
#include "Dialogue_Control.h"
#include "Fade_Screen.h"
#include "Handle_Items.h"
#include "Interface_Dialogue.h"
#include "Handle_UI.h"
#include "Items.h"
#include "ItemModel.h"
#include "Interface.h"
#include "Isometric_Utils.h"
#include "Laptop.h"
#include "Map_Information.h"
#include "Map_Screen_Interface.h"
#include "Map_Screen_Interface_Bottom.h"
#include "Map_Screen_Interface_Map.h"
#include "MercProfile.h"
#include "MainMenuScreen.h"
#include "Options_Screen.h"
#include "Overhead_Map.h"
#include "Strategic_Exit_GUI.h"
#include "Tactical_Placement_GUI.h"
#include "Overhead.h"
#include "PreBattle_Interface.h"
#include "QuestText.h"
#include "Quests.h"
#include "RenderWorld.h"
#include "SaveLoadScreen.h"
#include "ScreenIDs.h"
#include "Soldier_Control.h"
#include "Soldier_Profile.h"
#include "StrategicMap.h"
#include "StrategicMap_Secrets.h"
#include "StrategicMapSecretModel.h"
#include "Strategic_Movement.h"
#include "Tactical_Save.h"
#include "TeamTurns.h"
#include "Timer_Control.h"
#include "World_Items.h"
#include "Touch_UI.h"
#include "UILayout.h"

#include <emscripten.h>
#include <algorithm>
#include <map>
#include <string>

extern ScreenID guiCurrentScreen;

namespace {

// Quick save and load, as the Alt+S and Alt+L keys allow them on the tactical screen and the
// strategic map (Turn_Based_Input.cc, MapScreen.cc).
bool canQuickSave()
{
	if (!CanGameBeSaved()) return false;
	if (guiCurrentScreen == GAME_SCREEN) return !fDisableMapInterfaceDueToBattle && !(gTacticalStatus.uiFlags & ENGAGED_IN_CONV);
	if (guiCurrentScreen == MAP_SCREEN) return AllowedToExitFromMapscreenTo(MAP_EXIT_TO_SAVE);
	return false;
}
bool canQuickLoad()
{
	if (guiCurrentScreen == GAME_SCREEN) return !(gTacticalStatus.uiFlags & ENGAGED_IN_CONV) && !gfTacticalPlacementGUIActive;
	if (guiCurrentScreen == MAP_SCREEN) return AllowedToExitFromMapscreenTo(MAP_EXIT_TO_LOAD);
	if (guiCurrentScreen == MAINMENU_SCREEN) return AreThereAnySavedGameFiles();
	return false;
}

enum class Pending { None, Save, Load };
Pending gPending = Pending::None;
bool gMarkItems = false;

void runPending()
{
	Pending const p = gPending;
	gPending = Pending::None;
	if (p == Pending::Save && canQuickSave())
	{
		guiPreviousOptionScreen = guiCurrentScreen;
		DoQuickSave();
	}
	else if (p == Pending::Load && canQuickLoad())
	{
		if (guiCurrentScreen == MAINMENU_SCREEN)
		{
			QuickLoadFromMainMenu();
			return;
		}
		// The button works in states the keys do not reach: with a menu open, the game paused, the overview
		// map up. The load waits behind a fade-out that needs the clock running and the tactical screen's
		// normal frame, so with any of those it never came.
		guiPreviousOptionScreen = guiCurrentScreen;
		if (guiCurrentScreen == GAME_SCREEN)
		{
			ClearInterface();
			if (gfInSectorExitMenu) RemoveSectorExitMenu(FALSE);
			if (InOverheadMap()) KillOverheadMap();
			if (gfTacticalIsModal) EndModalTactical();
			LeaveTacticalScreen(GAME_SCREEN);
		}
		PauseTime(FALSE);
		DoQuickLoad();
	}
}

void str(std::string& out, const char* s)
{
	out += '"';
	for (; *s; ++s)
	{
		if (*s == '"' || *s == '\\') out += '\\';
		if ((unsigned char)*s >= 0x20) out += *s;
	}
	out += '"';
}

void num(std::string& out, long v) { out += std::to_string(v); }

const char* touchMode(TacticalTouchUIMode m)
{
	switch (m)
	{
		case TacticalTouchUIMode::ConfirmMove:   return "move";
		case TacticalTouchUIMode::ConfirmAction: return "action";
		case TacticalTouchUIMode::ConfirmShoot:  return "shoot";
	}
	return "";
}

std::string buildState()
{
	std::string j = "{\"screen\":";
	num(j, guiCurrentScreen);

	bool const world = gfWorldLoaded && gWorldSector.IsValid();
	j += ",\"sector\":";
	if (world) str(j, gWorldSector.AsShortString().c_str()); else j += "null";
	j += ",\"level\":";
	num(j, world ? gWorldSector.z : 0);

	j += ",\"battle\":";
	j += (gTacticalStatus.uiFlags & INCOMBAT) ? "true" : "false";
	j += ",\"ourTurn\":";
	j += gTacticalStatus.ubCurrentTeam == OUR_TEAM ? "true" : "false";
	j += ",\"enemies\":";
	j += gTacticalStatus.fEnemyInSector ? "true" : "false";
	j += ",\"uiMode\":";
	num(j, gCurrentUIMode);
	j += ",\"lock\":";
	j += gfUserTurnRegionActive ? "\"turn\"" : gfDisableRegionActive ? "\"ui\"" : "null";

	j += ",\"touchMenu\":";
	SGPRect r;
	TacticalTouchUIMode mode;
	if (guiCurrentScreen == GAME_SCREEN && GetTacticalTouchUIRect(r, mode))
	{
		j += "{\"mode\":";
		str(j, touchMode(mode));
		j += ",\"x\":"; num(j, r.iLeft);
		j += ",\"y\":"; num(j, r.iTop);
		j += ",\"w\":"; num(j, r.iRight - r.iLeft);
		j += ",\"h\":"; num(j, r.iBottom - r.iTop);
		j += '}';
	}
	else j += "null";
	j += ",\"touchTarget\":";
	if (guiCurrentScreen == GAME_SCREEN && GetTacticalTouchUITarget(mode))
		str(j, mode == TacticalTouchUIMode::ConfirmMove && IsPointerOnEnterableVehicle() ? "vehicle" : touchMode(mode));
	else j += "null";
	j += ",\"talking\":";
	j += guiCurrentScreen != GAME_SCREEN ? "false" : gfInTalkPanel ? "\"panel\"" : DialogueActive() ? "\"quote\"" : "false";
	j += ",\"subtitles\":";
	j += gGameSettings.fOptions[TOPTION_SUBTITLES] ? "true" : "false";
	j += ",\"assignMenu\":";
	j += guiCurrentScreen == GAME_SCREEN && fShowAssignmentMenu ? "true" : "false";

	j += ",\"laptop\":";
	if (guiCurrentScreen == LAPTOP_SCREEN) num(j, guiCurrentLaptopMode); else j += "null";
	j += ",\"mapSel\":";
	if (guiCurrentScreen == MAP_SCREEN && sSelMap.IsValid()) str(j, sSelMap.AsShortString().c_str()); else j += "null";
	j += ",\"minute\":";
	num(j, GetWorldTotalMin());
	j += ",\"canSave\":";
	j += canQuickSave() ? "true" : "false";
	j += ",\"canLoad\":";
	j += canQuickLoad() ? "true" : "false";

	j += ",\"mercs\":[";
	bool first = true;
	SOLDIERTYPE const* const sel = GetSelectedMan();
	if (world)
	{
		FOR_EACH_IN_TEAM(s, OUR_TEAM)
		{
			if (!s->bInSector || s->sSector != gWorldSector) continue;
			if (!first) j += ',';
			first = false;
			j += "{\"id\":"; num(j, s->ubProfile);
			j += ",\"name\":"; str(j, s->name.c_str());
			j += ",\"sel\":"; j += s == sel ? "true" : "false";
			j += ",\"multi\":"; j += (s->uiStatusFlags & SOLDIER_MULTI_SELECTED) ? "true" : "false";
			j += ",\"ap\":"; num(j, s->bActionPoints);
			// Where it stands: the centre of its tile at its level, as GetSoldierTRUEScreenPos works
			// it out before the animation's offsets.
			j += ",\"pos\":";
			if (guiCurrentScreen == GAME_SCREEN && s->sGridNo != NOWHERE)
			{
				FLOAT sx, sy;
				FloatFromCellToScreenCoordinates(s->dXPos - gsRenderCenterX, s->dYPos - gsRenderCenterY, &sx, &sy);
				INT32 const x = g_ui.m_tacticalMapCenterX + (INT32)sx;
				INT32 const y = g_ui.m_tacticalMapCenterY + (INT32)sy - (s->bLevel ? ROOF_LEVEL_HEIGHT : 0);
				if (x >= gsVIEWPORT_START_X && x < gsVIEWPORT_END_X && y >= gsVIEWPORT_WINDOW_START_Y && y < gsVIEWPORT_WINDOW_END_Y)
				{
					j += "{\"x\":"; num(j, x);
					j += ",\"y\":"; num(j, y);
					j += '}';
				}
				else j += "null";
			}
			else j += "null";
			j += '}';
		}
	}
	j += ']';

	// Items the player has not seen, and traps, where they lie on screen (ja2_mark_items), one mark
	// per tile with the most telling kind.
	j += ",\"itemMarks\":";
	if (gMarkItems && world && guiCurrentScreen == GAME_SCREEN)
	{
		std::map<INT32, int> tiles; // grid * 2 + roof → kind
		CFOR_EACH_WORLD_ITEM(wi)
		{
			if (wi.o.usItem == NOTHING || wi.sGridNo == NOWHERE) continue;
			bool const trap = wi.usFlags & WORLD_ITEM_ARMED_BOMB;
			if (wi.bVisible == VISIBLE && !trap) continue;
			int const kind = trap ? 0 : wi.bVisible == HIDDEN_ITEM ? 1 : wi.bVisible == BURIED ? 2 : wi.bVisible == HIDDEN_IN_OBJECT ? 3 : 4;
			INT32 const key = wi.sGridNo * 2 + (wi.ubLevel ? 1 : 0);
			auto const it = tiles.find(key);
			if (it == tiles.end() || kind < it->second) tiles[key] = kind;
		}
		static char const* const KINDS[] = { "trap", "hidden", "buried", "box", "unseen" };
		j += '[';
		bool first_mark = true;
		for (auto const& t : tiles)
		{
			INT16 cx, cy;
			ConvertGridNoToCenterCellXY(t.first / 2, &cx, &cy);
			FLOAT sx, sy;
			FloatFromCellToScreenCoordinates(cx - gsRenderCenterX, cy - gsRenderCenterY, &sx, &sy);
			INT32 const x = g_ui.m_tacticalMapCenterX + (INT32)sx;
			INT32 const y = g_ui.m_tacticalMapCenterY + (INT32)sy - (t.first % 2 ? ROOF_LEVEL_HEIGHT : 0);
			if (x < gsVIEWPORT_START_X || x >= gsVIEWPORT_END_X || y < gsVIEWPORT_WINDOW_START_Y || y >= gsVIEWPORT_WINDOW_END_Y) continue;
			if (!first_mark) j += ',';
			first_mark = false;
			j += "{\"x\":"; num(j, x);
			j += ",\"y\":"; num(j, y);
			j += ",\"k\":"; str(j, KINDS[t.second]);
			j += '}';
		}
		j += ']';
	}
	else j += "null";
	j += '}';
	return j;
}

void field(std::string& j, char const* const name, long const v)
{
	if (j.back() != '{') j += ',';
	str(j, name);
	j += ':';
	num(j, v);
}

// One soldier for ja2_diag: what he is doing and what he waits for.
void diagSoldier(std::string& j, SOLDIERTYPE const& s)
{
	j += '{';
	field(j, "id", s.ubID);
	field(j, "team", s.bTeam);
	j += ",\"name\":"; str(j, s.name.c_str());
	field(j, "ap", s.bActionPoints);
	field(j, "life", s.bLife);
	field(j, "flags", s.uiStatusFlags);
	field(j, "grid", s.sGridNo);
	field(j, "dest", s.sDestination);
	field(j, "final", s.sFinalDestination);
	field(j, "path", s.ubPathIndex);
	field(j, "pathLen", s.ubPathDataSize);
	field(j, "anim", s.usAnimState);
	field(j, "frame", s.usAniFrame);
	field(j, "pendAnim", s.usPendingAnimation);
	field(j, "pendAct", s.ubPendingAction);
	field(j, "stopped", s.fNoAPToFinishMove);
	field(j, "why", s.ubReasonCantFinishMove);
	field(j, "delayed", s.fDelayedMovement);
	field(j, "pausedMove", s.fPausedMove);
	field(j, "pauseAnim", s.fPauseAllAnimation);
	field(j, "turning", s.fTurningUntilDone);
	field(j, "proneTurn", s.fTurningFromPronePosition);
	field(j, "collapsed", s.bCollapsed);
	field(j, "ai", s.bAction);
	field(j, "aiNext", s.bNextAction);
	field(j, "aiBusy", s.bActionInProgress);
	field(j, "myTurn", s.fTurnInProgress);
	j += '}';
}

// What the interface is waiting for, for the page's flight recorder and the tests (ja2_diag).
std::string buildDiag()
{
	UINT32 const now = GetJA2Clock();
	std::string j = "{";
	field(j, "clock", now);
	field(j, "screen", guiCurrentScreen);
	field(j, "uiMode", gCurrentUIMode);
	field(j, "event", guiCurrentEvent);
	field(j, "pending", guiPendingOverrideEvent);
	field(j, "turnLock", gfUserTurnRegionActive);
	field(j, "uiLock", gfDisableRegionActive);
	field(j, "lockAge", UIBusyFor());
	field(j, "released", guiUILocksReleased);
	field(j, "team", gTacticalStatus.ubCurrentTeam);
	field(j, "flags", gTacticalStatus.uiFlags);
	field(j, "attackBusy", gTacticalStatus.ubAttackBusyCount);
	field(j, "hiddenInt", gfHiddenInterrupt);
	field(j, "intQueue", gubOutOfTurnPersons);
	field(j, "sighting", gTacticalStatus.fEnemySightingOnTheirTurn);
	field(j, "aiSince", now - gTacticalStatus.uiTimeSinceMercAIStart);
	field(j, "modal", gfTacticalIsModal);
	field(j, "talk", gfInTalkPanel);
	field(j, "dialogue", DialogueActive());
	field(j, "paused", gfGamePaused);
	field(j, "pauseLock", gfLockPauseState);
	field(j, "pauseWhy", guiLockPauseStateLastReasonId);
	field(j, "fade", gfFadeInitialized);
	field(j, "cursor", guiCurrentCursorGridNo);
	SOLDIERTYPE const* const sel = GetSelectedMan();
	j += ",\"sel\":";
	if (sel) diagSoldier(j, *sel); else j += "null";
	// Everyone else who may be the one the game waits for: under AI control or on the move.
	j += ",\"others\":[";
	int n = 0;
	if (gfWorldLoaded)
	{
		CFOR_EACH_SOLDIER(s)
		{
			if (!s->bInSector || s == sel || s->bLife == 0) continue;
			bool const busy = s->uiStatusFlags & SOLDIER_UNDERAICONTROL || s->fDelayedMovement || s->usPendingAnimation != NO_PENDING_ANIMATION ||
				(s->sFinalDestination != NOWHERE && s->sFinalDestination != s->sGridNo);
			if (!busy || n == 8) continue;
			if (n++) j += ',';
			diagSoldier(j, *s);
		}
	}
	j += "]}";
	return j;
}

const char* profileKind(MercProfile const& m)
{
	if (m.isAIMMerc())  return "aim";
	if (m.isMERCMerc()) return "merc";
	if (m.isIMPMerc())  return "imp";
	if (m.isRPC())      return "rpc";
	if (m.isNPC())      return "npc";
	return "";
}

void sector(std::string& out, SGPSector const& s)
{
	if (!s.IsValid()) { out += "null"; return; }
	str(out, s.AsShortString().c_str());
	out += ",\"level\":";
	num(out, s.z);
}

// Items as they lie: the loaded sector's (gWorldItems) or another's from its temp file.
void itemList(std::string& j, SGPSector const& sec, std::vector<WORLDITEM> const& items)
{
	j += "{\"sector\":"; sector(j, sec);
	j += ",\"list\":[";
	bool first = true;
	for (WORLDITEM const& wi : items)
	{
		if (!wi.fExists || wi.o.usItem == NOTHING || wi.sGridNo == NOWHERE) continue;
		if (!first) j += ',';
		first = false;
		j += "{\"name\":"; str(j, GCM->getItem(wi.o.usItem)->getName().c_str());
		j += ",\"n\":"; num(j, wi.o.usItem == MONEY ? (long)wi.o.uiMoneyAmount : wi.o.ubNumberOfObjects);
		j += ",\"money\":"; j += wi.o.usItem == MONEY ? "true" : "false";
		j += ",\"vis\":"; num(j, wi.bVisible);
		j += ",\"trap\":"; j += (wi.usFlags & WORLD_ITEM_ARMED_BOMB) ? "true" : "false";
		j += ",\"grid\":"; num(j, wi.sGridNo);
		j += ",\"roof\":"; j += wi.ubLevel ? "true" : "false";
		j += '}';
	}
	j += "]}";
}

bool onGameScreens()
{
	return guiCurrentScreen == GAME_SCREEN || guiCurrentScreen == MAP_SCREEN || guiCurrentScreen == LAPTOP_SCREEN ||
		guiCurrentScreen == SHOPKEEPER_SCREEN || guiCurrentScreen == AUTORESOLVE_SCREEN || guiCurrentScreen == MSG_BOX_SCREEN;
}

std::string buildWorld()
{
	std::string j = "{\"minute\":";
	num(j, GetWorldTotalMin());

	j += ",\"people\":[";
	bool first = true;
	for (MercProfile const* const m : GCM->listMercProfiles())
	{
		if (m->isVehicle()) continue;
		char const* const kind = profileKind(*m);
		if (!*kind) continue;
		MERCPROFILESTRUCT const& p = m->getStruct();
		if (p.zNickname.empty()) continue;
		// On the player's team the soldier knows where it is; the profile's sector is where the
		// strategic layer last put the person.
		SOLDIERTYPE const* const s = FindSoldierByProfileIDOnPlayerTeam(m->getID());
		if (!first) j += ',';
		first = false;
		j += "{\"id\":"; num(j, m->getID());
		j += ",\"name\":"; str(j, p.zNickname.c_str());
		j += ",\"full\":"; str(j, p.zName.c_str());
		j += ",\"kind\":"; str(j, kind);
		j += ",\"sector\":"; sector(j, s ? s->sSector : p.sSector);
		j += ",\"team\":"; j += s ? "true" : "false";
		j += ",\"dead\":"; j += p.bMercStatus == MERC_IS_DEAD ? "true" : "false";
		j += ",\"recruited\":"; j += (p.ubMiscFlags & PROFILE_MISC_FLAG_RECRUITED) ? "true" : "false";
		j += ",\"escort\":"; j += (p.ubMiscFlags & PROFILE_MISC_FLAG_EPCACTIVE) ? "true" : "false";
		j += ",\"angry\":"; j += (p.ubMiscFlags3 & PROFILE_MISC_FLAG3_NPC_PISSED_OFF) ? "true" : "false";
		j += ",\"left\":"; j += (p.ubMiscFlags2 & PROFILE_MISC_FLAG2_LEFT_COUNTRY) ? "true" : "false";
		j += ",\"away\":"; j += (p.ubMiscFlags2 & PROFILE_MISC_FLAG2_DONT_ADD_TO_SECTOR) ? "true" : "false";
		j += '}';
	}

	j += "],\"quests\":[";
	for (int i = 0; i < MAX_QUESTS; ++i)
	{
		if (i) j += ',';
		j += "{\"id\":"; num(j, i);
		j += ",\"name\":"; str(j, QuestDescText[i].c_str());
		j += ",\"state\":"; num(j, gubQuest[i]);
		j += '}';
	}

	j += "],\"secrets\":[";
	first = true;
	for (StrategicMapSecretModel const* const s : GCM->getMapSecrets())
	{
		if (!first) j += ',';
		first = false;
		j += "{\"sector\":"; str(j, SGPSector((UINT32)s->sectorID).AsShortString().c_str());
		j += ",\"sam\":"; j += s->isSAMSite ? "true" : "false";
		j += ",\"found\":"; j += IsSecretFoundAt(s->sectorID) ? "true" : "false";
		j += '}';
	}

	// Enemies: the garrison of each sector, the groups standing in it (on the road: between
	// sectors, counted where they were last), creatures and bloodcats; underground the same.
	// The story facts (Facts.h), as the numbers of those that are true. Most are stored as they
	// happen. Others CheckFact() works out from other state when the game asks, and the array keeps
	// whatever it found last time; those that do not depend on a conversation (who speaks, who stands
	// near) are worked out afresh here. The array is put back afterwards, so the game sees no change.
	static Fact const DERIVED[] = {
		FACT_DIMITRI_DEAD, FACT_IRA_UNHIRED_AND_ALIVE, FACT_FATHER_DRUNK, FACT_MICKY_DRUNK, FACT_BRENDA_DEAD,
		FACT_CARMEN_IN_C5, FACT_JOEY_IN_C5, FACT_JOEY_DEAD, FACT_JOEY_ALIVE, FACT_REBELS_HATE_PLAYER,
		FACT_CARMEN_HAS_TEN_THOUSAND, FACT_SLAY_HIRED_AND_WORKED_FOR_48_HOURS, FACT_QUEEN_DEAD,
		FACT_DYNAMO_IN_J9, FACT_DYNAMO_ALIVE, FACT_JOHN_AND_MARY_EPCS, FACT_MARY_ALIVE, FACT_JOHN_ALIVE,
		FACT_MARY_DEAD, FACT_RECEIVING_INCOME_FROM_DCAC, FACT_PLAYER_BEEN_TO_K4, FACT_WARDEN_DEAD,
		FACT_PLAYER_PAID_FOR_TWO_IN_BROTHEL, FACT_ELGIN_ALIVE, FACT_PLAYER_OWNS_2_TOWNS_INCLUDING_OMERTA,
		FACT_PLAYER_OWNS_3_TOWNS_INCLUDING_OMERTA, FACT_PLAYER_OWNS_4_TOWNS_INCLUDING_OMERTA,
		FACT_PLAYER_DOING_POORLY, FACT_PLAYER_DOING_WELL, FACT_PLAYER_DOING_VERY_WELL,
		FACT_BLOODCAT_QUEST_STARTED_TWO_DAYS_AGO, FACT_TOP_AND_BOTTOM_LEVELS_CLEARED,
		FACT_DONT_OWE_KINGPIN_MONEY, FACT_NO_CLUB_FIGHTING_ALLOWED, FACT_DOREEN_ALIVE, FACT_WALDO_ALIVE,
		FACT_PERKO_ALIVE, FACT_TONY_ALIVE, FACT_VINCE_ALIVE, FACT_JENNY_ALIVE, FACT_ARNOLD_ALIVE,
		FACT_I16_BLOODCATS_KILLED, FACT_PLAYER_SPOKE_TO_DRASSEN_MINER, FACT_PLAYER_SPOKE_TO_CAMBRIA_MINER,
		FACT_PLAYER_SPOKE_TO_CHITZENA_MINER, FACT_PLAYER_SPOKE_TO_ALMA_MINER, FACT_PLAYER_SPOKE_TO_GRUMM_MINER,
		FACT_WALKER_AT_BAR, FACT_SKYRIDER_IN_B15, FACT_SKYRIDER_IN_C16, FACT_SKYRIDER_IN_E14,
		FACT_SKYRIDER_IN_D12, FACT_KINGPIN_IS_ENEMY, FACT_245,
	};
	UINT8 saved[NUM_FACTS];
	std::copy(gubFact, gubFact + NUM_FACTS, saved);
	for (Fact const f : DERIVED) CheckFact(f, NO_PROFILE);
	j += "],\"facts\":[";
	first = true;
	for (int i = 0; i < NUM_FACTS; ++i)
	{
		if (!gubFact[i]) continue;
		if (!first) j += ',';
		first = false;
		num(j, i);
	}
	std::copy(saved, saved + NUM_FACTS, gubFact);

	j += "],\"enemies\":[";
	first = true;
	auto enemies = [&](SGPSector const& sec, int troops, int elites, int admins, int creatures, int cats, int moving)
	{
		if (!troops && !elites && !admins && !creatures && !cats) return;
		if (!first) j += ',';
		first = false;
		j += "{\"sector\":"; sector(j, sec);
		j += ",\"troops\":"; num(j, troops);
		j += ",\"elites\":"; num(j, elites);
		j += ",\"admins\":"; num(j, admins);
		j += ",\"creatures\":"; num(j, creatures);
		j += ",\"cats\":"; num(j, cats);
		j += ",\"moving\":"; num(j, moving);
		j += '}';
	};
	for (UINT32 id = 0; id < 256; ++id)
	{
		SGPSector const sec(id);
		if (!sec.IsValid()) continue;
		SECTORINFO const& si = SectorInfo[id];
		int troops = si.ubNumTroops, elites = si.ubNumElites, admins = si.ubNumAdmins, moving = 0;
		CFOR_EACH_ENEMY_GROUP(g)
		{
			if (g->fVehicle || g->ubSector != sec || !g->pEnemyGroup) continue;
			troops += g->pEnemyGroup->ubNumTroops;
			elites += g->pEnemyGroup->ubNumElites;
			admins += g->pEnemyGroup->ubNumAdmins;
			if (g->fBetweenSectors) moving += g->ubGroupSize;
		}
		enemies(sec, troops, elites, admins, si.ubNumCreatures, si.bBloodCats > 0 ? si.bBloodCats : 0, moving);
	}
	for (UNDERGROUND_SECTORINFO const* u = gpUndergroundSectorInfoHead; u; u = u->next)
	{
		enemies(u->ubSector, u->ubNumTroops, u->ubNumElites, u->ubNumAdmins, u->ubNumCreatures, 0, 0);
	}

	// Items in the loaded sector, with how they lie: seen by the player, not seen yet, in a
	// container, buried, hidden; an armed bomb or mine is a trap.
	j += "],\"items\":";
	if (gfWorldLoaded && gWorldSector.IsValid()) itemList(j, gWorldSector, gWorldItems);
	else j += "null";
	j += '}';
	return j;
}

}

// For the guide's live game data (decisions/2026-12-19-live-game-data-in-the-guide.md): where
// every person is, the quests, the secret places, the enemies in every sector, the items lying in
// the loaded sector. Larger than the game state and only needed
// when the guide shows it, so built on demand. Puts the JSON into window.__ja2World and returns 1,
// or 0 when no game is running. Reads only.
// For the guide: while on, the game state has itemMarks, where the items the player has not seen
// and the traps lie on the tactical screen.
extern "C" EMSCRIPTEN_KEEPALIVE void ja2_mark_items(int const on)
{
	gMarkItems = on != 0;
}

extern "C" EMSCRIPTEN_KEEPALIVE int ja2_world_report()
{
	if (!onGameScreens()) return 0;
	std::string const w = buildWorld();
	EM_ASM({ window.__ja2World = UTF8ToString($0); }, w.c_str());
	return 1;
}

// For the guide: the items of one sector (sector number 0-255 as in SGPSector, level 0-3), as they
// lie, into window.__ja2Items. Returns 1, or 0 when the player has never been there: the game reads a
// sector's items from its map only when it is first loaded, and decides then which of them exist.
// The loaded sector comes from memory, the others from their temp files. Reads only.
extern "C" EMSCRIPTEN_KEEPALIVE int ja2_sector_items(int const id, int const level)
{
	if (!onGameScreens() || id < 0 || id > 255 || level < 0 || level > 3) return 0;
	SGPSector sec((UINT32)id);
	sec.z = level;
	std::string j;
	if (gfWorldLoaded && sec == gWorldSector) itemList(j, sec, gWorldItems);
	else if (GetSectorFlagStatus(sec, SF_ITEM_TEMP_FILE_EXISTS)) itemList(j, sec, LoadWorldItemsFromTempItemFile(sec));
	else return 0;
	EM_ASM({ window.__ja2Items = UTF8ToString($0); }, j.c_str());
	return 1;
}

// What the interface is waiting for, into window.__ja2Diag: the locks and how long they are on, the
// tactical event, whose turn it is, interrupts, the attack counter, pauses and dialogue, the selected
// merc and whoever is moving or under AI control. The page's flight recorder asks for it when the clock
// cursor stays (decisions/2026-12-29-clock-cursor-freeze.md). Reads only.
extern "C" EMSCRIPTEN_KEEPALIVE int ja2_diag()
{
	std::string const d = buildDiag();
	EM_ASM({ window.__ja2Diag = UTF8ToString($0); }, d.c_str());
	return 1;
}

// For buttons on the page: a quick save or load, as with Alt+S and Alt+L. Returns 1 when it is
// possible now; it then runs at the end of this frame, between game cycles (ReportWebGameState).
// The quick load does nothing without a quick save (DoQuickLoad). It also works on the main menu, for the
// page's restart (index.html): there it goes through the load screen, which stays open without a quick save.
extern "C" EMSCRIPTEN_KEEPALIVE int ja2_quick_save()
{
	if (!canQuickSave()) return 0;
	gPending = Pending::Save;
	return 1;
}
extern "C" EMSCRIPTEN_KEEPALIVE int ja2_quick_load()
{
	if (!canQuickLoad()) return 0;
	gPending = Pending::Load;
	return 1;
}

// For the double tap (controls.js): called just before its mouse double click, so the mercs run
// (Touch_UI.cc RunNextMove). Returns how many were set to run; 0 off the tactical screen.
extern "C" EMSCRIPTEN_KEEPALIVE int ja2_run_next()
{
	if (guiCurrentScreen != GAME_SCREEN) return 0;
	return RunNextMove();
}

// For the long press on the battlefield (controls.js): the page replays the finger's down, calls this,
// and replays the up; that up then does what a long press means on the spot (Touch_UI.cc). Returns 1
// on the tactical screen, where it is armed.
extern "C" EMSCRIPTEN_KEEPALIVE int ja2_long_press()
{
	if (guiCurrentScreen != GAME_SCREEN) return 0;
	ArmTouchLongPress();
	return 1;
}

// The page's option: Stracciatella's own touch controls, or the page's gestures (Touch_UI.cc).
extern "C" EMSCRIPTEN_KEEPALIVE void ja2_original_touch(int const on)
{
	SetOriginalTouchControls(on != 0);
}

void ReportWebGameState()
{
	if (gPending != Pending::None) runPending();
	static std::string last;
	std::string state = buildState();
	if (state == last) return;
	last = std::move(state);
	EM_ASM({ if (window.__ja2State) window.__ja2State(UTF8ToString($0)); }, last.c_str());
}
#endif
