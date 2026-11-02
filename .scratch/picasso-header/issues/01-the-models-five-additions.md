# 01: The model's five additions

**Status:** ready-for-agent

**Blocked by:** None (can start immediately)

**What to build:** nothing a leader can see. The header's model has been
complete since September — every field function with its cascades, every Track
and Day mutation, `removeTrack` already refusing the last Track — so this
slice's model work is five small additions and no reshaping (notes 268).

- **A field's type can change, dropping its values** (notes 252). A `text`
  field holding « Marion » retyped to `responsible` has strings where ids
  belong, which the validator rightly refuses, so the values go and the caller
  is told how many. Trying to *match* the old strings against Responsibles was
  considered and rejected as the dangerous option: a silent partial match
  leaves a field linked on some Days and empty on others with nothing on
  screen to say which. **Scope never changes** — a Day field never becomes a
  Track field — so there is no mutation for that, by decision.
- **A field moves within its own list** (notes 263). Up and down, and never
  across scopes: the band draws every Day row and then every Track row, so a
  Day field cannot interleave with a Track field. Moving past either end does
  nothing rather than throwing.
- **`addTrack` takes a position** (notes 261), so the dialog's add button can
  insert rather than only append, and the list's order is the camp's order.
- **Tracks reorder.** Nothing does this today. Reordering changes the columns'
  order and nothing else — activities hold a `trackId`, not an index — so it
  is a splice with no referential work.
- **A Day is added at the beginning, in ONE mutation that also moves
  `startDate`** (notes 250). `insertDay(doc, 0)` deliberately leaves the start
  date alone, and its docstring says the Days after it shift one day later « by
  construction, since a date is a position » — so inserting at the front today
  re-dates the whole camp and Monday's activities become Tuesday's. One
  mutation, so it is one undo entry; two calls from the shell would let undo
  leave the camp re-dated.

Numbering needs no work: `Numbering.anchorDayId` already exists « so pre-camp
Days don't shift every number », so a Category anchored on the old first Day
keeps counting from it and the new Day numbers as -1. A test should pin that
rather than assume it.

- [ ] A field's type changes and its values are dropped; the count of dropped
      values is available to a caller before and after
- [ ] Retyping to the same type is a no-op that drops nothing
- [ ] A field moves up and down within its list; at either end nothing
      happens; a Day field never reaches the Track fields' list
- [ ] `addTrack` inserts at a position, and at the ends; an out-of-range
      position throws as the model's other position arguments do
- [ ] Tracks reorder, and every activity stays on the Track it was on
- [ ] A Day added at the beginning moves `startDate` back one day, so every
      existing Day keeps its date, in one call
- [ ] A Category anchored on the old first Day still counts from it, and the
      new Day numbers as -1
- [ ] An undated planning gains a Day at the beginning without inventing a
      start date
- [ ] Every existing cascade still cascades: a removed Day, Track,
      Responsible or Team leaves no value behind in any field
- [ ] Four typecheck projects, tests, and build all green
