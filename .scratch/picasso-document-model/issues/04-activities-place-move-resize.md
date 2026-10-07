# 04: Activities — place, move, resize

**What to build:** A leader can place an Activity on a Track with a start
time, an end time, and a label; move it (to another time, another Track, or
another Day's Track); and resize it as plans change. Two Activities may
occupy overlapping times within the same Track (parallel/optional
activities). An Activity may span past midnight into the next Day via an
optional `endDayId` (a real "raid" case) — the model stores and validates
the two day references; which Track it visually continues on for the far
day is a rendering concern, out of scope here (see docs/format.md).

**Blocked by:** 03 (Tracks, per Day).

**Status:** resolved

- [x] `addActivity` places an Activity (fresh stable id, `dayId`,
      `trackId`, `start`, `end`, label) on an existing Day's existing Track
- [x] `moveActivity` can change the Activity's time, its Track, and its
      Day; the id never changes
- [x] `resizeActivity` changes start and/or end; the id never changes
- [x] Two Activities with overlapping times on the same Track are accepted
      without complaint
- [x] An Activity can carry an `endDayId` pointing at another Day; absent
      `endDayId` means it ends on its own Day
- [x] All operations follow the pure-mutation contract (new document
      returned, input untouched)

## Comments

Done 2026-09-09, TDD (5 cycles). API decisions worth knowing:
`moveActivity` takes a PARTIAL placement ({dayId?, trackId?, start?,
end?, endDayId?}) and validates the RESULT as a whole — so moving to
another Day without naming one of its Tracks throws (per-Day tracks make
the old id invalid there); `endDayId: null` clears a midnight span while
undefined leaves it alone. `resizeActivity` is the start/end subset. No
start<end ordering check anywhere, deliberately: a midnight-crossing raid
legitimately has end "11:00" < start "20:00". References passed
(dayId/trackId/endDayId) throw when dangling, per ticket 03's convention.
18/18 tests, typecheck green.
