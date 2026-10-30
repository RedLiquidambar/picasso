# 03: The document owns the sizes

**Status:** done (2026-10-30)

**Blocked by:** 02

**What to build:** a planning that carries its own shape, so that the board a
leader designed is the board a co-leader opens and the board that prints. By
the end of this ticket the sample camp loads with two visibly different column
widths and a row height of its own — with no way yet to change them, which is
ticket 04.

**Three optional sizes** (notes 222, 235, 242). A Track carries a width in
**character widths** — Excel's own unit, and the one that makes « this width
fits *Patrouille des Castors du Vieux-Pont* » a statement that stays true when
the font changes. The time axis carries one too, in the view rather than on a
Track, since it is not a Track. The row height joins it there, stored
font-relative so that ticket 02's zoom carries it.

All three are optional, resolved on read through the view's existing default
mechanism, and **never stamped into a new planning** — so a file that sets
none of them must look exactly as it does today. That is the acceptance
criterion that matters most here.

A Track's width is the same on every Day, which falls out of the model for
free: Tracks live at planning level. **A new Track gets the default, never its
neighbour's width** (notes 234) — inheriting is the kind of convenience that is
indistinguishable from a bug the first time it surprises someone.

The column template is built from the widths, and the axis from its own. Note
what this does **not** require: ticket 01 measures the edges off the rendered
board, so nothing here recomputes a pixel from a character width and a zoom.

A hand-edited file holding an absurd or non-numeric size must be **reported**
rather than drawn — the board's rule everywhere is that it keeps drawing
everything else and says what it cannot.

- [x] The three sizes in the document's types, each optional, with their units
      written where the next reader will see them
- [x] Defaults resolved on read; a planning setting none of them renders
      byte-identically to today
- [x] A new Track gets the default width
- [x] Setters for each, pure, one undo entry each
- [x] Validation reports a non-numeric, zero, negative or absurd size at its
      own path, and accepts an absent one
- [x] The column template and the axis are built from the document's values
- [x] The documented format example and the round-trip test that keeps it
      honest both updated
- [x] A column carries its width in the board's layout, additively — the
      strict `show ≡ print` comparison still identical, and no box's offset,
      column, span or lane moved
- [x] The sample camp in `dev/` has two Tracks of deliberately different
      widths and a non-default row height, every name invented
- [x] **Browser pass:** unequal columns draw correctly, header band and body
      stay aligned, the axis is its own width, a long Track label ellipsizes
      in a narrow column; both themes
- [x] Four typecheck projects, tests, and build all green

**Verified:** tests, typecheck and build by the agent; the browser pass by Julien (2026-10-27 to 2026-10-30), who reported it passing.
