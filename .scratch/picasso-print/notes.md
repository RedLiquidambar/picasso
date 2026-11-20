# Print and PDF export — design log

Grilling session of 2026-11-15 to 2026-11-20, with Julien. Decisions **352 to
378**, continuing one sequence: 1–80 `.scratch/picasso-editing-foundation/`,
81–139 `.scratch/picasso-create-resize-select/`, 140–200
`.scratch/picasso-activity-editor/`, 201–221 `.scratch/picasso-activity-says/`,
222–245 `.scratch/picasso-grid-shape/`, 246–270 `.scratch/picasso-header/`,
271–325 `.scratch/picasso-ruban/`, 326–351 `.scratch/picasso-editors/`,
352–378 this tree's.

The third slice of the scoping session of 2026-11-08 — the one Julien reserved
to call for himself, and called on 2026-11-15, ahead of the activity library
and the past-midnight limits.

## State of the ground when this session started

Two documents in this repo promised **different** print architectures, and the
conflict had to be resolved before anything else:

- **`architecture.md` §6**, inherited from Bento's word processor: a hidden
  same-origin iframe, a `buildPrintDocument(doc)`, `@page` sized from the
  document's own paper declaration, pagination computed by day rather than by
  pixel, and the PDF obtained from the browser's print dialog.
- **Grid-shape notes 240**: the painter emits *rows*, not pixels, explicitly so
  that « print gets its scale by overriding one property in `@media print`
  instead of threading a second `pxPerMinute` through a second painter ».

Also already true, and load-bearing:

- **Zoom is one font-size multiplier** (notes 241), and widths are `ch` while
  row heights are `em` — so a print scale is the same single knob, and it
  scales both axes together.
- The board body `overflow: auto`s and its axis and band are `position:
  sticky`, so the live DOM is **not** printable as it stands.
- `@media print` already exists in the stylesheet (it hides the zoom strip),
  and `style.css` says in its own words that « print can override them, never
  the markup ».
- `view` carried **nothing** about paper. The ruban slice drew both Impression
  commands dead (« Aperçu et impression… », « Mise en page… »).
- The ruban slice settled that Impression stays available in **Lecture**,
  because a co-leader's whole task may be to print.
- The editors slice left `printOn` per bloc (`first-page` / `every-page` /
  `none`) and deliberately deferred the paper's own `place` and `order`
  (ruban notes 302).

One fact found during the session changed a decision: **A1 and A2 are not CSS
page-size keywords.** Paged Media defines A5, A4, A3, B5, B4, the JIS variants,
letter, legal and ledger. A1 (594×841 mm) and A2 (420×594) must be declared as
explicit dimensions — which works, but if the printer does not hold that paper
the browser silently scales the sheet to what is loaded. So declaring A1 is
*not* how a big picasso is obtained; tiling A4s or A3s is.

## The decisions

### The surface

352. **The aperçu IS the print surface.** One new painter renders *sheets* from
     the same `layoutBoard` data; the screen shows them and the printer prints
     them. This resolves the conflict above in favour of neither document: not
     the live DOM (which cannot show sheets, and whose scrolling and sticky
     parts fight the printer), and not Bento's iframe (which would be a second
     painter, with the aperçu a third). The iframe stays **in reserve** for a
     browser that mishandles printing the in-page sheets; it is not built up
     front. The argument that decided it: a preview that is not byte-identical
     to the print is a lie, and that lie is the failure mode of every print
     dialog.
353. **`paginate(layout, paper)` is the slice's one new pure seam** — sheets,
     each naming its column range and its row range, in columns and minutes,
     never pixels. Same discipline as `layoutBoard` and the same reason.
354. **The aperçu is a mode**, as Julien put it: « a kind of special editor for
     printing ». The board and its panels go; the **sheets** replace them; the
     **ruban stays** (so the mode can be left and Impression reached) and so
     does the first row, because « non enregistré » must not stop being true
     while someone looks at sheets. Sheets are shown **all at once** in the page
     grid they form, shrunk to fit — the question the aperçu answers is « how
     does my camp fall on the paper », which is a question about the *set*.
355. **Two scales, kept apart on screen.** « Échelle des jours » (what prints)
     sits at the top with the page controls; the **screen zoom** stays at the
     bottom right where the board's has always been, with the sheet-count and
     derived-scale readout beside it (« 4 feuilles : 3, 3, 4, 2 jours ·
     échelle 71 % »). Same positions, same meanings as in the board: « bottom
     right is my screen, not my document ». Julien renamed « échelle
     d'impression » to **« échelle des jours »**, which is also what it is.
356. **One undo entry per act**, following the ruban slice's disposition mode
     and *not* the dialogs: a mode with no Cancel cannot collapse a visit into
     one entry, or an accidental paper switch at the end costs every placement
     made before it.
357. **In Lecture the sheets show and print; every control is disabled**, with
     the padlock's reason in the tooltip. Those settings travel in the file
     precisely so a co-leader prints the picasso as it was designed; letting
     the reader change them is how two leaders print two different documents
     from one file. Entering Édition from a margin field was offered and
     refused as too clever.

### The pagination

358. **Never a cut inside a Day**, and cuts **down** as needed: a **page grid**.
     Julien's words: « never cut vertically inside a day but a long day can be
     cut in two or more rows of sheet ». A long day at a readable scale is the
     case that kills the vertical-cuts-only design.
359. **An activity straddling a horizontal cut is drawn on both sheets,
     clipped, with its label repeated on the lower part.** Nudging the cuts to
     miss every box is a constraint solver for a problem nobody has.
360. **The band repeats DOWN, the axis repeats ACROSS**, and each has its own
     control — one switch for both could not express « the axis once at the
     left, the band on every sheet », which is what a horizontally tiled camp
     wants.
     - **The header band**: on every sheet-row, or **only the top of the day**
       (the first sheet-row). Default repeated.
     - **The time axis**: on **every sheet**, only on the **first of the row**,
       or **on both edges of every sheet** — Julien's own addition, « may be
       easier to read », and the reading taken is literal: each sheet gets an
       axis at its left *and* its right. Default repeated.
361. **Sheets print down then over** — for each day-group, all its time bands,
     then the next day-group. The physical task after printing is assembling,
     and the pile should come out in assembly groups; it is also what « feuille
     2/8 » then means. Excel asks the same question for the same reason.
362. **A tiled « poster » needs no special mode.** A « feuilles à assembler »
     switch was designed — dropping the furniture and pulling the inner margins
     to the printable floor — and Julien declined it: « don't worry for that,
     the sheet can be cut. It's more a question of efficient space usage. »

### The scale

363. **Two Excel fit icons, four states.** Julien replaced a sentence
     (« le jour tient en hauteur sur une feuille ») with Excel's own symbols,
     which is better because it yields four states where a switch yields two:

     | | columns fit one page | columns free |
     |---|---|---|
     | **rows fit one page** | scale = min of both fits | scale from the page **height** |
     | **rows free** | scale from the page **width** | « échelle des jours », set by hand |

     « Rows » is the camp's hours (the limite horaire, identical on every Day);
     « columns » is every Day of the camp.
364. **« Échelle des jours » is a cause in one state and an effect in three**,
     and must *look* different in the two cases — greyed, showing the derived
     percentage — or a leader will type into it and watch it snap back.
365. **In a fit mode the days per sheet are DERIVED, not chosen.** The
     paginator **fills** each sheet with as many Days as the remaining width
     takes, so sheet 1 may hold three days and sheet 2 four. Julien's own
     parenthesis is the reason: **Days are not equal width** — a Day hiding
     Tracks is narrower than one showing four — and a repeated bloc eats width
     on the sheets it appears on. « N jours par page » can therefore never be a
     fixed division, and offering it as a control would put two numbers in
     competition with one scale, one of them losing silently.
366. **A legibility floor.** The aperçu warns below 50 %, where the board's
     9.6 pt base becomes 4.8 pt. It warns; it does not refuse.

### The paper

367. **`view.paper`: size from A1 to A5, orientation, four margins in
     millimetres.** Julien removed Letter and extended the range down to A1 —
     and A1/A2 are emitted as explicit millimetres, not keywords (see above).
     Four margins rather than one: offered as one « because four is a form
     nobody fills in », and overruled.
368. **A soft floor of 5 mm under the margins.** A browser cannot print into
     the printer's non-printable area — `margin: 0` clips, silently, and the
     minimum varies by printer and cannot be queried. So the aperçu warns
     rather than refusing, because a plotter genuinely can do better.
369. **Every paper setting is document data.** A co-leader prints the same
     picasso, and the PDF does not depend on who exported it — the same
     argument the `view` block has carried since 2026-09-26.

### The controls

370. **One door.** « Mise en page… » is **deleted** from the ruban: Julien's
     « for me *aperçu et impression* and *mise en page* are the same ». Every
     one of those controls wants the sheets visible while it changes, which is
     the argument that removed it.
371. **A right-side panel in the aperçu holds the controls, in order**: Papier
     (size, orientation) · Échelle (the two fit icons, then « échelle des
     jours ») · Marges (four fields) · En-tête et pied de page · Annexe · and
     **an area of unused blocs**. Two items of the first proposal are *not*
     there: **Répétitions**, which moved to right-click (360, 372), and the
     result readout, which moved to the bottom strip (355).
372. **The aperçu's menus come from one `menuFor(target)`**, the shape the
     board and the header band already use (notes 266, 267):
     - **anywhere on a sheet** — orientation, paper size;
     - **on the grid** — plus « échelle des jours » and the two fits;
     - **on a bloc** — `printOn`'s three values (« sur chaque feuille » / « sur
       la première feuille seulement » / « retirer du papier »), a radio, so
       the menu closes on a pick (notes 217);
     - **on the band** — its two values; **on the axis** — its three.
373. **Three small icons join the ruban's Impression group** beside the big
     button: the two fit icons and orientation — the settings a leader flips
     *after* seeing the sheets once — plus the **header and footer display
     buttons**. Everything with a number in it stays in the panel.
374. **The furniture, left to right.** **Header**: the camp's title, free text,
     free text. **Footer**: the date of printing, nothing, « feuille x/y ».
     Two switches, both on by default. (Julien's first list was written
     right-to-left by mistake and corrected: the title is at the **left**, the
     pagination at the **right**.)
375. **The browser's own header and footer cannot be controlled** — they print
     the file's path across the top unless the reader turns them off in the
     dialog. The aperçu says so in one line, because not saying it means every
     printout carries `file:///media/...`.

### The blocs on paper

376. **A bloc's paper placement is a panel plus `printOn`, or the annexe —
     exclusive**, and **independent of its screen placement**. Never a sheet
     index: a bloc pinned to « sheet 3 » is invalid the moment the scale
     changes and there are only two sheets. « Annexe » is the escape hatch that
     answers « spread them over the sheets » without putting a page number in
     the file. Both on the grid *and* on the annexe was refused: it prints the
     same legend twice, which reads as a bug on paper.
377. **One annexe sheet, free placement**: absolute **millimetres** from the
     margin, snapped to a **5 mm grid**, clipped at the sheet's edge. Fractions
     of the printable area were recommended (so a paper change keeps the
     arrangement proportional) and refused in favour of millimetres; alignment
     guides were recommended and replaced by the fixed grid. Millimetres on a
     5 mm grid means every stored coordinate is an integer. **Notes are
     printable here**, and the annexe is where a long note belongs.
378. **A bloc whose top-left leaves the sheet is removed** — on a drag, *and*
     when the paper shrinks. Raised as silent data loss triggered by a dropdown
     and **reaffirmed by Julien**: « if the block leave the sheet, it is the
     problem of the user ». **Recorded as an accepted risk**, with one
     mitigation that costs nothing: a paper change **and the removals it
     causes** are a **single undo entry**, so `Ctrl+Z` brings both back.
379. **The unused area is about paper only.** It lists the blocs with
     `printOn: 'none'`; a bloc hidden on screen but printed does **not** appear
     there, because screen and paper are independent axes (ruban slice). A drag
     either way moves a bloc between the paper and the tray, and a drop near a
     grid sheet's edge takes that panel with `printOn: 'first-page'`, the safer
     default. « Retirer du papier » in the menu *is* the same store action as
     dragging to the tray.

### The paper's honesty

380. **The paper is always light**, honouring the document's own `background`
     and never the reader's dark theme.
381. **`print-color-adjust: exact`, plus a 1 px border on every box.** Chrome
     and Firefox omit background colours unless the reader ticks « Background
     graphics », and a picasso's Category colours *are* its readability. The
     border makes a colourless print still parse — and photocopying in black
     and white gets the same benefit free. Julien: « the 1px border may not be
     a durable solution but use it for now », so it is recorded as
     **provisional**.
382. **PDF is the browser's dialog** (« Enregistrer en PDF »), with no library
     and **no second ruban entry**. A client-side PDF writer is 200–500 KB of
     dependency inside a file that promises to be one file, to produce a worse
     PDF than the browser's own; a separate « Exporter en PDF » button is a
     button that lies about doing something different. One entry, and one honest
     sentence in the aperçu.
383. **`show ≡ print` stays strict**: no phantom Days, no edit affordances, no
     selection ring on paper. The invariant `tests/mode.test.ts` guards is
     untouched by this slice.

## Decided now, built later

| Later | Carries |
|---|---|
| A durable answer to the colourless print | 381's border is provisional by Julien's own words |
| The activity library | nothing from here |
| Past-midnight limits | the page grid's row bands will simply span more hours |
| Phone mode | nothing — display only, by decision |
| Collaboration | nothing |
| The whole-slice **print pass** by hand | everything: no agent could reach a browser — a real printout at each size and orientation, the four fit states, a 4 × 2 camp assembled, the annexe under a paper change, colours, a dark theme, the counts and the prefix table on paper |
| The iframe | the **reserve plan** of decision 352, named in `architecture.md` §6 and **not built** |

## What shipped differently (added when the slice closed)

Decisions 352–383 were built as written, with these differences, recorded in full in the
2026-11-20 entry of `docs/DECISIONS.md`: the aperçu's state lives in the shell, not the
store; the fit flags and repeats are in `view.print` beside `view.paper`; the running
bands are six free fields with their own type, edited in place (not three fixed slots in the
panel); blocs are dragged with the browser's native drag and drop; the annexe's origin is
the margin box; removing the annexe returns its blocs to the grid; the tray also lists a
bloc set to print that is empty.
