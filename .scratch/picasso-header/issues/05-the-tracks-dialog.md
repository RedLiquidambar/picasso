# 05: The Tracks dialog

**Status:** built, browser pass for Julien

**Blocked by:** 04

**What to build:** managing the camp's columns. « Modifier les colonnes… » on
the band's menu opens a **modal** dialog: the list of Tracks, buttons to add,
remove, move up and move down, rename by double-click, reorder by dragging,
and a ✕ to close (notes 261).

It is camp-level on purpose. The dialog says **what Tracks exist**; the Day
heading's submenu of ticket 06 says **which ones this Day shows**. Those are
different questions and the model models them differently — hiding is a
property of a *(Day, Track)* pair.

**It writes immediately and the board repaints only on close** (notes 264).
Deferring the repaint is right because removing a Track rebuilds the column
template and reflows every box on a twelve-day board, and doing that three
times while someone works in a list is wasteful and violent. **That deferral
is what forces the dialog to be modal** — nothing behind it may be interactive
while the data is ahead of the paint. The dirty flag and autosave stay live
from the first change, because the file genuinely has unsaved work.

**The whole visit is ONE undo entry, and this needs no new mechanism** (notes
269): « write immediately, commit one entry at closure » is exactly slice 1's
menu session, already built and tested. It keeps the store's invariant intact —
never mutating a document in place, replacing the current snapshot while
holding the pre-session one aside.

**The destructive warning lands at closure, not at the Remove button** (notes
264). Warning at Remove would ask a leader to confirm a destruction the ✕ can
still undo, which teaches them the warnings do not mean much. At closure the
warning is true, names the total across every Track removed, and the dialog is
still open behind it. A visit that only renamed and reordered warns not at all.

**The band's menu becomes the full structural menu.** Slice 2 already built a
Track menu reached from anywhere in the header by x, carrying the column's
width; this ticket extends that one menu with « Modifier les colonnes… » and
the **date format** (notes 255, 266) — the format over the closed set of four
the view already defines. It stays the same everywhere on the band's surface,
which is what makes a right-click worth trying anywhere.

- [ ] The dialog lists the Tracks in the camp's order and reflects renames,
      additions, removals and reorderings as they happen
- [x] Add inserts at the selected position rather than only appending
- [ ] Double-click renames in place; dragging reorders; up and down do the
      same by keyboard and are disabled at the ends
- [x] The last Track cannot be removed, and the button says so rather than
      throwing
- [ ] The board does not repaint while the dialog is open, and repaints once
      when it closes
- [x] The whole visit is one undo entry; undo restores the Tracks, their order,
      their names and every activity a removal destroyed
- [x] A visit that changed nothing costs no undo entry
- [ ] Closing warns once, with the total count of activities about to be lost,
      and only when a Track was removed
- [x] The dirty flag turns on at the first change, not at closure
- [x] The band's menu carries the date format and « Modifier les colonnes… »
      everywhere on its surface, alongside slice 2's column width
- [ ] A planning with one Track can still rename it here, having no Track row
      to click
- [ ] **Browser pass:** the modal over a scrolled board; a drag-reorder of
      five Tracks; removing a Track with activities and cancelling with undo;
      the single repaint on close; both themes
- [x] Four typecheck projects, tests, and build all green

## Comments

Pure parts: the store's `addTrack` / `renameTrack` / `removeTrack` /
`moveTrack` / `setDateFormat`, and the band's menu (`menuFor`, target `track`)
now carrying the date format and « Modifier les colonnes… » beside the width;
tests in `tests/tracks-dialog.test.ts`. One store change worth knowing: `commit`
itself now counts a menu session's steps (it was `toggleReference` alone), so
`beginMenu` / `endMenu` folds ANY run of edits into one entry — which is the
dialog's visit, and also two numbers typed into one menu.

The dialog (`openTracksDialog` in `main.ts`) has no seam and was **not driven
in a browser by the agent**; its boxes — the list reflecting changes, Add after
the selected one, double-click rename, drag and the buttons, the single repaint
on close (`tracksOpen` holds `render`), the closing warning, the one-Track
rename — are Julien's pass and stay open. Add inserts an unnamed Track after the
selected one and opens its name for typing; Escape is the ✕ (it closes the
visit, never loses it).

### Amended after Julien's first browser pass (2026-11-04)

The dialog now ends in **OK / Cancel**. OK keeps the visit as one undo entry;
Cancel (and Escape) takes all of it back (`store.cancelMenu`: no entry, nothing
to redo). The removal question moved from closure to the **Remove button**, and
only when the Track holds activities — refusing leaves the Track in the list,
which the closure warning did not. The ✕ and the closing warning are gone, so
the « warns once at closure » box no longer describes the design (notes 264
superseded on that point; to record in ticket 08). Button row replaced by small
coloured icons (+ − ▲ ▼) above the list; dialog about 20% narrower, tighter
title; the menu entry and title say « Pistes ».

With a single Track the corner's menu drops « add a Track field » and an
activity's menu drops « Extend to whole day » (« Contract in track » stays, to
repair a whole-day activity). **Not changed:** a single *named* Track still
shows its Track row — that is the board's rule since the render slice (the row
is omitted only for one *unnamed* Track); emptying the name in the dialog hides
it.
