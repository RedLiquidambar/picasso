# 03: Activities on camp-level Tracks, and common activities

**What to build:** Placing activities in the reshaped planning. An Activity
names a Track of the camp — so an activity moved from Monday to Tuesday stays
on the same patrol's timeline, which the old per-Day model could not express —
or names no Track at all, which makes it a **common activity** concerning the
whole Day: a meal, a wake-up, tasks, entered once instead of once per Track.

Everything already guaranteed about an Activity holds: it lies entirely within
one Day, its end is strictly after its start, and overlaps within a timeline
are legal. An Activity sitting on a Track that its Day hides stays legal too —
the data is kept, it simply isn't displayed — so hiding a column never
destroys an afternoon's work and validation does not contradict that.

Removing structure cascades rather than refusing, following the precedent set
when removing a Responsible: removing a Track at planning level removes its
activities (nothing could ever show them again), and removing a Day removes
the activities of that Day. A UI that wants to warn counts them first.

**Blocked by:** 02.

**Status:** done

- [x] An Activity is placed on any Track of the camp, on any Day.
- [x] An Activity placed with no Track is accepted and is a common activity.
- [x] Moving an Activity between Days keeps it on the same Track.
- [x] Moving and resizing still refuse an end that is not after the start.
- [x] Two overlapping activities on one Track remain legal.
- [x] An Activity on a Track its Day hides is valid, and hiding a Track leaves
      its activities in the document.
- [x] Showing a hidden Track again finds its activities unchanged.
- [x] Removing a Track removes its activities; removing a Day removes the
      activities of that Day.
- [x] Validation reports an Activity whose Track or Day names nothing, and
      does not blame the Track when the Day itself doesn't resolve.
- [x] Verified in a real browser, not only in tests.

## Comments

**2026-09-26 (from ticket 02):** two pieces of this ticket landed early,
because ticket 02 could not leave a valid document without them:
`removeTrack` already removes the Track's activities (and drops it from every
Day's `hiddenTrackIds`), and placement/validation already accept any camp
Track on any Day, hidden there or not. Still to do here: optional `trackId`
(common activities), removing a Day with its activities, and the tests for
moving across Days / hide-and-show keeping activities as they were.
