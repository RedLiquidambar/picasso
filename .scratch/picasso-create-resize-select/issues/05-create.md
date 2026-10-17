# 05: Create an activity

**Status:** ready-for-agent

**Blocked by:** 01

**What to build:** a leader drags on empty grid and pulls an activity out of
it. Upward works as well as downward (notes 29). The activity lands on the
Track that was **pressed**, not the one released on: a hand pulling down
three hundred pixels drifts sideways whether it means to or not, and
reading the release would put the activity on the patrol next door (notes
100). From the keyboard, `N` puts a one-hour activity after the selected one
on the same Track, which is how a Track gets filled from morning to evening
without the mouse (notes 49).

One exception to the fixed column, and it is the only place the horizontal
axis is read: a drag spanning the **centres** of the Day's first and last
visible columns creates a **common activity** instead. "Centres" is the rule
the board already uses to decide what a band covers; edge to edge would ask
the hand to reach a boundary it cannot see. **A Day showing one Track never
creates a band by drag** — there the whole Day's width *is* that one column,
so every create would be common, and worse, a band and a Track activity look
identical on such a Day, so the gesture's effect could not be seen. It lands
on the Track, and `E`+→ or the side handle promotes it visibly (notes 59,
103).

A created activity arrives **bare**: no name, no Category, no Responsible, no
Team, in the board's neutral grey (notes 58, 105). Inheriting the followed
activity's Category is tempting and is the one that would bite — `N` after a
meal would produce a meal-coloured box, and until the inline editor exists a
box's colour is the only thing it says, so it must not say something false.

The empty name is stored as an **empty label**, and the painter draws
nothing for it. A translated placeholder would put "Activité" in a French
reader's file and "New activity" in an English one, and the interface's
language never enters the document format (`PLATFORM.md` §3, notes 89). The
validator already accepts an empty label; `format.md` gains a line saying
what it means.

It lands **selected**, with the cursor on its column — which is what lets
`N` twice in a row chain down a Track, what gives the later inline editor a
target, and what makes `Delete` the immediate undo of a mistaken create
(notes 90).

The span arithmetic goes beside the existing landing work as a two-point
landing: two free minute values become an ordered start and end, snapped to
the planning's step, with one slot as the minimum applied after the fact and
the grid's end shortening rather than refusing (notes 19, 23, 91). `N` uses
the same landing with its two points an hour apart.

- [ ] A drag on empty grid creates an activity, in both drag directions
- [ ] The column is the press's, not the release's
- [ ] A drag spanning the centres of the Day's first and last visible
      columns creates a common activity; the same drag on a one-Track Day
      creates an ordinary one
- [ ] The span is snapped to the planning's step; a tiny drag gives one
      slot; a create at the grid's end is shortened to fit and refused only
      below one slot
- [ ] A create overlapping an existing activity succeeds
- [ ] A press on empty grid below the 8-pixel threshold still deselects and
      creates nothing (notes 29)
- [ ] `N` places a one-hour activity after the selected one on its Track;
      after the last-ending member of a multi-selection, on that member's
      Track; and does nothing with nothing selected (notes 49, 104)
- [ ] `N` twice in a row chains, because the cursor follows the new activity
- [ ] A created activity has an empty label, no Category, no Responsible and
      no Team, from every path, and the painter draws no label text for it
- [ ] It lands selected with the cursor on its column
- [ ] One undo entry per create, and undo removes it and restores the
      selection
- [ ] The board autoscrolls at its edges during a create-drag (notes 25)
- [ ] `format.md` records that an activity's label may be empty
- [ ] `npm run typecheck`, `npm test` and `npm run build` pass
- [ ] Pulling activities out of empty grid in both directions, across a
      whole Day, on a one-Track Day, and filling a Track with repeated `N`,
      were tried in a browser
