#ifdef __EMSCRIPTEN__
// Where the engine's menus and boxes are on the battlefield, for the page. The page can show the battlefield at
// the engine's full resolution and everything one taps or reads on it bigger (play/page/menus.js): it copies these
// places out of the frame, enlarges them and hands the touches back. The bottom panel needs no entry, its place is
// known.
//
//   menus     on the tactical screen, also under a message box, and in the shop: a list from the lowest to the
//             topmost, each with its kind (k) and its boxes (r), [x, y, w, h] in framebuffer px:
//             touch (Do, Aim, Mode), action (the movement menu and the door's), pickup, exit (leave the sector),
//             talk (the panel of a conversation, and what is said beside it), assign (the assignment menu with the
//             ones that open from it), quote (portrait and subtitle of who speaks), civ (what a civilian says),
//             shop (the trader's goods and the deal), item (an item's description in the shop), help, box (a
//             message box); touch also says which spot it stands beside (at), [x, y]
#include "WebMenus.h"

#include "Assignments.h"
#include "Civ_Quotes.h"
#include "Dialogue_Control.h"
#include "HelpScreen.h"
#include "Interface.h"
#include "Interface_Dialogue.h"
#include "Interface_Items.h"
#include "MapScreen.h"
#include "Map_Screen_Interface.h"
#include "MessageBoxScreen.h"
#include "MouseSystem.h"
#include "PopUpBox.h"
#include "ScreenIDs.h"
#include "Strategic_Exit_GUI.h"
#include "Touch_UI.h"
#include "UILayout.h"

#include <initializer_list>
#include <vector>

extern ScreenID guiCurrentScreen;

namespace {

// The trader's part of the shop (ShopKeeper_Interface.cc: SKI_TACTICAL_BACKGROUND_START_X, ..._HEIGHT).
constexpr SGPBox SHOP{ 0, 0, 536, 340 };

SGPBox boxOf(MOUSE_REGION const& r)
{
	return SGPBox{ (UINT16)r.X(), (UINT16)r.Y(), (UINT16)r.W(), (UINT16)r.H() };
}

void menu(std::string& j, char const* const kind, std::vector<SGPBox> const& boxes, SGPPoint const* const at = nullptr)
{
	if (boxes.empty()) return;
	if (j.back() != '[') j += ',';
	j += "{\"k\":\"";
	j += kind;
	j += "\",\"r\":[";
	for (size_t i = 0; i < boxes.size(); ++i)
	{
		SGPBox const& b = boxes[i];
		if (i) j += ',';
		j += '[' + std::to_string(b.x) + ',' + std::to_string(b.y) + ',' + std::to_string(b.w) + ',' + std::to_string(b.h) + ']';
	}
	j += ']';
	if (at) j += ",\"at\":[" + std::to_string(at->iX) + ',' + std::to_string(at->iY) + ']';
	j += '}';
}

}

void AppendWebMenus(std::string& j)
{
	j += ",\"menus\":[";
	// A message box is a screen of its own over the one it came from. Over the map and the laptop the page shows
	// the whole screen bigger anyway.
	bool const box  = guiCurrentScreen == MSG_BOX_SCREEN && !fInMapMode;
	bool const shop = guiCurrentScreen == SHOPKEEPER_SCREEN;
	if (guiCurrentScreen == GAME_SCREEN || shop || box)
	{
		SGPBox b;
		if (shop) menu(j, "shop", { SHOP });
		if (shop && gfInItemDescBox && gInvDesc.Y() < INV_INTERFACE_START_Y) menu(j, "item", { boxOf(gInvDesc) });

		SGPRect r;
		TacticalTouchUIMode mode;
		if (GetTacticalTouchUIRect(r, mode))
		{
			b.set(r.iLeft, r.iTop, r.iRight - r.iLeft, r.iBottom - r.iTop);
			SGPPoint spot;
			menu(j, "touch", { b }, GetTacticalTouchUISpot(spot) ? &spot : nullptr);
		}
		if (GetCivQuoteBox(b))       menu(j, "civ",    { b });
		if (GetActionMenuBox(b))     menu(j, "action", { b });
		if (GetItemPickupMenuBox(b)) menu(j, "pickup", { b });
		if (GetSectorExitMenuBox(b)) menu(j, "exit",   { b });
		if (gfInTalkPanel)
		{
			std::vector<SGPBox> talk{ boxOf(gTalkPanel.BackRegion) };
			if (gTalkPanel.fTextRegionOn) talk.push_back(boxOf(gTalkPanel.TextRegion));
			menu(j, "talk", talk);
		}
		if (fShowAssignmentMenu && !fInMapMode) menu(j, "assign", GetShownBoxAreas());

		SGPBox quote[2];
		int const n = GetQuoteBoxes(quote);
		menu(j, "quote", std::vector<SGPBox>(quote, quote + n));

		if (GetHelpScreenBox(b)) menu(j, "help", { b });
		if (box)
		{
			b.set(gMsgBox.uX, gMsgBox.uY, gMsgBox.usWidth, gMsgBox.usHeight);
			menu(j, "box", { b });
		}
	}
	j += ']';
}
#endif
