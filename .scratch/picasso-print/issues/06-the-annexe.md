# 06: The annexe sheet

**What to build:** one extra sheet at the end, laid out by hand, for everything
that belongs with a picasso but not on it.

A leader adds **one annexe sheet** from the side panel and drags whatever blocs
they like onto it — the staff list, the legend, and **the planning's note**,
which is printable here and nowhere better. Placement is **free**: absolute
**millimetres** from the margin, snapped to a **5 mm grid**, so a laid-out page
looks laid out rather than nudged, and every stored coordinate is an integer. A
bloc wider or taller than the room it has is **clipped** at the sheet's edge —
« if the block leaves the sheet, it is the problem of the user ».

A bloc on the annexe is **not** on the grid sheets: the two are exclusive, or the
same legend prints twice in one document, which reads as a bug on paper. The
annexe comes **after** every grid sheet, numbered in the same « feuille x / y »
sequence.

**The one accepted risk of this slice lives here.** A bloc whose **top-left
leaves the sheet is removed** — on a drag, and **also when the paper shrinks**
(A3 → A4, landscape → portrait), because millimetres do not rescale. This was
raised as silent data loss triggered by a dropdown and reaffirmed deliberately.
The mitigation is therefore **load-bearing and belongs in a test, not a
comment**: a paper change **and every removal it causes** are a **single undo
entry**, so one `Ctrl+Z` brings the paper and the whole arrangement back.

**Blocked by:** 05

**Status:** done

- [x] one annexe sheet can be added, and only one
- [x] a bloc is dragged onto it freely, its position stored in millimetres from the margin
- [x] positions snap to a 5 mm grid, and every stored coordinate is an integer
- [x] a bloc larger than its room is clipped at the sheet's edge, not shrunk
- [x] the note is printable on the annexe
- [x] a bloc on the annexe does not also appear on the grid sheets
- [x] the annexe prints after every grid sheet, in the same sheet numbering
- [x] a bloc whose top-left leaves the sheet is removed, on a drag **and** on a paper change
- [x] **a paper change and the removals it causes are one undo entry**, pinned by a test
- [x] browser pass: an annexe laid out and **printed**; a paper size changed under it and undone with one press; both themes
- [x] four typecheck projects, `npm test`, `npm run build` green
