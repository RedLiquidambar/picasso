Status: built — the whole-slice print pass is Julien's

# Print and PDF export — the aperçu, the sheets, the paper

Design log: [notes.md](notes.md) — decisions **352 to 383** from the grilling
session of 2026-11-15 to 2026-11-20. Numbers point at one sequence: 1–80
`.scratch/picasso-editing-foundation/notes.md`, 81–139
`.scratch/picasso-create-resize-select/notes.md`, 140–200
`.scratch/picasso-activity-editor/notes.md`, 201–221
`.scratch/picasso-activity-says/notes.md`, 222–245
`.scratch/picasso-grid-shape/notes.md`, 246–270
`.scratch/picasso-header/notes.md`, 271–325 `.scratch/picasso-ruban/notes.md`,
326–351 `.scratch/picasso-editors/notes.md`, 352–383 this tree's.

The third slice of the scoping session of 2026-11-08 — the one Julien reserved
to call for himself, called on 2026-11-15 ahead of the activity library and the
past-midnight limits.

No prototype. The two mechanisms with a feel to judge — the four scale states
and the annexe's 5 mm snap — are judged in the aperçu itself, which is the
preview, so there is nothing a throwaway page would show that the real one
won't.

## Problem Statement

**A picasso exists to be printed, and this one cannot be.** Six slices built a
board that reads across twelve days, a card, menus, a header, a ruban and three
editors — and the thing a camp leader actually does with a picasso is put it on
paper: one copy per leader at the staff meeting, one on the tent-pole, one in
the binder. Today the only way is `Ctrl+P` on the editor itself, which prints
the ruban, the panels, one screenful of a scrolling grid, and nothing of the
rest.

Concretely:

- **The board is not printable as it stands.** Its body `overflow: auto`s and
  its time axis and header band are `position: sticky`: the browser prints one
  viewport and clips the camp.
- **The document says nothing about paper.** No size, no orientation, no
  margins — so even a working print would ask the reader, every time, and two
  leaders would produce two different documents from one file.
- **`printOn` has nowhere to land.** Every bloc has carried `first-page` /
  `every-page` / `none` since 2026-09-26, and the paper's own `place` and
  `order` were deliberately deferred to this slice (ruban notes 302). Until it
  exists, that field is a promise about a surface that isn't there.
- **The responsibles bloc's activity counts** and the **four cells of the
  prefix/numbering table** were both built by the editors slice *for the
  paper*, and have never been on any.
- **The two Impression commands are drawn dead** in the ruban, and « view mode »
  was reframed around this slice: the thing a PC needs is not a reading mode but
  a print preview where sheets are shown and the blocs arranged on them.
- **There is no preview of any kind**, so every print is a guess that costs a
  sheet of paper to check.

## Solution

An **aperçu** that is the print surface itself, so what you see is what comes
out of the printer.

- **A mode, not a dialog.** The board and its panels give way to **sheets**,
  laid out in the page grid they form, shrunk to fit the window. The ruban stays,
  and so does the first row. Escape or the button returns you where you were.
- **Sheets, not a scaled screenshot.** One painter renders sheets from the same
  `layoutBoard` data the board uses, and printing prints those sheets. The
  preview cannot drift from the print because they are the same thing.
- **The paper travels in the file**: size from A1 to A5, orientation, four
  margins. A co-leader prints the picasso as it was designed, and the PDF does
  not depend on who exported it.
- **Two Excel fit icons decide the scale** — all the hours on one sheet's
  height, all the days on one sheet's width, both, or neither — and in the last
  state « échelle des jours » is yours to set. The sheets then **fill**: as many
  Days as the width takes, which differs sheet to sheet because Days differ in
  width.
- **Never a cut inside a Day**, cuts down the hours as needed, the header band
  repeating down and the time axis repeating across — each by your choice,
  including the axis on **both edges** of every sheet.
- **The blocs go where you put them**: a panel around the grid with `printOn`,
  or **one annexe sheet** where they are placed freely on a 5 mm grid, notes
  included. An area in the side panel holds what doesn't print; dragging either
  way moves a bloc between the paper and that tray.
- **A header and a footer** you can switch off: the camp's title at the left,
  the print date and « feuille 2 / 8 » at the foot.
- **The PDF is the browser's own** « Enregistrer en PDF ». No library, no
  second button pretending to be different.

## User Stories

1. As a camp leader, I want to print my picasso, so that every leader has it on
   paper at the staff meeting.
2. As a leader, I want to see the sheets before printing, so that I do not learn
   what it looks like by spending eight sheets of paper.
3. As a leader, I want the preview to be exactly what prints, so that I can
   trust it.
4. As a leader, I want the preview to show all the sheets at once, so that I can
   see how my camp falls on the paper.
5. As a leader, I want to zoom the preview on screen, so that I can read one
   sheet without changing what prints.
6. As a leader, I want the screen zoom and the print scale to be in different
   places, so that I never confuse the two.
7. As a leader, I want to be told how many sheets and at what scale, so that I
   know what the settings did.
8. As a leader, I want to leave the preview with Escape, so that I am not
   trapped in it.
9. As a leader, I want the ruban to stay while I preview, so that I can change a
   setting and leave.
10. As a leader, I want « non enregistré » still visible in the preview, so that
    I do not close the file believing it is saved.
11. As a leader, I want to choose the paper size, so that a twelve-day camp can
    go on A3.
12. As a leader, I want portrait or landscape, so that a narrow camp can be
    printed the tall way.
13. As a leader, I want to set each of the four margins, so that the sheet can
    be bound or filed on one edge.
14. As a leader, I want to be warned when a margin is too small for a printer,
    so that I do not lose the edge of the grid.
15. As a leader, I want the paper settings saved in the file, so that a
    co-leader prints the same document.
16. As a leader, I want all the camp's hours on one sheet's height, so that a day
    reads top to bottom without turning a page.
17. As a leader, I want all the camp's days on one sheet's width, so that the
    whole camp reads left to right.
18. As a leader, I want both at once, so that the camp is one sheet.
19. As a leader, I want neither, so that I can set the scale myself and let it
    run onto as many sheets as it needs.
20. As a leader, I want the scale field to look different when it is computed,
    so that I do not type into it and watch it snap back.
21. As a leader, I want to be warned when the scale becomes unreadable, so that I
    do not print 4-point text.
22. As a leader, I want a Day never cut down the middle, so that a day is always
    read as one column.
23. As a leader, I want a long day to run onto a second row of sheets, so that
    06:00–24:00 stays readable.
24. As a leader, I want an activity crossing a page break drawn on both sheets,
    so that I do not lose it at the fold.
25. As a leader, I want the header band repeated on every row of sheets, so that
    sheet 5 is not a field of unlabelled boxes.
26. As a leader, I want to keep the band only at the top of the day, so that a
    tiled picasso does not repeat it down the wall.
27. As a leader, I want the time axis on every sheet, so that each sheet can be
    read alone.
28. As a leader, I want the axis only on the first sheet of a row, so that the
    assembled picasso has it once at the left.
29. As a leader, I want the axis on **both** edges of every sheet, so that a wide
    sheet is readable from either side.
30. As a leader, I want the sheets to come out grouped for assembly, so that
    taping them together follows the pile.
31. As a leader, I want « feuille 2 / 8 » on the paper, so that a dropped pile
    can be put back in order.
32. As a leader, I want the camp's title printed at the top left, so that a sheet
    on someone's desk says which camp it is.
33. As a leader, I want two free text slots in the header, so that « édition du
    12 mai » or a patrol's name can go there.
34. As a leader, I want the date of printing in the footer, so that I know which
    version is on the tent-pole.
35. As a leader, I want to switch the header and the footer off, so that a sheet
    can be all picasso.
36. As a leader, I want to be told the browser prints its own header too, so
    that `file:///media/...` does not appear on what I hand out.
37. As a leader, I want the legend printed beside the grid, so that the colours
    can be decoded on paper.
38. As a leader, I want to choose whether a bloc prints on every sheet or only
    the first, so that the legend repeats and the staff list does not.
39. As a leader, I want a bloc's place on paper to be independent of its place on
    screen, so that my working view and my printout are two different things.
40. As a leader, I want an annexe sheet, so that the staff list and a long note
    have somewhere to go.
41. As a leader, I want to drag blocs freely on the annexe, so that I can lay out
    a reference page the way I want it.
42. As a leader, I want the annexe's blocs to snap to a grid, so that the page
    looks laid out and not nudged.
43. As a leader, I want my notes printable on the annexe, so that a planning
    briefing can be handed round.
44. As a leader, I want an area holding the blocs that do not print, so that I
    can see what is left out and put it back.
45. As a leader, I want to drag a bloc off the paper to remove it, so that
    removing is the same gesture as placing.
46. As a leader, I want to right-click a bloc on a sheet to say where it prints,
    so that I do not have to find a panel for it.
47. As a leader, I want to right-click the band or the axis to set its
    repetition, so that I change it where I see it.
48. As a leader, I want to right-click the grid for the scale and the fits, so
    that the main decision is one click away.
49. As a leader, I want orientation and paper size on any right-click, so that
    the two settings I change most are always to hand.
50. As a leader, I want colours to actually print, so that the picasso is
    readable rather than a page of white boxes.
51. As a leader, I want boxes outlined even so, so that a photocopy in black and
    white still parses.
52. As a leader reading in dark mode, I want the paper to print light, so that I
    do not empty a toner cartridge.
53. As a leader, I want a PDF, so that I can email the picasso to the team.
54. As a leader, I want to be told the PDF comes from the print dialog, so that I
    do not look for an export button that does not exist.
55. As a co-leader with a file I may not edit, I want to preview and print it, so
    that my one task is possible.
56. As a co-leader, I want the paper controls disabled while I cannot edit, so
    that I cannot accidentally change the author's design.
57. As a leader, I want each change in the aperçu undoable on its own, so that a
    wrong paper size does not cost me my annexe layout.
58. As a leader, I want nothing of the editor on the paper — no phantom days, no
    selection — so that the printout is the document and not my screen.

## Implementation Decisions

### The seams — confirm these before any code

**One** new pure seam, which is the ideal this repo asks for. Everything else
extends a seam that exists.

- **The print geometry (new, one module).** Three questions, one module,
  because they are one arithmetic: **what scale** (the four fit states, the
  derived percentage, the legibility floor), **what sheets** (`paginate`: each
  sheet's column range and row range, which repeats it carries, which blocs it
  carries, plus the annexe), and **where an annexe bloc lands** (millimetres
  snapped to 5 mm, clamped or removed). It answers in **columns, minutes and
  millimetres — never pixels**, exactly as `layoutBoard` answers in columns and
  minutes and for the same reason: the sheets' DOM multiplies by one font-size
  multiplier, as the board does.
- **`model/view.ts`** (existing) — `paper`, the fit flags, « échelle des
  jours », the band and axis repetition, the header and footer with their
  slots, the annexe and its blocs' millimetre positions. All additive and
  optional, so **no format version bump**.
- **`menu.ts`** (existing) — the aperçu's five menus as data, from one
  `menuFor(target)`, the shape the board and the header band already use.
- **`commands.ts`** (existing) — « Mise en page… » deleted; three small icons
  and the two furniture buttons added; « Aperçu et impression… » goes live.
- **`store.ts`** (existing) — the aperçu's mode flag and one undo entry per
  act, with the paper change and its annexe removals as a **single** entry.
- **`chrome/`** (existing) — the aperçu's side panel and the sheets' DOM, not
  tested, judged in a browser, as every `chrome/` module is.

### The surface

- **The aperçu is a mode**: board and panels out, sheets in, ruban and first row
  kept, Escape leaves. Sheets are shown all at once in their page grid; the
  screen zoom and the « n feuilles · échelle n % » readout live in the bottom
  strip, the print controls in a right-side panel.
- **One painter for sheets**, fed by the print geometry, printed in place with
  `@media print` hiding the chrome — the stylesheet already does this for the
  zoom strip. A hidden same-origin iframe stays the **reserve** plan if an
  engine mishandles it; it is not built now. This **retires
  `architecture.md` §6's** iframe-and-second-document design, which must be
  rewritten rather than cited.
- **`show ≡ print` stays strict**: nothing of edit mode reaches the paper.

### The paper and the scale

- `paper`: size `A1…A5`, orientation, four margins in millimetres. **A1 and A2
  are emitted as explicit dimensions**, not CSS keywords, which Paged Media does
  not define — and if the printer lacks that paper the browser silently scales,
  which the aperçu should say rather than hide. Default **A4 landscape, 10 mm**,
  soft floor 5 mm with a warning.
- **Four scale states** from two fit flags; the derived percentage shown greyed
  in three of them and editable in the fourth. Below 50 % the aperçu warns.
- **Days per sheet are derived by filling, never chosen** — Days differ in width
  because a Day may hide Tracks, and a repeated bloc eats width on the sheets it
  appears on.

### The pagination

- Column cuts fall **only between Days**. Row cuts fall at a row boundary as the
  height requires. An activity straddling a row cut is drawn on both sheets,
  clipped, its label repeated below.
- **The band repeats down** (every sheet-row, or only the top of the day). **The
  axis repeats across** (every sheet, the first of the row only, or **both edges
  of every sheet**).
- Sheets are emitted **down then over**, so a day-group's sheets print together.

### The blocs

- Paper placement is **a panel plus `printOn`**, or **the annexe** — exclusive,
  and independent of the screen placement. Never a sheet index.
- **One annexe sheet**: absolute millimetres from the margin, snapped to 5 mm,
  clipped at the edge. A bloc whose **top-left leaves the sheet is removed** —
  on a drag and when the paper shrinks (an **accepted risk**, decision 378,
  mitigated by the single undo entry).
- **The unused area lists `printOn: 'none'`** and nothing else; screen
  visibility is not its business. A drop near a grid sheet's edge takes that
  panel with `printOn: 'first-page'`. « Retirer du papier » and a drag to the
  tray are one store action.

### Colour and honesty

- The sheets render **light always**, honouring the document's `background`,
  never the reader's theme. `print-color-adjust: exact` is set, and **every box
  carries a 1 px border** so a colourless print still parses — recorded as
  **provisional** at Julien's own request.
- **PDF is the browser's dialog.** One entry, and one line in the aperçu saying
  so.
- **In Lecture the sheets show and print and every control is disabled**, with
  the padlock's reason in the tooltip.

## Testing Decisions

A good test here drives the print geometry — never the sheets' markup. The
questions whose wrong answers cost paper are all arithmetic: how many sheets,
which Days on each, what scale, where a cut falls, where a bloc lands. The
sheets' DOM and the side panel are judged in a browser, as `chrome/` always is.

- **The print geometry** — the four scale states, each deriving the right
  multiplier and the right sheet count; the legibility floor's warning; a camp
  that fits one sheet and one that needs 4 × 2; the fill producing **unequal**
  day counts per sheet when Days hide different numbers of Tracks; a cut never
  falling inside a Day; a row cut at a row boundary with a straddling activity
  present on both sheets; the three axis repetitions and the two band
  repetitions appearing on the right sheets; the down-then-over order; an
  annexe position snapped to 5 mm, clamped at the edge, and removed when its
  top-left leaves the sheet. Prior art: `board/layout.ts`'s tests and the ruban
  slice's fold arithmetic — pure fixtures in, plain data out.
- **The model** — `paper` and every new `view` field surviving a round trip and
  reading as its default when absent; a file written before this slice opening
  unchanged; **no version bump**; the paper change plus its removals as one
  mutation. Prior art: `view.test.ts`, `format-doc.test.ts`.
- **The menus as data** — the five targets' items, the bloc's three-value radio
  and the band's and axis's marks. Prior art: `menu.test.ts`.
- **The command table** — « Mise en page… » gone, the big button live, the five
  small controls present, and the shortcut sheet still consistent. Prior art:
  the `commands` tests.
- **The store** — the aperçu's mode, one undo entry per act, the paper change
  and its removals undone together, and every control inert in Lecture. Prior
  art: `menu-store.test.ts`, `tracks-dialog.test.ts`.
- **A browser pass by hand, and this slice's is unusually load-bearing**:
  an actual print to paper or to PDF at each paper size, in both orientations;
  the four fit states; a 4 × 2 camp assembled from its sheets to check the
  repeats line up; margins at the floor; the annexe laid out and a paper size
  changed under it; colours present with « background graphics » off; a dark
  theme printing light; Lecture's disabled controls. **Reading the sheets on
  screen is not trying it** — the only test of a print is a print.

The sample camp in `dev/` gains a Day that hides a Track (so the unequal fill is
visible), a note long enough to need the annexe, and a `paper` declaring A4
landscape — every name invented, as the repo requires.

Before any ticket is done: four typecheck projects, the tests, the build, and a
real printout.

## Out of Scope

- **A client-side PDF writer.** The browser's dialog, by decision 382.
- **A « feuilles à assembler » poster mode** (furniture dropped, inner margins
  at the floor). Designed and declined: « the sheet can be cut » (362).
- **A durable answer to the colourless print.** The 1 px border is provisional
  by Julien's own words (381).
- **Per-sheet pinning of blocs.** Placement is a panel or the annexe, never a
  sheet index (376).
- **More than one annexe sheet**, and any auto-flow onto a second.
- **Proportional re-fitting of annexe positions when the paper changes.**
  Millimetres were chosen deliberately, and orphaned blocs are removed (378).
- **Fit modes that scale the axes differently.** The scale is one font-size
  multiplier, as it has been since notes 241.
- **The browser's own header and footer.** Not controllable; said in one line.
- **The activity library, past-midnight limits, cross-document paste, phone
  mode, collaboration, the template flow, the updater.**

## Further Notes

**This slice retires a promise.** `architecture.md` §6 has described Bento's
print design — a hidden iframe and a separate print document — since the repo
was forked. Decision 352 chooses neither that nor the live DOM, and §6 must be
**rewritten**, not footnoted: a later reader who finds it intact will build the
iframe.

**The one accepted risk** is decision 378: changing the paper size removes the
annexe blocs it orphans. It was raised as silent data loss triggered by a
dropdown and reaffirmed. The mitigation — the paper change and its removals in a
single undo entry — is therefore **load-bearing**, not a nicety, and belongs in
a test rather than in a comment.

**Two scales will be confused unless they stay apart**, which is why their
positions are specified: « échelle des jours » at the top with the page
controls, the screen zoom at the bottom right where the board's has always been.
The app has already taught that « bottom right is my screen, not my document »;
this slice is the first place that habit pays.

**What this slice finally puts on paper** was built by two earlier slices *for*
the paper and has never been printed: the responsibles bloc's activity counts
(editors 329) and the four cells of the prefix/numbering table (editors 347).
Both belong in the browser pass, because this is the first time either can be
checked where it was meant to be read.
