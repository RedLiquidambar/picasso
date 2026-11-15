# 02: The Catégories editor

**What to build:** the camp's colour code, editable — and the first Category
deletion the app has ever been able to do.

« Catégories… » opens the same kind of modal list. A row carries the Category's
name, its colour as a swatch **drawn with the ink `inkOn` computes for it** (so
a box is previewed as it will be), and its usage count. The colour is chosen
from a **palette of about twelve**, with one « autre… » swatch opening the
native picker for a camp with its own code (notes 348). A new Category takes the
**next unused palette colour** rather than demanding a choice (notes 351). No
colour is ever refused — that is what `inkOn` is for — and there is **no
greyscale constraint**: a picasso is printed in colour, and a greyscale check
belongs to the printer's own preview.

**Deleting a Category is new model work.** `removeCategory` does not exist; it
cascades like every other remove — each activity's `categoryId` cleared, so it
loses its colour *and* its number, and every `LibraryEntry` naming it deleted,
since its `categoryId` is required. The warning carries **both** counts (notes
332).

The list reorders and sorts as the Teams' does — the legend prints in document
order — but **there is no merge here** (notes 333): a Category is created
deliberately in this dialog, where a Responsible and a Team are minted by
typing. So this dialog enables the drag's *reorder* case and not its merge case.

The prefix field and the numbering sub-form belong to ticket 03.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] « Catégories… » is live in the ruban's Activité group
- [ ] a row shows name, colour swatch with the computed ink, and usage count
- [ ] the palette offers ~12 colours plus « autre… » opening the native picker
- [ ] a new Category arrives with the next unused palette colour
- [ ] `removeCategory` exists, cascades to activities **and** library entries, and the warning names both counts
- [ ] an exact duplicate name is refused with the shake and ring
- [ ] reorder by drag and by « Monter » / « Descendre »; the one-shot alphabetical sort reorders the document
- [ ] **dragging one row onto another does not merge** — the merge case is off for this list
- [ ] one undo entry per visit, Cancel undoes it, one repaint at closure
- [ ] browser pass: the palette, the custom picker, a delete with activities, both themes
- [ ] four typecheck projects, `npm test`, `npm run build` green
