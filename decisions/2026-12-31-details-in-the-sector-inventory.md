# A finger resting on an item of the sector inventory shows its details

- **Status:** implemented (patch 0047, build `3b920a150169`); checked in the headless Chrome, iPad and iPhone test pending
- **Date:** 2026-12-31
- **Extends:** [Left and right click, an Esc button, and the original controls as an option](2026-12-29-right-click-and-original-controls.md)

## Context

In a merc's inventory a finger that rests on an item shows its details. In the sector inventory on the strategic map the same press closed the whole view (user, 2026-12-31).

Off the battlefield the engine takes a finger resting for 750 ms for a right click. In a merc's inventory the right click shows the details. In the sector inventory the original game made it "close", also on an item.

## Decision

- **A finger resting on an item** in the sector inventory shows its details at the left, over the list of the mercs, or over the merc's inventory when that is open. The sector inventory stays open. The same press on another item changes to that one.
- **The details close** with a tap on them, their check mark or Esc. They also close when an item is picked up and when the sector inventory closes.
- **Only to look at:** ammunition, attachments and money cannot be taken out there. A finger resting on an attachment shows that one's details. To take a gun apart, give it to a merc first, as before.
- **Every item can be looked at**, also where no merc is, or when nobody can reach it.
- **A right click still closes the sector inventory**, with the mouse as with the two-finger tap, and so does a finger resting on an empty slot. That is the original's way, and nobody asked to change it.

It works the same with "Touch: Original": there, too, the engine sees the resting finger.

## How

- `MapInvenPoolSlotsSecondary` (`Map_Screen_Interface_Map_Inventory.cc`) tells the finger from the right button by the callback's reason, and calls `MAPLookAtItem` (`MapScreen.cc`).
- **The box shows a copy** (`InitItemDescriptionBoxToLookAt`, `Interface_Items.cc`). It normally keeps a pointer to the item and changes it there. The sector's list can grow, be saved and be cleared while the box is open, and the pointer would then lead nowhere.
- **Without a merc's inventory:** until now the box was only there on top of one. The buttons that sort the list of the mercs are now hidden under it, and it stays when the selected one has no inventory (a vehicle, nobody).
- **It does not open** while a stack or the key ring is open in the merc's inventory, or while a merc's money is being split.

## Alternatives

- **The right click shows the details, too:** the same as in a merc's inventory, but players with a mouse close the view that way.
- **Take ammunition and attachments out in the box:** the box would have to work on the list itself, and ask first whether the selected merc is in the sector, can reach the item and is not in a battle, as picking up does.

## Checked

In the headless Chrome, on the iPad's and the iPhone's size: magazines, a T-shirt, a gun with a silencer and a laser scope, $5000, a stack, a sector without the selected merc, a vehicle selected instead of a merc, over the merc's inventory, picking up and putting back, Esc, and the check marks of both. Taps on the gun's ammunition, its silencer and the money's amounts change nothing. No savegame has such a gun or money lying around, so the script put them into the engine's memory.

`suite-engine.js` has a test for it: "the sector inventory on the map".
