# 03: The prefix, the numbering — and a rule reversed

**What to build:** the two things about a Category that the painter has always
read and nothing could ever set.

**The numbering sub-form**, in the Category editor: the strategy (per Day in
digits or letters, across the camp in letters or digits), the scope (the count
restarts on each Track, or runs across the Day's Tracks together), and
**« compter à partir du »** — the anchor Day, defaulted to the planning's first.
The anchor is the one that looks skippable and is not: a camp with a pre-camp or
a travel day has every number on the grid off by one without it. The whole
sub-form **appears only when a strategy is chosen** (notes 346).

**And the prefix becomes independent of the numbering**, which **reverses**
`blocks.ts`'s rule (`prefix: c.numbering ? c.prefix ?? null : null`). All four
combinations show what they can (notes 347):

| | prefix « AC » | no prefix |
|---|---|---|
| **numbering on** | box « AC 6.2 » · legend « AC » | box « 6.2 » · legend no chip text |
| **numbering off** | box « AC » · legend « AC » | box nothing · legend nothing |

The cell that earns the change is *prefix, numbering off*: every box of the
Category then carries one short tag, which is a real way a camp marks a kind of
activity — and it makes the legend's chip readable in the unnumbered case for
the first time.

**Two existing tests pin the old behaviour and must be deliberately changed**
(`board-blocks` and the board's activity composition). Changing a test to make a
change pass is normally the smell; here it is the point, so the new assertions
should name the reversal in their own titles.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] the numbering sub-form sets strategy, scope and anchor Day, and is absent until a strategy is chosen
- [ ] the anchor defaults to the planning's first Day, and a pre-camp Day numbers below 1 as `anchorDayId` already allows
- [ ] all four cells of the table render correctly on a box **and** in the legend
- [ ] the two tests pinning the old suppression are changed, and their titles name the reversal
- [ ] a Category with a prefix and no numbering shows that prefix on every one of its boxes
- [ ] browser pass: each of the four combinations on a real board, both themes
- [ ] four typecheck projects, `npm test`, `npm run build` green
