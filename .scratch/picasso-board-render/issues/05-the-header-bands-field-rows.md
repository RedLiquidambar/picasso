# 05: The header band's field rows

**What to build:** The band above the grid carries the information a leader
added themselves. Each Day field and each Track field becomes its own row, so
the Day leader and the notes are where they are expected, and a field's row
exists on **every** Day even when a single Day fills it — that is what keeps
the band's height constant so the grid stays lined up across the whole board.

A value that describes a Day spans that Day's timelines rather than being
repeated in each column; a value that describes a timeline sits in its own
column. A field holding a Responsible shows that person, so renaming them once
changes every place they appear, and a field holding a Team shows the team.

Dates are displayed the way the document says — a plain date, a written-out
weekday and date, a weekday alone, or the day's number — and a planning with no
dates shows "Jour 1", "Jour 2", so a generic picasso is still readable. The
timeline-name row is omitted only when the planning has a single timeline with
no name; in every other case the names are shown, because a reader looking at a
Day that shows one of three timelines needs to know which.

**Blocked by:** 01.

**Status:** done

- [x] Each Day field and each Track field is drawn as its own row in the band.
- [x] A field's row is present for every Day even when only one Day has a
      value; empty values are empty cells, not missing rows.
- [x] A Day-level value spans its Day's visible timelines; a timeline-level
      value occupies only its own column.
- [x] A field holding a Responsible shows that person's abbreviation; a field
      holding a Team shows the team's name.
- [x] A dangling reference in a field value leaves the board rendering rather
      than failing.
- [x] Each date format renders as declared, and an undated planning shows the
      day's number.
- [x] The timeline-name row is omitted only for a single unnamed timeline, and
      shown whenever the planning has more than one timeline or a named one.
- [x] The band's rows, cells and spans come from the pure layout, covered by
      node tests including the every-Day row rule and the spanning rule.
- [x] The band stays aligned with the grid's columns at every width.
- [x] Verified in a real browser against a camp using several fields.
