# 04: Extend to the whole Day, and back

**Status:** done

**Blocked by:** 01, 03

**What to build:** a leader drags an activity's left or right edge outward
and it becomes a common activity across the whole Day; drags a common
activity's side edge inward and it goes back onto a single Track. There is
no state in between — an activity has a Track or it has none, so the flip is
binary (notes 28). `E`+→ promotes and `E`+← demotes (notes 47).

The gesture reads the pointer's **travel** since the grab, measured in
column widths, not what sits under the pointer — the same rule as every
other gesture, which is what lets the handle be grabbed anywhere (notes 69,
96). Below 0.3 of a column the outline shows the activity unchanged: the
gesture is honest about not having decided. At or past 0.3 outward the
outline snaps to the whole Day. At or past 0.3 inward, a common activity's
outline snaps to the single column **under the pointer, and follows it
live** — this is the one named exception where the absolute position
genuinely is the question, because the leader is choosing which patrol gets
the activity. Released outside the Day's columns, it lands on that Day's
nearest visible Track: the Day is fixed by the activity, only the Track is
being chosen.

`E`+← needs no memory of its own. It demotes onto the column cursor's
Track, and the cursor is already exactly "the Track the keyboard is in",
set by the click that selected the activity — so clicking a band under 2B
and pressing `E`+← puts it back on 2B. The "nothing remembered, so the
Day's first visible Track" case is the cursor's own fallback, and the
pointer demote sets the cursor as it goes, so the two paths share one
memory instead of keeping two that drift (notes 47, 44b, 97).

A promoted activity takes the width of the Day it is on, including a Day
that hides a Track, where it is narrower (notes 79).

This gesture has no discoverable affordance until the context menu exists —
accepted deliberately (notes 83). The `ew-resize` cursor on hover is the
only hint, and ticket 03 already built it.

- [x] Both side edges promote outward and demote inward, by the pointer
- [x] The flip is binary at 0.3 of a column of pointer travel; below that
      the outline shows the activity unchanged
- [x] A demote's outline follows the Track under the pointer live
- [x] A demote released outside the Day's columns lands on that Day's
      nearest visible Track
- [x] `E`+→ promotes; `E`+← demotes onto the cursor's Track, falling back
      to the Day's first visible Track
- [x] A promoted activity spans its Day, narrower on a Day that hides a
      Track
- [x] A pointer demote leaves the cursor on the Track it landed on
- [x] Hidden Tracks are never a demote target (notes 27)
- [x] One undo entry per flip; a flip that changes nothing is no entry
- [x] `npm run typecheck`, `npm test` and `npm run build` pass
- [x] Promoting and demoting by both edges and both keys, on a Day that
      hides a Track and on one that does not, was tried in a browser

## Comments

**2026-10-18 — implemented, browser pass outstanding; comments written late,
at ticket 09.** This ticket recorded nothing when it was built (commit
`6aef736` has only a subject), which `notes.md` flags as a hole. What it
decided, from the code and the session that wrote it:

- **The subject carries the side.** `{ kind: 'span'; id; side: 'left' | 'right' }`:
  "outward" is leftward from the left edge and rightward from the right, so
  the gesture cannot be answered without knowing which was grabbed.
- **The threshold is `SPAN_FLIP_COLUMNS = 0.3`, measured on the horizontal
  travel since the grab in column widths** (`gesture.metrics.colWidth`), and
  only once the 8-pixel drag threshold is crossed. At or past it, not above.
  Below it the landing is the activity as it stands.
- **A pull the wrong way for the activity decides nothing**: inward on a Track
  activity, outward on a common one. There is no state between a Track and the
  Day, so the wrong-way pull has no meaning to be honest about.
- **A demote's column is `floor((grab.x + dx) / colWidth)`**, the absolute
  position under the pointer, then clamped to the activity's own Day in
  `landOnTrack` — so a release outside the Day's columns, before the board or
  after it, lands on that Day's nearest visible Track.
- **`landWholeDay` and `landOnTrack` are two small functions in `landing.ts`**,
  not a mode of `landEdge`: neither moves a time, and `landOnTrack` serves the
  pointer (a `column`) and the key (a `trackId`) with `column` winning, as it
  does for `landGroup`.
- **`E`+→/← go through `spanSelection(direction)`** and `span()`, the same
  function the drop uses, so the two cannot disagree. The key is taken even
  when it changes nothing (promoting a band, demoting a Track activity), and
  does nothing — returns false — with several selected, as every `E` does.
- **Shift with → or ← under `E` is not taken**, and a sideways `E` the editor
  declines falls through to the board's column walk rather than being
  swallowed. Found in review: the first build returned for every arrow while
  `E` was held.
- **The cursor follows the activity** (`cursorAfter`): a demote leaves it on
  the Track landed on, a promote keeps the reader's own Track, so `E`+→ then
  `E`+← is an exact round trip. The test for this is `span.test.ts`.
- **A flip that changes nothing is no undo entry**, whichever path.
- **Ctrl is ignored**: the span preview reads no modifier.

Still to try by hand: both edges, both keys, on a Day that hides a Track and
one that does not.

**2026-10-18 — browser pass done by Julien**, by hand, everything on this ticket tried and working.
