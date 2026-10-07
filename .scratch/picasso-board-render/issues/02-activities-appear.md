# 02: Activities appear

**What to build:** The board fills up. Each Activity is drawn at its real time
and duration, so a ninety-minute activity looks twice as long as a
forty-five-minute one, in its Category's colour — which is what lets a leader
see the shape of a day without reading it.

Each box says what it needs to say: the number its Category computes, ahead of
the name, so an activity reads "AC 6.2 Constructions" as it does in the
spreadsheet being replaced; the name exactly as typed when its Category
numbers nothing; the responsible's abbreviation, so who leads what is visible
without widening the column; and the participant team, so the Lynx having
Sunday's dishes is on the board. Long names wrap inside their box rather than
overflowing — the Excel files fake this with a second row, and that faking is
one of the things this tool exists to remove.

Overlapping activities and common activities are the next two tickets: here,
one activity occupies its column's full width.

**Blocked by:** 01.

**Status:** done

- [x] Every Activity appears as a box in its Day's and timeline's column.
- [x] A box's vertical offset and height follow its start and end times, not
      its position in the document's list.
- [x] A box carries its Category's colour, and an uncategorised activity is
      still visible and readable.
- [x] A numbered Category's computed number is shown before the name; a
      Category that numbers nothing shows the name exactly as typed.
- [x] The responsible's abbreviation and the participant team appear on the box.
- [x] A long name wraps inside the box; a box never overflows its column, and
      the page never scrolls horizontally because of one.
- [x] Text stays legible on every Category colour in both themes.
- [x] Boxes are positioned from the pure layout's minute values, with the
      painter doing only the multiplication.
- [x] Verified in a real browser at the size of a real camp, light and dark.

## Comments

- 2026-09-26: done for activities on a timeline. Common activities (no Track) are not drawn — they are ticket 04, as this ticket says; an activity on a Track its Day hides has no box, by design.
