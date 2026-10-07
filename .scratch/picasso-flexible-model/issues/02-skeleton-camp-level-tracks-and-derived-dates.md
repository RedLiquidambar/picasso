# 02: The new skeleton — camp-level Tracks and derived dates

**What to build:** The structural reshape. A leader creates a planning by
giving it a title, a number of Days and — optionally — a start date, and gets
a planning whose Tracks belong to the camp rather than to each Day.

Each Day's date is derived from the start date plus the Day's position, so
moving the camp by a day is one edit and every Day follows, while the Days'
identities survive untouched. A planning with no start date is a generic one.
Days can be inserted before, between or after existing Days, and the ones
after an insertion shift automatically.

Tracks are created once for the camp and available to every Day. A Day stores
only the Tracks it **hides**, so a newly created Track appears everywhere with
no migration, and a hike day showing one timeline sits in the same planning as
a base-camp day showing three. A planning always has at least one Track, and a
Track's label may be empty.

A Day carries no date and no title of its own. Opening a file still reports
what the planning holds, so the reshape is visible end to end rather than only
in tests. A freshly downloaded file — which has no creation dialog yet —
opens a planning with one Day and one unnamed Track.

**Blocked by:** 01 (prefactor — or fold that work in here if 01 was skipped).

**Status:** done

- [x] Creating a planning takes a title, a day count and an optional start
      date, and produces that many Days.
- [x] A Day's date is derived from the start date plus its position; Days hold
      no date of their own.
- [x] Changing the start date changes every Day's date and no Day's id.
- [x] A planning with no start date is valid and its Days have no dates.
- [x] A Day can be inserted at the start, in the middle and at the end, and
      the Days after it shift by one day.
- [x] Tracks live at planning level: adding, renaming and removing one is a
      planning-level operation with no Day involved.
- [x] Removing the last remaining Track is refused.
- [x] A Track's label may be empty.
- [x] A Day hides and shows a Track; hidden ids are what is stored, and an
      absent or empty list means every Track is visible.
- [x] A Track added after a Day was created is visible on that Day.
- [x] Validation reports: an empty track list, a hidden id naming no Track, a
      malformed start date, a duplicate Day or Track id — every problem in one
      pass, each with the path to the offending value.
- [x] Validation still tolerates unknown fields and any whole version ≥ 1.
- [x] Opening a built file shows what the planning holds, counted from the new
      shape; a freshly downloaded file opens one Day and one unnamed Track.
- [x] Verified in a real browser, not only in tests.
