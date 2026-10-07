# 07: The view block

**What to build:** The layout intent that belongs to the document rather than
to whoever opens it. A leader chooses how dates are displayed, and where the
legend, the responsibles list and the metadata block sit — beside the grid as
a vertical list, or below it as a horizontal strip — and whether each one
prints on every page, on the first page only, or not at all. Those choices
travel with the file, so a co-leader opening it reads the picasso as it was
designed and the PDF does not depend on who pressed print.

The other half of the split is explicitly *not* built here: zoom, scroll
position, theme and collapsed panels are properties of a reader's screen, stay
in local storage, and never enter the format.

The whole block is optional and additive — a file without one opens with
defaults, and every value is checked against a closed set so the Board can
never be handed a placement it cannot draw.

**Blocked by:** 02.

**Status:** done

- [x] The document carries a date-display choice from a closed set, including
      the day-number form used when the planning has no dates.
- [x] Each of the three blocks carries whether it shows, where it is placed,
      and how it prints.
- [x] Placement is one of four positions, and it is what determines whether
      the block reads as a vertical list or a horizontal strip — there is no
      separate orientation to contradict it.
- [x] Printing is one of: every page, first page only, not at all.
- [x] A document with no view block is valid and opens with defaults.
- [x] A value outside its closed set is reported with its path, while unknown
      fields inside the block are still preserved.
- [x] Nothing about the reader's screen is written into the document.
- [x] Verified in a real browser, not only in tests.
