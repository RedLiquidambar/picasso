# 01: The first printed sheet

**What to build:** a picasso that comes out of a printer correctly, once, on one
sheet — and the surface the rest of the slice is built on.

A leader presses « Aperçu et impression… » in the ruban. The board and its
panels give way to **sheets**: for a camp small enough, one sheet, drawn to the
paper's proportions and shrunk to fit the window. The ruban stays, and so does
the first row, because « non enregistré » must not stop being true while someone
looks at sheets. Escape or the button returns them exactly where they were.
Printing prints that sheet, and what comes out is what was on screen.

The document learns to describe paper: **size from A1 to A5, orientation, four
margins in millimetres**, defaulting to A4 landscape at 10 mm, additive and
optional so **no format version is bumped**. A1 and A2 are emitted as explicit
dimensions, because Paged Media defines no keyword for them — and if the printer
lacks that paper the browser silently scales the sheet, which the aperçu should
say rather than hide.

**This ticket decides the slice's architecture, and retires a promise.** The
sheets are rendered by **one painter fed from `layoutBoard`'s own data**, shown
on screen and printed in place with `@media print` hiding the chrome — the
stylesheet already does exactly that for the zoom strip. Neither of the two
designs this repo had written down wins: not printing the live board (whose
scrolling body and sticky axis fight the printer, and which can show no sheets),
and not Bento's hidden iframe with a second print document (which would be a
second painter, with the aperçu a third). A preview that is not byte-identical to
the print is the failure mode of every print dialog, and this is how it is
avoided. The iframe stays the **reserve** plan and is not built.

And the paper must be honest from the first print, not corrected later: the
sheets render **light always**, honouring the document's own background and
never the reader's dark theme; `print-color-adjust: exact` is set, because Chrome
and Firefox drop background colours unless the reader ticks « background
graphics » and a picasso's Category colours *are* its readability; and **every
box carries a 1 px border** so a colourless print still parses — provisional, by
Julien's own words, and recorded as such. Nothing of edit mode reaches the paper:
`show ≡ print` stays strict.

**Blocked by:** None (can start immediately)

**Status:** built — the browser pass is Julien's

- [ ] « Aperçu et impression… » is live and opens a mode where sheets replace the board and its panels
- [ ] the ruban and the first row remain; Escape and the button both return to where the leader was
- [ ] a camp that fits prints on **one** sheet, and the printout matches the preview
- [ ] `view.paper` carries size A1–A5, orientation and four margins in mm; absent reads as A4 landscape, 10 mm
- [ ] A1 and A2 are emitted as explicit dimensions, and the aperçu says the browser will scale if the printer lacks the paper
- [ ] every new field is additive and optional, and **no format version is bumped**
- [ ] the sheets come from one painter fed by `layoutBoard`'s data; there is no second document and no iframe
- [ ] the sheets render light whatever the reader's theme, honouring the document's background
- [ ] `print-color-adjust: exact` is set and every box carries a 1 px border
- [ ] no phantom Day, no selection ring, no edit affordance appears on paper
- [ ] browser pass: **an actual printout** (paper or PDF) at A4 and A3, both orientations, with « background graphics » off, in both themes
- [ ] four typecheck projects, `npm test`, `npm run build` green
