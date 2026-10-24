# 10: `C`+arrow copies

**Status:** ready-for-agent

**Blocked by:** None (can start immediately)

**What to build:** the keyboard's copy. A leader holds `C` and presses an
arrow, and the selection is copied one step away; further arrows keep moving
**that copy**.

The non-obvious half is notes 48, settled long before this slice and deferred
by the last one as notes 81: **one copy per held `C`**. Holding `C` and
pressing `→` four times means "put a copy four steps to the right", not "sow
four copies" — which is not what the hand is asking for. Releasing `C` ends
the session, so pressing it again makes a new copy.

That is a *session*, and it is why this was deferred: the `held` key set in
the adapter is stateless and knows nothing of a run that has already produced
its copy. On a multi-selection it copies the whole block, exactly as Ctrl-drag
does. Each arrow press stays its own undo entry, consistent with `D`+arrow.

The concept "copy" is shared with Ctrl-drag; the keys differ because the input
channels do, and there is no keyboard copy modifier that is not Back or
Forward (notes 48b, 40).

- [ ] Holding `C` and pressing an arrow copies the selection one step
- [ ] Further arrows in the same held run move that copy and sow nothing
- [ ] Releasing `C` and pressing it again makes a new copy
- [ ] A multi-selection copies as a block, with its shape intact
- [ ] Each arrow press is its own undo entry
- [ ] The copies are selected afterwards, the originals unmoved
- [ ] Clamped at the grid's edges like every other move
- [ ] `C` alone, with no arrow, changes nothing

**Browser pass: light.** The store tests cover the session. What to try is a
held run of five arrows, and that releasing `C` mid-gesture leaves exactly one
copy where you expect it.
