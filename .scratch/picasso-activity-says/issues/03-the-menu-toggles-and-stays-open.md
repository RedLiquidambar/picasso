# 03: The menu toggles, and stays open

**Status:** done (2026-10-26)

**Blocked by:** 02

**What to build:** giving three leaders to five Activities in one visit to the
context menu. Right-click, open Responsible, tick Soline, tick Bastien, tick
Maël, press Escape — and one `Ctrl+Z` undoes the lot.

Serialised behind ticket 02 rather than parallel to it: both land in the
store, a few lines apart, and the merge is not worth the concurrency.

**Toggling** (notes 205b, 217). The Responsible and Team submenus tick and
untick instead of replacing — a replace would make the menu lie now that an
Activity holds a list, silently dropping Marion when Théo is clicked. Each
entry's mark is three-state: every selected Activity has it, some do, none do.
« No responsible » clears the whole list. A single-valued submenu still closes
on a pick and so does every action on the root menu: choosing a Category is
finished after one click, and leaving the menu open would read as « I didn't
take that ». The mark's shape carries the difference — one-of-n for a
Category, independent for a Responsible or a Team.

**Staying open** (notes 218, 54). The component today closes and *then*
reports the pick. It needs a way to be handed fresh items while open, so the
shell can recompute the menu from the changed document and the marks can
follow the ticks; across that update the component must keep which submenu is
open and which row is active. The flag that says « this entry leaves the menu
open » is set by the menu's **data**, never derived inside the component,
which stays ignorant of the document and the grid.

**One undo entry** (notes 218). The store grows a menu session beside the
editor session, opened with the menu and closed with it, so a run of ticks is
one undoable act — the rule the card already established for a panel opened,
worked in and closed. One entry per tick would make this the only place in the
app where one visible operation costs four undos.

The keyboard follows the pointer: Enter on a toggle entry ticks it and leaves
the menu open, which means the « any key closes the menu » rule has to let it
through.

- [x] The menu's data gives Responsible and Team entries a three-state mark
      and the stay-open flag; Category's entries get neither
- [x] A toggle adds to Activities that lack the entry and removes from
      Activities that have it, over any selection
- [x] « No responsible » and « No team » clear the list on every selected
      Activity
- [x] The document validates after every toggle
- [x] A run of ticks in one open menu is one undo entry; closing and
      reopening the menu starts a new one; a menu opened and closed with no
      tick costs no entry
- [x] The component takes fresh items while open and keeps the open submenu
      and the active row
- [x] Picking a Category, or any root action, still closes the menu
- [x] Enter on a toggle entry ticks and keeps the menu open; Escape, a click
      away, a scroll and a resize all still close it
- [x] **Browser pass:** the marks update as entries are ticked; the submenu
      does not flicker or reposition on update; the three-state mark is
      legible in both themes; the board repaints under the open menu without
      taking it away
- [x] Four typecheck projects, tests, and build all green
