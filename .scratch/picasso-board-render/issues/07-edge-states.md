# 07: Edge states

**What to build:** The cases where a board would otherwise lie by omission.

An activity outside the board's time bounds — something at 06:00 on a board
starting at 07:00 — must not be silently invisible: the leader is told it
exists and cannot be shown, because silence here means believing a camp is
recorded when part of it is not. A planning with no Days yet says so plainly
rather than rendering an empty frame that looks broken. And the small
structural extremes are checked rather than assumed: a single Day, a single
timeline, a Day hiding every timeline but one, an activity one step long, an
activity running to midnight.

**Blocked by:** 02.

**Status:** done

- [x] An activity starting before the board's first hour or ending after its
      last is reported to the reader, naming the activity, rather than clipped
      away in silence.
- [x] The pure layout returns those activities as out-of-bounds, covered by
      node tests at both edges.
- [x] A planning with no Days shows a plain explanatory state, not an empty
      grid.
- [x] A planning with one Day and one timeline renders correctly, without the
      timeline-name row when that timeline is unnamed.
- [x] A Day hiding all but one timeline renders that one, named.
- [x] An activity one step long is visible and its text does not overflow.
- [x] An activity ending at midnight reaches the bottom of the grid exactly.
- [x] Verified in a real browser for each of those states.
