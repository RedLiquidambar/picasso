# Picasso — project status and working guide

This file is the entry point for picking work back up on this repo,
for you (Claude Code) as much as for Julien. Read it before any
non-trivial change.

## What this repo is, today

Picasso is an editor for scout camp schedules — a « picasso », the
activity timetable that's normally done in Excel — in the form of a
single self-contained HTML file, in the spirit of the
[Bento](https://github.com/nyblnet/bento) project this repo comes from.

**The app exists, and it edits.** A `picasso.html` built from this repo
opens a real timetable, reads and validates the planning it carries,
lets you build and rearrange the planning on the board, name its activities
and set their Category, Responsible and Team, and writes itself back to disk.
A file always opens read-only, and entering edit mode asks whether this is the same
planning or a new one when this machine has not edited it for three weeks. In edit
mode you can create, delete, move, copy, resize, select, name, cut and paste
activities, from the pointer, the keyboard or a context menu. It starts a new
planning or a copy from the one on screen, into a file of the leader's choosing, and
**it updates itself** from a signed channel on request — `0.10.0` is published and a
file built from it has made that trip.

- `picasso/` — the app. `src/model/` is the `picasso/planning` document
  model (types, mutations, validation) — pure, and compiled without DOM
  libs so that stays true. `src/board/` computes the board's geometry as
  plain data (`layoutBoard`, in minutes and column indices), reads it
  back the other way (`hit.ts`, `landing.ts`, `navigate.ts`) and paints
  it as HTML. `src/store.ts` owns the editor's state and `src/drag.ts`
  the gesture, both pure; `src/main.ts` is the shell and the board's DOM
  adapter. `dev/` builds a sample camp and serves it for development
  (`npm run dev`). `tests/` covers the pure parts black-box — the model,
  the board's geometry, the store and the gesture. The DOM adapter in
  `main.ts` has no test seam, deliberately: there is no jsdom in the
  runner, and what it does is translate a store's description into nodes.
  It is checked in a browser instead.
- `kernel/` — the app-agnostic technical base carried over from Bento
  almost as-is (see *What was kept* below). TypeScript code, no
  dependencies, no build step.
- `server/sync-worker/` — the Cloudflare Worker relay for end-to-end
  encrypted live collaboration.
- `docs/` — the format as the code produces it, the invariants to
  respect, the decision log, and the target architecture. Where a
  document still describes something unbuilt, it says so.

**The editor's foundation is in** (branch `editor/editing-foundation`,
2026-10-07): edit mode and its toggle, remembered per document and never
in the file; selection with a ring and a column cursor the arrows walk;
a keyboard move (`D`+arrow); a pointer drag between times, Tracks and
Days, with a free clone and a snapped outline; autoscroll at the board's
edges; undo/redo; dirty state and a `beforeunload` guard.

**The second slice is in** (branch `editor/create-resize-select`,
2026-10-18): delete, with the cursor that survives it; resizing on the
top and bottom edges; the whole-day extend (a side edge flips an activity
between a Track and the whole Day); create, by dragging out of empty grid or
`N`; selection of several by Ctrl-click, Shift-click and Shift-arrow; the
lasso (Shift-drag, from anywhere); moving a block, and Ctrl- or `C`-dragging
to copy it. The slice's decisions are the 2026-10-18 entries of
`docs/DECISIONS.md`; the log behind them is
`.scratch/picasso-create-resize-select/notes.md` (decisions 81–139). One
principle runs through it and is worth carrying: **a press commits nothing
the hand has not confirmed by travelling**.

**The third slice is in** (branch `editor/autosave-recovery`, 2026-10-18):
autosave and recovery. A crash no longer costs an afternoon: while work is
unsaved, the newest entry of a per-document history in IndexedDB — the *live
head* — is rewritten two seconds after each change, and the next opening of
the file offers it back (Restore / Discard) when it started from exactly that
file; when someone else has saved the file since, nothing destructive is
offered and the older work waits in the history. The history is one timeline,
thinned by age (5 newest, one per day for 12 days, one per week for 3 weeks),
never written into the file, browsable and restorable from a floating History
panel, and erasable with a button that says what it erases. The decisions are
the 2026-10-18 entries of `docs/DECISIONS.md` that open with « Une seule
chronologie »; the spec and tickets are `.scratch/picasso-autosave-recovery/`.
The kernel's `autosave.ts` was changed in shape on purpose, with no
compatibility layer, because no Picasso file has been distributed yet — that
exception expires at the first release.

**The fourth slice is in** (on `main`, 2026-10-22 to 2026-10-24): the activity
editor, the context menu and the clipboard. A *card* grows out of the selected
box (`Enter`, double-click, or by itself after a create) with the name, a
Responsible, a Category and a Team; each reference row is a search field whose
list opens on typing; a search matching nothing says so and refuses; Escape
closes the list, then abandons; the whole card is one undo entry, a create
folded into it; `Ctrl+Enter` / `Shift+Enter` chain to the next / previous
activity across the whole board in reading order; one card over several
activities writes only what was touched. A right-click opens a context menu
(edit, direct Category / Responsible / Team, cut, copy, paste, whole-day
extend, delete, new activity *here*); cut, copy and paste work inside the
document; `C`+arrow copies. **Five decisions reverse the editing foundation's
log** (Team joins Tab, the list opens on typing, Enter is two-stage, no title
row, the native menu is suppressed in edit mode only) and six more deviate
from the spec as it was written (first match on Tab/Enter reversing the
« unique match only » rule, a non-matching Responsible or Team created on
Enter, a Responsible of up to three letters is initials, a mouse-pickable
list, whole-board chaining, ticket 06 needing no source change) —
all named in `docs/DECISIONS.md`, the 2026-10-22 entry « La fiche d'activité »
and the 2026-10-24 menu entry. The log behind them is
`.scratch/picasso-activity-editor/notes.md` (decisions 140–200); the
throwaway prototype and its 62 checks stay in that tree as the record of what
was judged by hand (two passes, 2026-10-22). The card's adapter in `main.ts`
needs the same browser pass as any other change to it.

**The fifth slice is in** (on `main`, 2026-10-25 to 2026-10-26): what an
activity says. An Activity holds **lists** of Responsibles and Teams
(`responsibleIds`, `teamIds`; format version 2, a pure `upgradePlanning` folds
the old single ids at the file boundary and on history restore). A box shows
them as two blocks — Teams left, Responsibles right-aligned, the Teams hanging
0.7em lower when there is room, each wrapping then ending in « … ». The card's
Responsible and Team become row lists (a row per entry, a ✕, a blank row; Tab
between fields, arrows within); the context menu's two submenus toggle with a
three-state mark and **stay open**, a run of ticks being one undo entry. One
principle: **the card says what an Activity IS; the menu adds and removes.**
The decisions are the 2026-10-26 entry of `docs/DECISIONS.md` — read its
« Écarts » section, where the box's arrangement differs from the log — and the
log behind them is `.scratch/picasso-activity-says/notes.md` (decisions
201–221). A light/dark button joined the bar on the way.

**The sixth slice is in** (on `main`, 2026-10-27 to 2026-10-30): the grid's
shape and the time axis. The document now carries three optional sizes — a
Track's `width` and the view's `axisWidth` (character widths, `ch`) and
`rowHeight` (`em`, shown in points) — and `grid.slotMinutes` is **both the row
span and the snap step** (one of 10, 15, 20, 30, 60 minutes from the menu).
The board zooms from 20% to 300% by **one font-size multiplier** (a strip under
the board, remembered on this machine, never in the file); the painter emits
rows and no pixels. The gesture metrics are **measured off the rendered board**
(`columnEdges`, in both axes), a move lands where its **subject box's centre**
is, the whole-day flip is 34px, and a column's edge is pulled by a grip on the
header (a new `'width'` gesture, guide line, one undo entry). A right-click on
the hours or anywhere on the header opens the shape menu (the header's x picks
the Track). **Two decisions of 2026-10-07 are reversed** (the snap step split
from the line density, and the display sizes in `localStorage`) — read the
2026-10-30 entry of `docs/DECISIONS.md` (its « Écarts » section especially);
the log behind it is `.scratch/picasso-grid-shape/notes.md` (decisions
222–245).

**The seventh slice is in** (on `main`, 2026-11-02 to 2026-11-04): the header,
the last of the three slices of the scoping session of 2026-10-24 — all three
are now closed. The band is a subgrid that owns its rows (still `nowrap`), and
it has events. A **cell is typed in place** (a Day or Track field's value, a
Track's name; a Responsible or Team through the card's own search, its list on
the page; Tab along the row, one undo entry per cell — `src/cell.ts`). A
**right-click on the corner** declares rows (« champ journalier », « champ de
piste ») and renames, retypes (values dropped, counted), moves and removes them;
a **right-click on the band** carries the column's width, which Tracks a Day
shows (the list stays open; a Day keeps at least one; the hatched marker says
« +N »), adding and deleting a Day at the ends only, the date format and
« Modifier les pistes », a modal **Tracks dialog** with OK / Cancel (one undo
entry for the visit, the board repainting once on close). Adding a Day at the
front moves `startDate` back so every Day keeps its date. **Phantom Days** sit
at both ends in edit mode — in a field of their own, never in `columns`, never
read by `measure`: that is the slice's one cross-slice hazard, written down in
`docs/DECISIONS.md`'s 2026-11-04 entry (read its « Écarts », which records
several amendments from Julien's hand-trials, among them a reversal of the
render slice's single-Track rule). The log is `.scratch/picasso-header/notes.md`
(decisions 246–270); no file format changed. Julien tried tickets 02–06 by
hand; ticket 07's browser pass (drag, resize, create and lasso with a phantom
on screen, at 100% and 300%) is still to do.

**The eighth slice is in** (on `main`, 2026-11-10 to 2026-11-13): the ruban
and the shell. A first row (title, a Lecture ⇄ Édition slider, the saved state,
undo / redo / save) and a **ruban** of six groups read from one command table
(`commands.ts`; folds from the right by measured width); a **message area** at
the top right in place of any row of the page; **Général** (the start date, the
camp's hours, the number of days, planning fields typed in the À propos bloc);
**panels and blocs** — a *panel* is an area around the board, a *bloc* is what
sits in it, and the two words were swapped for three rounds of the design
session, so `CONTEXT.md` now fixes them; a **Blocks** checklist and a layout
arranged **in place** in Édition (no mode: a bloc's title is dragged, its ✕ hides
it, a panel's inner edge is a grip; one undo entry per drop, toggle or resize); a **Notes** bloc rendered by a pure markdown
subset (a tree of data, never HTML); **Aide** (a generated shortcut sheet, a
dead Aide button — live since the twelfth slice, where it opens the site —
and a live À propos); named type and density scales; and a floating
zoom box. A file now **always opens in Lecture**; entering Édition asks a
question when this computer has not edited the document for 21 days. The
decisions are the 2026-11-13 entries of `docs/DECISIONS.md` (read its « Écarts »:
the empty-bloc rule on screen and the blocs' default places are reversed, the
opening mode is half-reversed, and `place`-implies-orientation was proposed for
reversal and survived); the log is `.scratch/picasso-ruban/notes.md` (decisions
271–325). No file format version changed. The browser pass of the whole slice is
Julien's; the adapter in `main.ts` (drag, grips, notes focus, gate) is not
testable without a browser.

**The ninth slice is in** (on `main`, 2026-11-15): the three dedicated editors.
« Responsables… », « Catégories… » and « Teams… » (the ruban's Activité group,
the legend and responsibles blocs' pencils, the card's three `↗`, which commit
and close the card first) open a modal list edited **where it stands**: every
cell a field, a blank row at the end of each section to create, a ✕ and arrows
under the pointer, a small « a ⇄ z » to sort the document itself, a ghost with
the row's name flying with the pointer. One generic dialog (`chrome/list-dialog.ts`,
a `ListKind` per list in `list-kinds.ts`), one undo entry per visit, one repaint
at closure. **A drag that rests 0.5 s on another row of its list merges into
it**, with no confirmation — a transient message is the whole mitigation; a
person dropped on a team of responsibles joins it; the pure arithmetic is
`board/list-drop.ts`. The Responsables are a table, people above and teams
below, each scrolling under its header; the Catégories carry their prefix (five
characters at most, shown in the swatch, **independent of the numbering** — it
reverses the old suppression) and a form that never changes height; the counts
(`view.responsibleCounts`, off by default) print on the responsibles bloc.
**`Responsible.isTeam`** — the flag, not the members — reverses the 2026-09-26
rule; no format version moved. The decisions are the 2026-11-15 entries of
`docs/DECISIONS.md`, headed by the « Écarts » entry that names the reversals and
the accepted risk; the log is `.scratch/picasso-editors/notes.md` (decisions
326–351).

**The tenth slice is in** (on `main`, 2026-11-20): print and PDF. A leader opens
« Aperçu et impression… » (or the Print button of the first row) and the board and its
panels give way to **sheets**, the ruban and the first row staying: **the aperçu *is* the print surface** — one
painter (`board/paint-sheets.ts`) fed by `layoutBoard`'s data and by **one new pure
module, `board/print.ts`** (scale, `planSheets`, `sliceLayout`; columns, minutes and
millimetres, never pixels), shown on screen and printed in place with `@media print`.
`architecture.md` §6 was **rewritten**: Bento's hidden iframe is not built and is only
the reserve plan. The paper travels in the file — `view.paper`, `view.print`,
`blocks.<bloc>.paperPlace`, no format version moved. Two fit icons make four scale
states; a sheet is filled with as many whole Days as its width takes; cuts fall only
between Days and at row boundaries, an activity on a cut is on both sheets; the band
repeats down and the axis across, as chosen. The blocs print in **paper panels of their own**
(placed, sized by a pulled edge, on every sheet or the first — a panel kept for the first
sheet keeps its room on all, so nothing is shifted); a *Non imprimé* tray; one **annexe**
sheet where blocs stand in whole millimetres on a 5 mm grid. The running header and
footer are six fields, each with its own type, edited where they stand. **One accepted risk,
named as such:** a paper change removes the annexe blocs it orphans — one mutation, one
undo entry, pinned by a test. The decisions are the 2026-11-20 entry of `docs/DECISIONS.md`
(read its « Écarts »); the log is `.scratch/picasso-print/notes.md` (decisions 352–383).
**The whole-slice print pass was run by Julien by hand (2026-11-20) and he was satisfied** — real printouts, the four fit states, the annexe under a paper change, the counts and the prefix table on paper.

**The eleventh slice is in** (on `main`, 2026-11-25 to 2026-11-26): the annotations. What was
the « Texte » Category is now an **Annotation** — free text with no box, drawn above the
activities and taking no lane — in a list of its own (`annotations`, **format version 3**; a
pure `upgradePlanning` turns the old « Texte » activities into annotations and drops that
Category). It moves, copies, resizes, flips to the whole Day, is cut, pasted, deleted, lassoed
and walked to with the arrows like an activity; `T` makes one from the selected activity, a drag
**from right to left** on empty grid makes one (left to right still makes an activity), and
« Texte → annotation » is an alias in the Category lists. Its card is a text field and three
alignments; `Ctrl+Enter` / `Ctrl+Shift+Enter` chain between the cards of both kinds and
**`Shift+Enter` no longer chains in the activity card**; one card edits several annotations,
writing only what was touched. The decisions are the 2026-11-26 entry of `docs/DECISIONS.md`
(read its « Écarts »); the spec and tickets are `.scratch/picasso-annotations/`. **The browser
pass of the whole slice was run by Julien (2026-11-26) and everything was fine**; the DOM adapter in
`main.ts` (handles on a note, the drag clone, the card, the dotted outline) is still not testable
without a browser.

**The twelfth slice is in** (on `main`, 2026-12-01 to 2026-12-13): a new picasso, the
document's identity, and « Mettre à jour » — **and the first signed release is published**
(`0.10.0`, on GitHub Pages, 2026-12-13; a `0.9.0` file on a disk updated itself from the
published channel with its planning, history and identity intact). Fichier has four
commands: **« Nouveau picasso… »** and **« Éditer une copie… »** both ask one dialog
(title, start date, Days for the first, five unticked carry-over boxes / one « vider le
planning » box), write a file of their own and **turn this window into that planning** —
clean, in Édition, with no identity question about a document it just minted; and
**« Enregistrer sous… » is gone**, because a save that keeps the identity gives two files
one `docId`. The 21-day guard stopped asking « this file or a copy? » and asks **is this
the same planning, or a new one?** — three first-person buttons, the middle one
re-identifying the open file (and **replacing it at the next save**: the slice's one
accepted risk). « Mettre à jour… » lives in **Aide**, checks at launch (off in À propos),
offers *Mettre à jour · Plus tard · Nouveautés*, writes a rollback copy beside your file,
rewrites the file and reloads; a build that opens a file written by a newer Picasso says
so in a notice that does not fade. One version in the file at last (`package.json` →
`__PICASSO_VERSION__` → `configureApp`) — the kernel had been comparing against `'0.0.0'`
and **would have accepted any manifest at all**. A Français · English picker joined À
propos — **and Deutsch joined it on 2026-12-19** (Julien tried it by hand the
same day and found nothing wrong). The catalogues then became **one table**,
`picasso/src/locale.ts`: the English sentence is the row's key and each
language is a column, so a new language costs only its own words — **Italiano
joined on 2027-01-01** and cost 15.7 kB where the German, under the old
per-language catalogues, had cost 29.6. Read that
file's header before adding one, and `docs/DECISIONS.md`'s three entries on
the subject (« L'allemand » and « Une table », 2026-12-19, « L'italien »,
2027-01-01). The German is in Swiss spelling
(« ss », never « ß »), the Italian spaces nothing the French spaces
(«{name}», « pista? », « {percent}% »), a test holds each of those, and the
domain's words in all three languages are fixed in that header — in Italian,
planning → programma, Track → pista, Team → squadra (a team of leaders is a
« team di responsabili », so the two never blur). Julien ran its browser pass
by hand on 2027-01-01 and found nothing wrong.
`picasso/tests/locale.test.ts` holds every declared column to full coverage,
and the kernel's key-once path — never called until now — got its first tests
in `kernel/src/i18n.test.ts`. The factory is `scripts/keygen.mjs`, `scripts/release.mjs` (assembles and
**stops**) and `site/`. **Signing moved to ECDSA P-384 / SHA-384** after the NSA advisory
of 2026-12-02, and **Bento's inherited key is gone from the kernel** — a build handed no
`publicKeyJwk` now verifies nothing at all. The decisions are the 2026-12-13 entry of
`docs/DECISIONS.md` (**read its « Écarts »**: five reversals, four amendments from
Julien's hand-trials, and the accepted risk in its own paragraph); the log is
`.scratch/picasso-new-and-update/notes.md` (decisions 384–422). No format version moved.

**The thirteenth slice is in** (on `main`, 2026-12-14 to 2026-12-19): live synchronisation —
several leaders on the SAME file, tickets 01–10 of `.scratch/picasso-sync/`. Opening a picasso
joins, by itself, a room only its own `docId` can name (`src/sync/room.ts`: name and key are two
hashes of it, name prefixed `d`), on **Picasso's own relay** (`server/sync-worker/`, Cloudflare Worker
+ Durable Objects, deployed 2026-12-19 on the account's `workers.dev` address; a custom domain comes
later; encrypted journal kept 24 h after the last connection, five anonymous daily counters, logging
off; `docs/RELEASING.md`). Presence first: nothing is applied before the
leader agrees (a single dialog, `src/sync/offer.ts` / `offering.ts`); accepting adopts the room and
puts the old version in the history, declining makes a copy. The adapter (`src/sync/replica.ts`) shows
the kernel's engine a **mirror** of the planning on the wire (`wire.ts`) and puts every remote batch in
the store as a NEW state, never an undo entry; `repair.ts` makes the merge valid; undo is **rebased**
(`rebase.ts`) so Ctrl+Z undoes only your own work; `dirty` is now computed by content; the board
shows who is where (rings, bubbles, badges at the right of the first row). The decisions are the
2026-12-14 to 2026-12-19 entries of `docs/DECISIONS.md` (decisions 423–540; read their « Écarts »),
and the design points of `docs/collab-design.md` are marked resolved with pointers. **Browser passes
by Julien so far:** two tabs, then two browsers on a local relay; the deployed relay's trial on two
machines, the drop and return, and the 24-hour catch-up are still to be run by hand.
**While no custom domain exists, every file distributed carries the `workers.dev` address.**

**Verified by hand.** The store and the gesture are covered by tests; the
DOM adapter in `main.ts` is not and never will be (no jsdom), so it was tried
in a browser, ticket by ticket, by Julien (2026-10-18) — everything worked,
and so did the third slice's banner, notice, panel and erase dialog (the same
day). The history controller (`history.ts`) *is* tested, black-box, with a fake
storage and clock. A change to the adapter needs the same browser pass:
`npm run dev`.

**The next steps.** In order: the custom domain for the relay (replace the one line in
`src/sync/room.ts`), then **the activity library** (and its own
Categories — its entries are only *deleted* with a Category today), **past-midnight
limits** (its own model and geometry slice, a format bump), **cross-document paste**,
and phone mode. The « start a new planning from this one » flow and « Mettre à jour »
are built and published (twelfth slice). A durable answer to the colourless print (the 1 px box
border is provisional by Julien's own words) belongs to whoever next prints on a
black-and-white machine. The trees under `.scratch/` have the decision logs and
their "Decided now, built later" tables: most of the above is already *designed*
there, which is what a slice should read before re-deciding it.

The two questions this file used to flag as open are **settled** and
recorded in `docs/DECISIONS.md` (2026-10-07): edit state lives in
`picasso/src/store.ts` — a succession of document snapshots, never a
document it mutates — and the inverse of `layoutBoard` lives in
`picasso/src/board/hit.ts`, which deliberately does *not* snap: snapping
and clamping live once, together, in `picasso/src/board/landing.ts`.

## What was kept from Bento, and why

Bento solves, for a slides editor, exactly the problems a schedule
editor also needs to solve: a file that saves itself, that updates
itself, that allows multi-person editing without a trusted server.
These mechanisms know nothing about the *content* being edited — so
they were kept as-is in `kernel/`, and everything related to content
(slide model, rendering, editing panels, animations, charts,
presentation) was removed.

| Kept | Role |
|---|---|
| `kernel/src/save.ts` | The modernized TiddlyWiki trick: the file rewrites itself with the updated document (File System Access API, falling back to download). This is the core of the "single file" promise. |
| `kernel/src/autosave.ts` | The local history in IndexedDB: one versions store per app; its newest entry doubles as the crash backup (wired, see the third slice above). |
| `kernel/src/update.ts` | Signed update (ECDSA **P-384 / SHA-384** since 2026-12-06 — see `docs/RELEASING.md`): the file fetches a new version of itself on request, never automatically without the user's knowledge. No key is embedded any more, so a build that is handed none in `configureApp()` verifies nothing. |
| `kernel/src/doc.ts` | The minimal envelope (`docId`, `title`) every document must carry. |
| `kernel/src/app.ts` | Per-application identity (`configureApp`) — useful if Picasso ever has several separately packaged modes/variants. |
| `kernel/src/theme.ts` | Light/dark theme — a reader preference, never document data. |
| `kernel/src/i18n.ts` | Minimal `t()` engine, key = English string, silent fallback. |
| `kernel/src/storage.ts`, `net.ts` | `localStorage` and network access that can't crash the app, and a single choke point for all network access (useful for a future strict offline mode). |
| `kernel/src/sync/*` | The `bento-sync` CRDT engine (per-property LWW + fractional index), the bridge to the store, and the encrypted relay transport. See [docs/collab-design.md](docs/collab-design.md). |
| `server/sync-worker/` | The blind relay (sees only ciphertext) for live sync beyond a single device. |

### What was removed, and why

- **`slides/`, `spaces/`, `dash/`, `type/`** — the Bento applications
  themselves (document model, rendering, editor, panels). Specific to
  their content (slides, notes, spreadsheets, text), none of it is
  transposable as-is — only the *techniques* were extracted into docs
  (see [docs/architecture.md](docs/architecture.md)).
- **`tray/`, `site-src/`, `plugins/`, `.claude-plugin/`** — native
  applications (iOS/Android/browser extension), marketing website,
  Claude Code skill packaged for Bento. Out of scope for a local tool.
- **`server/guestbook-daemon/`** — a feature of Bento's website.
- **`scripts/`** — the entire build/release/i18n/gallery pipeline was
  wired to Bento's multi-app structure (`slides`, `spaces`, `dash`,
  `type`, the `bento.page` site, the guestbook, the browser extension).
  Nothing was reusable as-is without substantial rewriting. The
  *techniques* (document block split compliance, signed manifest, shell
  compression) are documented in
  [docs/architecture.md](docs/architecture.md) and
  [docs/RELEASING.md](docs/RELEASING.md) to be re-implemented once
  `picasso/` exists.
- **`kernel/src/anim.ts`, `charts.ts`** — animation engine and charting
  engine. A schedule doesn't animate morph transitions or display
  charts; dead weight.
- **`kernel/src/returngate.ts`** — logic specific to Bento's hosted web
  demo ("you've already saved from this site, install the
  extension/mobile app"). Picasso doesn't (yet) have that public web
  distribution story.
- **`docs/relay-design.md`, `docs/blob-offload.md`** — designs *proposed,
  never built* at Bento (a generic "vault"-style relay, offloading large
  media outside the CRDT). Out of scope for a schedule, whose data is
  tiny compared to decks with videos.
- **`docs/i18n-packs.md`** — infrastructure for signed, separately
  distributed language packs. Way too much for a likely mono/bilingual
  need; the base `i18n.ts` engine (embedded catalog) is more than enough
  to start.
- **`docs/dash-collab.md`, `docs/spaces-agents.md`, `docs/DECISIONS.md`
  (content)** — specific to other Bento apps, or Bento product
  decisions unrelated to Picasso. `DECISIONS.md` was emptied and kept as
  a blank template (a log to fill in as this project goes).

### Kernel leftovers, still true

- ~~The relay host stays `sync.bento.page`.~~ **Settled on 2026-12-19**: Picasso's own relay is
  deployed (see the thirteenth slice above); the app hands its address to the kernel through
  `configureApp({ syncHost })`, so the kernel's default is never reached.
- ~~The update-signing key is still Bento's.~~ **Settled on 2026-12-13**: the
  kernel embeds **no** key any more (Bento's went with the move to P-384), and
  Picasso's own public JWK is handed to `configureApp()` in
  `picasso/src/main.ts`, pinned by `picasso/tests/release-key.test.ts` against
  the signature of the first published release. A build handed none verifies
  nothing. The private half is Julien's, lives outside this repository, never
  goes near a CI, and is **never rotated** — rotating it orphans every file
  already distributed. An agent does not run `scripts/release.mjs` with it and
  does not publish what it assembles (`docs/PARALLEL-WORK.md` §6).
- **Live collaboration is « the same file, live »** and nothing else: merging
  two files that diverged is **off the roadmap** (2026-12-06, decision 385), and
  the kernel's offline machinery (`fork`, `mergeSnapshot`, `heal`, the compacted
  log in `collab.sync`) stays in place and **dormant** — the decision is
  revisable, and throwing away working code for a preference that may change
  would be absurd. The kernel's offline switch is likewise unexposed by any
  interface (decision 394) while `startNetGuard()` still runs. See
  `docs/collab-design.md`'s non-goals.
- **Bento's kernel fixes since the fork were reviewed on 2026-12-01** and four taken
  (`docs/DECISIONS.md`, 2026-12-01 — read its « Écarts » for what was *not* taken and why):
  an edit made while the file is being written stays unsaved (`markSaved(doc, sent)`);
  **a file another program changed is never overwritten** (`FileChangedOnDiskError`, a
  dialog in `main.ts`, to be reconciled with live collaboration — a collaborator's save
  is a *wanted* change); no raw NUL in a saved file; dev overrides read only from a real
  origin (`sharedStorageOrigin`). `AppConfig.publicKeyJwk` is where Picasso's key goes.
  The browser pass of the disk-change dialog is Julien's. **Before the sync slice, read the
  « Avant de brancher » section of `docs/collab-design.md`** (2026-12-02: fifteen points, three
  of which are decisions to take first — undo, the document's shape, what the file shares).
  Already done: history no longer writes `collab` and restores/undo keep the live identity.
- The kernel has no test runner of its own: `kernel/src/*.test.ts` is
  reached by the app's runner and typechecked by `kernel/tsconfig.test.json`,
  which points at the app's dependencies for node's types. A deliberate,
  temporary layering inversion — `.scratch/kernel-save-findings/issues/03`.

## Product philosophy (don't deviate without noting it in DECISIONS.md)

- **One file, forever.** No backend, no account, works from `file://`.
- **Readable data.** The schedule is plain JSON in the file.
- **Local first.** The file works fully with no network and nothing
  depends on one. The one exception, decided 2026-12-14 (DECISIONS.md,
  sync slice, ticket 05): an open picasso joins, by itself, a room only
  its own `docId` can name, on Picasso's relay (encrypted, 24 h, counters
  only) — presence first, nothing applied before the leader agrees. It
  reverses « nothing over the network without explicit action ».
- **The file updates itself**, on request, via a signed channel — never
  a silent automatic update.
- **Phone mode is a consultation mode first.** Editing there is
  deliberately limited (see docs/format.md — not yet detailed).

## How to work here

- **Read `docs/PLATFORM.md`** before any change touching saving, the
  document format, or collaboration — these are the invariants that
  must never break a file a user has already saved.
- **Log non-trivial decisions** in `docs/DECISIONS.md` — especially ones
  that could surprise a later resumption of work (format naming
  choices, phone-mode UX tradeoffs, etc.).
- **`kernel/` is a shared zone**: changes there must stay
  backward-compatible with everything that imports it — `picasso/` today,
  and any future variant (a separately packaged "phone mode", say).
  Serialise kernel work rather than parallelising it, and a kernel need
  found while working on the app is its own small change, merged on its
  own, not folded into the app's branch. See
  [docs/PARALLEL-WORK.md](docs/PARALLEL-WORK.md).
- **Verify before saying it's done**: `npm run typecheck` passes (four
  projects), `npm test` passes, `npm run build` succeeds, and the
  feature was tried in a real browser. `.github/workflows/ci.yml` redoes those
  three on a clean checkout, under node 20, 22 and 26 — it holds no secret and
  publishes nothing, and it is what catches a test that depended on one
  machine or a file forgotten at `git add`; it does not replace the browser
  pass, which no runner can do — `npm run dev` serves the sample
  camp and reloads on change. Reading the code is not trying it. For any
  change in `kernel/src/sync/`, the CRDT convergence sieve must also run
  green (to be reintroduced, see `docs/RELEASING.md`).
- **Invent every name in example data** — sample camps, tests, docs,
  screenshots: people, initials, places, coaches. The Excel picassos at
  the repo root belong to real camps with real leaders; shape examples on
  their structure, and make up whoever fills them.
- **Don't invent features that weren't asked for.** Julien has listed a
  precise scope (program editor, activity library, drag-and-drop,
  edge-resizing, phone mode, PDF export, simultaneous editing). Stay
  within that scope until he asks for more.

## Agent skills

### Issue tracker

Local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: `CONTEXT.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Where to read next

1. [CONTEXT.md](CONTEXT.md) — the domain glossary. Day, Track, Activity,
   common activity, Category, Header field, Day leader, Responsible,
   Team, Phone mode. Use these words; the entries say which synonyms to
   avoid and why.
2. [docs/PLATFORM.md](docs/PLATFORM.md) — the file format invariants.
   Breaking one doesn't break the build, it bricks files already on
   someone's disk.
3. [docs/DECISIONS.md](docs/DECISIONS.md) — append-only log, most
   recently the 2026-12-13 entry of the identity slice (« Enregistrer sous… »
   removed, the guard's question, the channel on Pages, the permanent manifest
   URL, P-384, and the accepted risk of re-identifying an open file), before it
   the 2026-11-26 entry of the annotations (a new object, format 3,
   the « Texte » alias, the right-to-left drag, the card's keys and the
   `Shift+Enter` reversal), before it the 2026-11-20 entry of the print slice (the aperçu as the print
   surface, §6 rewritten, the annexe and its accepted risk), before it the
   2026-11-04 entry of the header slice (cells typed in place, the
   Tracks dialog, hiding per Day, the phantom Day's hazard, Days at the ends),
   before it the 2026-10-18 entries of the third slice (one timeline instead
   of a backup beside versions, the kernel exception, the content-hash rule,
   restore and discard, the thinning, the history that stays on this
   computer), before them those of the second editing slice (a
   gesture's subject, the block that moves as one, the lasso, the copy,
   *the hand decides, not the press*, and the list of what is
   deliberately not done), before them the 2026-10-07 editing-foundation
   entries (hand-rolled gestures instead of Moveable + Selecto, the
   snapshot store, dirty as a stack position, the graded mode invariant,
   held letters over modifiers, the free-clone preview, the non-snapping
   inverse geometry), before them the 2026-09-26 reshape of the document model
   (tracks at planning level, derived dates, numbering strategies,
   header fields) and its four reversals.
4. [docs/format.md](docs/format.md) — the format as the code produces
   it, with a generated example a test keeps honest.
5. [docs/adr/](docs/adr/) — architecture decisions. Currently: why the
   board is HTML and not canvas.
6. [docs/architecture.md](docs/architecture.md) — how the file is built,
   the runtime's modules and what each owns, the gesture as it is
   actually written (§5), and the techniques still only carried over
   from Bento (PDF/print export, §6).
7. [docs/collab-design.md](docs/collab-design.md) — the design of live
   collaboration (implemented in `kernel/src/sync/`, not yet wired to
   the app).
8. [docs/security.md](docs/security.md) — the security posture inherited
   from the collaboration engine and password-based encryption.
9. [AGENTS.md](AGENTS.md) — a short, tool-agnostic contract for any AI
   agent working here.

Past work, with the reasoning that produced it, is in `.scratch/`: the
document-model, board-render, editing-foundation and create-resize-select
trees are finished, as are `picasso-activity-editor`, `picasso-activity-says`, `picasso-grid-shape` and `picasso-header`
(their specs and tickets are worth reading before reopening a decision
they settled), `picasso-board-render/notes.md` is the 42-point log of the
design session behind the first two, and
`picasso-editing-foundation/notes.md` the 80-point log behind the editor —
including what the throwaway prototype in the same tree taught by hand —
and `picasso-create-resize-select/notes.md` decisions 81–139, the second
slice's.
