# The ruban and the shell — design log

Grilling session of 2026-11-08 to 2026-11-13, with Julien. Decisions **271 to
320**, continuing one sequence: 1–80 `.scratch/picasso-editing-foundation/`,
81–139 `.scratch/picasso-create-resize-select/`, 140–200
`.scratch/picasso-activity-editor/`, 201–221 `.scratch/picasso-activity-says/`,
222–245 `.scratch/picasso-grid-shape/`, 246–270 `.scratch/picasso-header/`,
271–320 this tree's.

The scoping session of 2026-10-24 closed with the header. This is the first
slice of the next scoping, which Julien opened by naming four things at once —
the ruban, the app's general appearance, the panels, and the three dedicated
editors — and then merged the first three plus the notes panel into **one**
slice, leaving the editors as the slice after it.

## State of the ground when this session started

- `main.ts` is 2449 lines and the shell is a single `picasso-bar` holding
  title, readout, unsaved, mode toggle, History, theme, Save and status, with
  the zoom strip below the body. Notes 39 said a `chrome/` module would be
  extracted « when the second control arrives ». Eight controls arrived.
- **The blocs are already built.** `board/blocks.ts` projects the document into
  legend / responsibles / metadata entries, `paint.ts` paints them into four
  grid areas around the board, and `view.ts` already carries `show`, `place`
  and `printOn` per bloc. What was missing was every way to drive it.
- `PlanningField` exists with `content?: string`, and `addHeaderField` takes a
  scope of `'day' | 'track' | 'planning'`. The menu's `field-add` action takes
  only the first two.
- **`grid.startTime` / `endTime` are written once by `createPlanning` and never
  again.** No mutation, no menu item, no control. Found during this session.
- Undo and redo are keyboard-only: no button anywhere.
- The updater works and is deliberately unwired, because the signing key is
  still Bento's (2026-09-09).
- `mode.ts` holds the opening-mode precedence rule as « a safety property, not
  a comfort ». This session reverses half of it.

## The decisions

### The ruban itself

271. **An Office-style ribbon, not a menu bar.** The alternative — five
     drop-down titles reusing `menu-ui.ts` wholesale — was costed at roughly a
     quarter and refused: the point of the surface is that a leader *sees*
     what the app can do. A menu that must be opened to be read is the
     context menu again, and that already exists.
272. **Two rows of small buttons, a centred group title above them, and one
     big labelled button per group.** « Thin » was a direction, not a
     measure — Julien's words: *« I said thin to give you a direction. In
     comparison, the actual header is wide, with large police and lots of
     void. »* So the ruban may cost ~64px; what it may not do is waste them.
273. **No ruban-wide collapse yet.** Offered and declined — to be tried
     without first.
274. **Small buttons carry a label too.** Most of the functions are uncommon
     and an icon alone would not explain them. A label is skipped only where
     the icon is unambiguous (save, undo, redo, zoom).
275. **The accordion: groups fold from the right, and the row's order never
     changes.** A click on a title toggles that group either way. The
     dropdown alternative — a folded group opening as a menu panel over the
     content — was Julien's choice against: *« dropdown isn't nice »*. The
     accordion's known hazard (the row reflows under the cursor that clicked
     it) is accepted because only *widths* change and no button ever moves to
     another group or another order.
276. **Which group gives way**: at opening, a fixed priority — Aide,
     Impression, Affichage, Activité, Général, Fichier, folding from the
     right. Within a session, the group whose buttons were used longest ago
     folds. **Forgotten on reload**: a ruban that opens differently each day,
     because of yesterday's clicks, is one no hand learns.
277. **Icons are hand-drawn inline SVG**, one module, monochrome on
     `currentColor`, ~20 glyphs at 16px. No dependency — the file is the
     product — and they theme for free.
278. **One command table feeds the ruban, the context menus and the shortcut
     sheet.** The same discipline notes 40–53 imposed on the bindings: the
     sheet cannot drift from what it documents because it is generated from
     the thing itself. It is also what makes a later surface (a command
     palette, a phone bar) a reader of a table rather than a rewrite.
279. **With labels, six open groups want ~1300–1500px.** Stated so it is not
     a surprise: at 1920 everything is open, at 1366 one or two groups are
     folded at all times. The accordion is what makes that a non-event.

### Mode, and the gate in front of it

280. **Show mode survives — barely, and for a different reason.** Julien's
     first instinct was to abolish it (*« Edition must always be allowed, as
     in excel or word »*), and the cost was measured: 64 references, a
     dedicated `mode.ts`, and `tests/mode.test.ts`, which exists only to hold
     the add-only layout invariant. He then kept both modes with a new rule:
     **a file always opens in Lecture, and a double-click on the planning
     enters Édition.** So the invariant, the test and the graded mode all
     survive untouched; what dies is the *ceremony* of switching.
281. **The reversal that remains**: `openingMode`'s precedence rule. A file no
     longer opens in Édition because this machine last left it there — it
     always opens in Lecture. The per-document memory stops being a mode and
     becomes a **timestamp**: when this computer last edited this document.
282. **A slider « Lecture ⇄ Édition » in the first row**, both words always
     legible. A padlock alone was refused for its ambiguity — does the closed
     padlock mean it *is* locked, or that pressing locks it?
283. **The double-click that enters Édition does nothing else.** It does not
     select the box under it and does not open the card. One gesture arms,
     the next acts — and a double-click on empty grid must work the same way,
     where there is no box to select. Julien will judge it by hand.
284. **The gate.** Entering Édition asks a question when this computer has
     **never** edited this document, or has not edited it for **21 days**:
     « Modifier ce fichier » / « Modifier une copie » / « Annuler ».
285. **« Modifier une copie » arms the next save rather than writing one
     now**, and **asks for a title at once**. Naming a file before you know
     whether you will keep the edit is the wrong order; naming the *document*
     immediately is what makes the state legible — the saved-state text then
     says « copie — non enregistrée ».
286. **A copy mints a new `docId`.** Keeping it would merge two timelines that
     diverge within the hour, which is exactly the failure the autosave
     slice's content-hash rule exists to prevent. The copy starts an empty
     history; the original keeps its own.
287. **A copy must also leave the original's sync session** — recorded here
     for the collaboration slice, which does not exist yet, rather than left
     for it to discover.
288. **No read-only flag in the document.** A travelling « lecture seule
     recommandée » is the one field whose purpose is to annoy a co-leader, and
     `mode.ts` already argued the symmetric case. It stays additive if ever
     wanted.

### The shell's two rows, and where state speaks

289. **Row one**: the title, the mode slider, the saved state in two words with
     a dot, Annuler / Rétablir, Enregistrer, and a dead Imprimer. Row two: the
     ruban. The zoom strip stays at the bottom right.
290. **The title is editable in place** by a click, with `cell.ts`'s session
     rules. It is the one planning-level value with no home — it is also the
     filename and the `<title>`.
291. **Annuler / Rétablir become buttons**, beside Enregistrer, disabled when
     the stack is empty, with the step named in the tooltip. Word, Excel and
     LibreOffice all put them there, and a disabled button is the cheapest
     honest way to say « there is nothing to undo ».
292. **The gesture readout moves to the bottom strip**, beside the zoom, where
     a spreadsheet keeps its status line.
293. **Theme moves into Affichage.** It was proposed as a permanent glyph
     beside the zoom and overruled: it is a setting, and settings are in the
     ruban.
294. **One message channel.** A floating area, top right, in two kinds:
     transient (fades after 5s) and **persistent, with a ✕**, for anything
     that must be read. It **replaces** the save status line. The card's
     ring-and-shake stays — it is attached to the field that refused — and so
     does the board's out-of-bounds notice, which is part of the document
     view.

### Panels and blocs

295. **The vocabulary, corrected mid-session and adopted.** A **panel** is an
     area around the board (haut, bas, gauche, droite). A **bloc** is what sits
     in it (Légende, Responsables, À propos, Notes). The grilling had them
     backwards for three rounds; `CONTEXT.md` gains both entries so it cannot
     happen again.
296. **`place` keeps implying the orientation.** A per-panel `flow` field was
     proposed — three blocs side by side in a left panel — and refused on the
     grounds that in a top or bottom panel the natural arrangement is a row
     whatever the count, and in a left or right panel a column: *« the user is
     expecting to see a column of entry there, not a row »*. The 2026-09-26
     rule stands, **no format change**, and the `board-block-list` /
     `board-block-strip` distinction stays.
297. **A panel has a minimum size, wraps, and scrolls** when what it holds
     still does not fit.
298. **A panel disappears when it holds no bloc — not when a bloc is empty.**
     The existing rule (`boardBlocks` drops a bloc with nothing to list) is
     **reversed for the screen**: every shown bloc shows, empty or not,
     because a bloc you can type into must be visible precisely when it is
     empty, and because a bloc's absence should mean « I moved it », not
     « it had nothing to say ».
299. **On paper the strict rule stays**: an empty bloc is dropped. A blank box
     on a printed picasso reads as a mistake.
300. **New defaults**: À propos **haut**, Responsables **droite**, Légende
     **bas**, Notes hidden (droite when shown). Chosen by Julien against the
     all-at-the-bottom defaults of 2026-09-26.
301. **Visibility and placement stay document data**, and `show` (screen) and
     `printOn` (paper) are **independent**: *« hided at screen doesn't mean not
     appearing on the paper. For edition I can mask a block that I want to
     print later. »* Toggling a bloc is therefore undoable and marks the file
     dirty.
302. **Print placement waits for the print slice.** The paper's `place` and
     `order` can only be designed against sheets, page breaks and a margin
     box — things that slice invents. This slice writes screen fields only;
     the paper ones are additive later.
303. **`order?` per bloc**, additive and optional, with `VIEW_BLOCKS` order as
     the tie-break — so two blocs in one panel have a decided left-to-right.
304. **A grip per panel**, document-owned size, in the spirit of `axisWidth`.
     A notes panel you cannot widen is a notes panel nobody uses, and the drag
     mode is the cheapest moment to add the grip.
305. **« Modifier la disposition » is a drag mode over the blocs** — Julien's
     own Android metaphor: the blocs shrink, each gets a ✕, one is dragged
     into a panel with the same snap-and-phantom language as an activity drag.
     A dialog of place-selectors was costed at a third and refused: placement
     is spatial, and a radio matrix asks a leader to translate « la légende en
     bas à droite » into a form.
306. **One undo entry per drop, toggle or resize**, and no Cancel. A session
     lasts minutes and mixes three kinds of change; one entry for the visit
     would make an accidental resize cost the whole arrangement. This is where
     it differs from the Tracks dialog, which is modal and has OK/Annuler.
307. **The board is never draggable.** It is the centre; the four panels
     surround it.
308. **Floating blocs are abandoned.** Proposed by Julien in the opening
     message, designed (local-only, docked position still printed), then
     dropped by him as not obviously useful. Docked only.
309. **Légende and Responsables are not editable, and say so usefully**: a
     small button beside the title opens their dedicated editor — dead in this
     slice, lit in the next, at the same moment as the card's three inert `↗`.
     In-place renaming there was refused as a second half-editor that would
     have to answer « what happens to the 14 activities using it? » twice.
310. **À propos is typed in place**, with `cell.ts`'s session rules — a
     planning field's value is edited nowhere else, so this is the one way.

### What Général holds

311. **The start date is a dedicated control, not a planning field.**
     `dateOf(day)` derives every column's date from it, so it cannot be
     renamed or removed the way « lieu » or « thème » can. Decision 15's
     « renameable rather than privileged » was about *descriptive* metadata.
312. **Clearing it returns the board to the « day N » form**, said in the
     control, not behind a confirmation.
313. **« Limite horaire »** is the camp's hours — the gap found this session.
     It lives in **both** Général and the hours' context menu, the menu being
     the canonical home as for every other board setting (notes 239).
314. **A narrowing that would put an activity outside the grid is refused**,
     with the floating message, and the control says how many while you type.
     The permissive reading (allow it, let the out-of-bounds notice report it)
     was offered and declined.
315. **The limits are independent of the grid's resolution.** Changing
     `slotMinutes` from 15 to 30 does not move or invalidate them: *« it will
     just shift the grid »*. The consequence is a **short last row**, drawn at
     its true height; it carries no label, because `layout.ts` labels a line
     only on the hour.
316. **Span ≥ 1 hour, ≤ 24 hours.** The upper bound is what forbids
     01:00 → 02:00-next-day: a grid may not show the same clock hour twice.
317. **Past-midnight limits are their own slice.** Julien wants an end up to
     03:00; that is not a bigger number, it is a different model — `validate.ts`
     refuses anything over `24:00`, `minutesOf` tops out at 1440, and an
     activity 23:00 → 01:30 **reverses the 2026-09-09 decision** that an
     activity crossing midnight is entered as two. It touches validation,
     `clock.ts`, `layoutBoard`, `hit.ts`, `landing.ts`, `navigate.ts` and the
     card, and it is a **format version bump**. Burying that inside a shell
     rewrite is how a wrong time reaches a printed picasso. Done on its own it
     also buys the 22:00 → 01:00 veillée as one activity.
318. **The number of days stays + / − at the ends**, with the count named
     (« 9 jours ») and the minus saying which Day it removes and how many
     activities go with it. A typed « 7 » that silently eats Thursday was
     refused.

### Notes, help, and what stays out

319. **One note per planning**, a `notes?: string` at planning level —
     additive and optional, so **no format version bump** (PLATFORM §2). Per-Day
     comments already exist as a `text` Day field.
320. **The markdown subset, and how it is edited.** Raw text in a `textarea`
     while focused, rendered nodes on blur — the behaviour Julien described.
     Headings (3 levels), bold, italic, inline code, bullet and numbered
     lists, checkboxes as glyphs (ticked by editing the text), links, quote,
     horizontal rule, hard line breaks. **No tables, no footnotes, no images,
     and no raw HTML passthrough, ever** — a picasso is a self-writing HTML
     file that travels, and a note rendered through `innerHTML` from a
     document someone else edited is script execution inside a file holding a
     write handle to the disk. ~200 lines, pure, tested in node, no
     dependency. A library plus a sanitiser was costed at 60–120 KB and
     refused. Per-block live preview (the paragraph under the caret raw, the
     rest rendered) was costed at 5–10× and refused; this renderer is what it
     would reuse.
321. **Images are the one plausible future want** (a sketch of the camp site)
     and the one that would need the kernel's blob story, which Bento left
     unbuilt. Easier to say no now than to half-build it.
322. **Aide is a dead button**, destined to become an **external link** to a
     static GitHub page rather than prose in the file. Asked whether a link is
     safe: yes — `rel="noopener noreferrer"`, and from `file://` no referrer is
     sent at all. It is navigation, not a `fetch`, so it does not pass through
     `kernel/src/net.ts`; that module's comment gains a line so a future
     strict-offline audit finds it. **Raccourcis** is generated from the
     command table. **À propos** ships live, with the GitHub link.
323. **No update entry in Fichier.** `kernel/src/update.ts` works and is
     unwired because the signing key is Bento's. A button today would fetch and
     accept a manifest signed by another project. `docs/RELEASING.md` gains a
     line: the ruban gains it the day the Picasso keypair exists.
324. **Deliberately not in the ruban**: couper / copier / coller (the context
     menu and the keyboard own them; a clipboard group would exist to be
     ignored) and the activity card (it opens from the selection).
325. **The visual pass is a tightening, not a redesign.** Keep the colour
     tokens, fix the oversized header band font, define one type and density
     scale, make every icon button one component. A repaint belongs after the
     ruban exists — redesigning the shell twice is the one way to pay twice.

## Decided now, built later

| Later | Carries |
|---|---|
| The three dedicated editors | 309 — the blocs' edit buttons and the card's three `↗` light together |
| Past-midnight limits | 317 — its own model + geometry slice, a format bump, and the 2026-09-09 reversal |
| Print / PDF | 302 — the paper's `place` and `order`; 299's strict empty rule |
| Collaboration | 287 — a copy leaves the sync session |
| The first release | 323 — the ruban gains « Mettre à jour » with the Picasso keypair |
| Phone mode | nothing. Display only, by decision; editing there is a later version |
