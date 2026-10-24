# 05: Chain from one activity to the next

**Status:** ready-for-agent

**Blocked by:** 02, 04

**What to build:** `Ctrl+Enter` validates the card and opens the next
activity's; `Ctrl+Shift+Enter` and plain `Shift+Enter` the previous one. A
leader who has just laid out a Track names the whole of it at two keys per
activity without touching the mouse.

**The chain continues past the end of a column**, into the next one, in the
board's own reading order — Day by Day, Track by Track, then time — and stops
only at the very last activity on the board, committing the card when it does.
The prototype stopped at the end of a Track and Julien hit that wall
immediately: a chain that dead-ends loses most of what it is for (notes 196).

**The arrows keep their current behaviour** and still stop at the end of a
column. This is the one place where the two deliberately disagree: `↓` is a
*spatial* move, and stopping where the column stops is what a spatial move
does, while `Ctrl+Enter` is a *sequence* move whose whole point is not to
dead-end. If that reads wrong in the hand, the cheaper change is to make the
chain column-bound — not to make the arrows wander.

`Shift+Enter` is bound alongside `Ctrl+Shift+Enter` because Julien reached for
it and nothing else wants it: the name is a single-line field with no newline
to insert (notes 197).

Blocked by 04 as well as 02: mechanically the chain needs only "commit, then
open the next", but it cannot be *judged* until the reference rows exist —
chaining down a Track to set Categories is the point of it.

- [ ] `Ctrl+Enter` commits and opens the next activity; `Ctrl+Shift+Enter` and
      `Shift+Enter` the previous
- [ ] The chain crosses the end of a column into the next one, in reading
      order, including into the next Day
- [ ] At the last activity it commits and stops, leaving no session open
- [ ] Each hop is its own undo entry, as each card session is (notes 152)
- [ ] With the suggestion list open, `Ctrl+Enter` accepts the highlighted row
      first, then chains — it is a power key and stays one-shot
- [ ] The arrows' walk is unchanged; its tests still pass untouched

**Browser pass: worth doing, after 04.** The only question a test cannot answer
is whether the rhythm is actually fast. Lay out six activities down a Track
with `N`, then name and categorise all six without the mouse.
