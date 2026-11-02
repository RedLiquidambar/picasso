# 03: Fill in a cell

**Status:** ready-for-agent

**Blocked by:** 02

**What to build:** the feature this slice exists for. A leader clicks the cell
under Monday in the « Chef de jour » row, types three letters, and Soline is
the Day leader — the *person*, by id, so renaming her later shows through
everywhere (notes 247).

Click a cell and it becomes a field. For a `responsible` or `team` field the
search list drops below it and behaves as the activity card's rows do: it
opens on typing, Tab and Enter take the first real match, and a name matching
nothing is minted. **This is reuse, not a second search** —
`suggestReferences` already takes exactly `'responsible'` and `'team'`.

**The list must be positioned on the page**, not inside the band: the band is
sticky with `overflow: hidden` and would clip it. The context menu already
solves that problem, and the card's list already flips when there is no room
below.

**Tab walks along the ROW** (notes 265) — to the same field on the next and
previous Day — which turns « fill in twelve Days of chef de jour » into one
pass and is the whole ergonomic argument for editing in the cell rather than
in a dialog. Enter commits and closes. Escape is two-stage as everywhere: it
closes an open list, then abandons.

**One undo entry per cell committed**, not one per Tab-run, following the
card's own precedent that a chained card commits and opens the next, so a
chain is not a session.

Three kinds of cell are editable and one is not. Day field and Track field
**value** cells are; a **Track's name** cell is too (notes 270), by the same
inline field, with the Tracks dialog of ticket 05 as the other route. A
**date** cell is not (notes 255): a Day's heading is derived from `startDate`
and the Day's position, so there is nothing per-Day to type into, and a
left-click that silently rewrote the camp's start date from the middle of the
band would be alarming.

The sample camp in `dev/` gains a `responsible` Day field and a `text` Track
field, every name invented — without them there is nothing to click.

- [ ] A click on a value cell opens an inline field; a click on a Track's name
      cell does too; a click on a date cell does nothing
- [ ] A `text` field takes free text; a `responsible` and a `team` field take
      an id through the search list
- [ ] The list opens on typing, Tab and Enter take the first real match, and a
      name matching nothing is minted on Enter
- [ ] A minted Responsible or Team reaches the document only when the cell
      commits
- [ ] Tab and Shift+Tab move to the same field on the next and previous Day,
      and stop at the board's ends
- [ ] Tab out of the last editable cell of a row leaves the band rather than
      wrapping somewhere surprising
- [ ] Enter commits and closes; Escape closes an open list, then abandons
- [ ] One undo entry per cell committed; a cell left unchanged costs none
- [ ] Clearing a cell removes the value rather than storing an empty string,
      so the document matches what the model's setters do with null
- [ ] A Track field's value is per Day AND per Track: the cell under Tuesday's
      Loutres writes only there
- [ ] **Browser pass:** the list escapes the band's clipping and flips when
      there is no room below; Tab across a twelve-Day row; a cell on the
      board's far right; both themes
- [ ] Four typecheck projects, tests, and build all green
