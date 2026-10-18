# 06: Selecting several by click and by key

**Status:** done

**Blocked by:** 01

**What to build:** a leader selects more than one activity. Ctrl-click (or
⌘-click) adds one at a time and takes one back out. Shift-click takes
everything between the anchor and the activity clicked — vertically, within
that one Track column, common activities excluded, because a range is meant
to be a coherent block (notes 12, 13). A shift-click in a *different* column
counts as a plain click and becomes the new anchor: silence would read as
broken, and inventing an anchor the leader never set is worse (notes 14).
From the keyboard, shift+↑/↓ extends the range, and `shift+↓↓↑` leaves two
selected rather than three — the third press moves the head back and the
second activity leaves the selection (notes 107).

A bare arrow collapses the selection back to one: the last activity
selected. Collapsing on a *navigation* key is different in kind from
collapsing on a gesture — moving the selection is what the key is for, so
nothing is discarded that the key did not mean to discard (notes 106).

The selection's shape was settled in the grilling session and is already in
place from ticket 01; this ticket is what finally uses it. `ids` stays the
truth, because a ctrl-clicked set is not a range. `headId` is the last
activity selected — what a bare arrow collapses to, what shift+arrow moves,
and what the cursor follows, except where a click in a band's column sets
the cursor explicitly, since a band covers every column and the head alone
cannot say which one was clicked in (notes 44b, 108).

Three details derived rather than decided (notes 109): a shift+arrow range
**replaces** `ids`, because keeping stray ctrl-clicked ids makes "what does
↑ unselect" unanswerable; **shift+←/→ behaves as a plain ←/→**, since a
range is vertical and within one column and a sideways shift-click is
already a plain click; and **shift+↓ steps past a band**, which is on the
walk but excluded from ranges.

Every selected activity shows the ring and the glow it already shows when
it is alone — nothing new to design (notes 15).

- [x] Ctrl-click and ⌘-click add an activity and remove it again
- [x] Shift-click selects the range between anchor and click, within one
      column, bands excluded
- [x] A shift-click in another column is a plain click and resets the anchor
- [x] shift+↑/↓ extends the range; `shift+↓↓↑` leaves two selected
- [x] shift+↓ steps past a band; shift+←/→ behaves as a plain arrow
- [x] A bare arrow collapses the selection to the last activity selected
- [x] The cursor follows the head, except that a click in a band's column
      sets it to the column clicked in
- [x] No selection change pushes an undo entry (notes 10)
- [x] Undo restores a multi-selection as it restores a single one, anchor
      and head included (notes 7)
- [x] Multi-selection is inert in show mode
- [x] `npm run typecheck`, `npm test` and `npm run build` pass
- [x] Building a selection by ctrl-click, by shift-click, and by
      shift+arrow, then collapsing it with a bare arrow, was tried in a
      browser

## Comments

**2026-10-17 — implemented, the browser pass outstanding.** Branch
`editor/multi-selection`. `npm run typecheck` (four projects), `npm test`
(332 pass, 300 before) and `npm run build` are green. The seam is the store,
as the spec says: `tests/multi-selection.test.ts` drives clicks carrying
modifiers and arrow presses and asserts on the selection that comes out.

The one shared walk: `walkColumn` in `board/navigate.ts`, the same path
`walkBoard` steps along for ↑/↓ read as a whole instead of one step at a
time. A second walk written beside it would be a second answer to "what is
below this activity", free to disagree with the arrows.

Eight things the ticket left open, decided here:

1. **A modified click that finds no activity keeps the selection.** Ctrl and
   Shift each say something about *one* activity and there is none, so a hand
   landing an inch beside a box is a miss, not a letting go of the set it was
   assembling. The cursor still moves — the reader did click somewhere — and
   a *plain* click on the grid still deselects, as it always has.
2. **Ctrl and Shift together are read as the Ctrl one.** A key that says two
   things at once says neither; the one about a single activity wins.
3. **Ctrl-click that takes the head out leaves the head naming nothing**
   (through ticket 01's `within`), and a bare arrow then walks from
   `ids[0]` — the ring is on it, so that is where ↓ starts.
4. **A bare arrow collapses the selection even when there is nowhere to go.**
   The key says "this one activity, one step along", and the half of that
   which can be honoured is. The alternative leaves three rings on a board
   where the reader just asked for one.
5. **A shift-click onto, or from, a band is a plain click** and resets the
   anchor. 13 keeps a band out of a range, and a range with a band for an end
   is no range; silence would read as broken (14).
6. **`ids` is in the board's own top-to-bottom order for a range** (so a
   range built upwards and the same range built downwards are one selection)
   and in click order for a ctrl-clicked set.
7. **Shift+↓ from a band steps off it and selects one activity**: the head
   lands on the Track's next activity and the anchor comes with it, a range
   of one being the only honest reading of a range whose other end is not on
   the board. Same rule where the anchor is on another column.
8. **`D`+Shift+arrow is left to the browser.** Shift is not a second
   spelling of `D`; the two together would be two instructions at once.

One line changed outside the ticket, in `moveSelection`: the anchor is now
read back through `within` as `commitGesture` already reads it. `D`+arrow
collapses the selection to the activity moved, and the old
`selection.anchorId ?? id` left the anchor on another member of the range —
unreachable before multi-selection, and from here it would have grown the
next shift-click's range from an activity carrying no ring.

**Still outstanding — the browser pass.** No browser in the session that
wrote this. What has to be tried by hand, on `npm run dev`: ctrl-click three
activities on two Tracks and check all three carry the ring and the glow;
ctrl-click one of them again and check only it loses the ring; shift-click
down a Track across the meal and check the meal is NOT in the ring while
everything else is; shift-click in another Track and check it is a plain
click; shift+↓↓↑ and count two rings; a bare arrow and count one; and that
Shift+arrow does not leave the browser selecting the board's text. One wart
to look at while there: a ctrl-click that *removes* an activity still begins
a drag of it if the hand then moves — press-through is ticket 08 (notes 94),
which does not cover that case.

**2026-10-18 — browser pass done by Julien**, by hand, everything on this ticket tried and working.
