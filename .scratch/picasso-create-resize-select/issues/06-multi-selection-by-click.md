# 06: Selecting several by click and by key

**Status:** ready-for-agent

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

- [ ] Ctrl-click and ⌘-click add an activity and remove it again
- [ ] Shift-click selects the range between anchor and click, within one
      column, bands excluded
- [ ] A shift-click in another column is a plain click and resets the anchor
- [ ] shift+↑/↓ extends the range; `shift+↓↓↑` leaves two selected
- [ ] shift+↓ steps past a band; shift+←/→ behaves as a plain arrow
- [ ] A bare arrow collapses the selection to the last activity selected
- [ ] The cursor follows the head, except that a click in a band's column
      sets it to the column clicked in
- [ ] No selection change pushes an undo entry (notes 10)
- [ ] Undo restores a multi-selection as it restores a single one, anchor
      and head included (notes 7)
- [ ] Multi-selection is inert in show mode
- [ ] `npm run typecheck`, `npm test` and `npm run build` pass
- [ ] Building a selection by ctrl-click, by shift-click, and by
      shift+arrow, then collapsing it with a bare arrow, was tried in a
      browser
