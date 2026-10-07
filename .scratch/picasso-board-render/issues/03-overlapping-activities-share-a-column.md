# 03: Overlapping activities share a column

**What to build:** Two activities at the same time on the same timeline both
stay readable. Overlaps are legal by design — they are how a planning records
parallel or optional activities — so this is an ordinary path, not an error
case: activities sharing a slot split their column between them, side by side,
and none is hidden behind another.

A column splits only as far as it must: two concurrent activities halve it,
three take a third each, and a column whose activities never overlap keeps its
full width. The arithmetic belongs to the pure layout — which lane each
activity takes and how many lanes its column needs — so the painter only ever
reads a lane number out.

**Blocked by:** 02.

**Status:** done

- [x] Two activities overlapping in time on one timeline appear side by side,
      each half the column, neither hidden.
- [x] Three and four concurrent activities divide the column evenly.
- [x] A column with no overlaps is unaffected and keeps its full width.
- [x] An activity starting after an earlier one has finished reuses the freed
      lane rather than narrowing the column further.
- [x] Activities that merely touch — one ending exactly when the next starts —
      do not count as overlapping.
- [x] Lane assignment is computed in the pure layout and covered by node tests
      for each of those shapes.
- [x] Verified in a real browser against a day that really has overlaps.
