# 02: The page grid

**What to build:** a camp bigger than one sheet, falling onto paper the way a
leader would cut it up by hand.

Twelve days and eighteen hours become a **grid of sheets**. Across, the cut
falls **only between Days** — a Day is always read as one column, and is never
split down the middle. Down, the cut falls at a row boundary as often as the
height needs, so 06:00–24:00 at a readable scale runs onto a second row of
sheets instead of shrinking into illegibility. An activity straddling a row cut
is **drawn on both sheets, clipped, with its label repeated** on the lower part;
nudging the cuts to miss every box is a constraint solver for a problem nobody
has.

Two things must repeat or sheet 5 is a field of unlabelled boxes, and each is the
leader's choice, defaulting to repeated:

- **the header band repeats DOWN** — on every sheet-row, or only at the top of
  the day;
- **the time axis repeats ACROSS** — on every sheet, or only on the first sheet
  of a row, or **on both edges of every sheet**, which is easier to read on a
  wide one.

One switch for both could not express « the axis once at the left, the band on
every sheet », which is what a horizontally tiled camp wants — so they are
separate, and they are set by right-click in ticket 04.

The sheets are emitted **down then over**: for each day-group, all of its time
bands, then the next day-group. The job after printing is assembling, and the
pile should come out in assembly groups — which is also what « feuille 2/8 » then
means.

**This is where the slice's one pure seam earns its keep.** The pagination
answers in **columns and minutes**, never pixels, exactly as `layoutBoard` does:
each sheet naming its column range, its row range, and which repeats it carries.
The sheets' DOM multiplies by one font-size multiplier, as the board's does.

**Blocked by:** 01

**Status:** built — the browser pass is Julien's

- [ ] a camp too wide for one sheet becomes several, cut **only between Days**
- [ ] a day span too tall for one sheet runs onto further rows of sheets, cut at a row boundary
- [ ] an activity crossing a row cut appears on both sheets, clipped, its label repeated below
- [ ] the header band repeats on every sheet-row, or only at the top of the day, by a document setting
- [ ] the time axis repeats on every sheet, on the first of the row only, or on both edges of every sheet
- [ ] both default to repeated
- [ ] sheets are emitted **down then over**, so a day-group's sheets print consecutively
- [ ] the pagination is pure and answers in columns and minutes, with no pixels and no DOM
- [ ] browser pass: a 4 × 2 camp **printed and assembled by hand**, checking the repeats line up across the joins
- [ ] four typecheck projects, `npm test`, `npm run build` green
