# 04: Common activities span their Day

**What to build:** An activity that concerns the whole camp is drawn once
across its Day's full width, instead of being repeated on every timeline — the
meals, the wake-ups and the daily tasks that fill the real files with identical
copies side by side.

When something on a single timeline happens at the same time as one of these
bands — in the real 2026 file, a test on one patrol's timeline while the others
are at lunch — the per-timeline activity draws **on top**, inset, so nothing is
ever hidden underneath. In the ordinary case, where nothing else is at that
time, the band reads as a plain full-width strip.

A Day that hides timelines makes its bands narrower with it: a band spans the
columns that Day actually shows.

**Blocked by:** 03.

**Status:** done

- [x] An Activity with no timeline is drawn as a band spanning exactly its
      Day's visible columns.
- [x] A band never bleeds into the neighbouring Day.
- [x] A per-timeline activity overlapping a band in time draws on top of it,
      inset, and stays fully readable.
- [x] A band with nothing overlapping it reads as a plain full-width strip.
- [x] Two bands overlapping each other in time both stay readable.
- [x] A band carries its Category's colour and its computed number, counted
      against the first visible timeline of its Day.
- [x] The band's span and the drawing order come from the pure layout, covered
      by node tests.
- [x] Verified in a real browser on a day that has both a band and an
      overlapping per-timeline activity.
