# 03: « Nouveau picasso… », de bout en bout

**What to build:** the first of the three doors. A leader clicks « Nouveau
picasso… » in the Fichier group and, a few seconds later, is editing a brand-new
planning in a file of their own choosing — without having found a blank picasso
somewhere first, and without losing what was on screen.

The flow, in order: if the open planning has unsaved work, **Enregistrer /
Continuer sans enregistrer / Annuler** (and nothing at all when it is clean); then
a dialog asking the **titre** (pre-filled and selected, so typing replaces it), the
**date de début** (empty — a new camp rarely has its dates settled) and the
**nombre de jours** (pre-filled with the current planning's count), with five
checkboxes **unchecked**: Categories, Responsibles, Teams, field definitions,
Tracks; then the file picker; then **this window becomes the new planning** — clean
because it was just written, in Édition, and with no identity question asked about
a document this window minted thirty seconds ago. The aperçu closes if it was open.

On a browser with no save picker (Firefox, Safari) the new planning still happens:
the file arrives in Downloads, the window switches anyway, and the message area
says « nous recommandons un navigateur Chromium pour une meilleure gestion des
fichiers [en savoir plus] ». That link lands on the help site's « navigateurs »
chapter, which ticket 09 publishes — until then it points at the same URL and 404s,
which is the right failure.

**Blocked by:** 02 (`newPlanningFrom`).

**Status:** done

- [x] « Nouveau picasso… » is wired in the Fichier group and no longer a dead command
- [x] With unsaved work, the three-way question comes first; Annuler leaves everything exactly as it was
- [x] With nothing unsaved, no question is asked
- [x] The dialog asks the title (pre-filled, selected), the start date (empty) and the Day count (pre-filled from the current planning)
- [x] The five import checkboxes are present and unchecked by default, and what they do matches ticket 02's table
- [x] Cancelling the dialog or the file picker changes nothing — the open planning is still the open planning, same identity, same dirty state
- [x] After the file is written, this window shows the new planning, clean, in Édition
- [x] No identity question is asked about the planning just created, now or on a later opening from this machine
- [x] Every later save rewrites the newly chosen file, not the one that was open before
- [x] The aperçu closes when a planning is created
- [x] On a browser with no save picker, the planning is created anyway and the Chromium recommendation is said, with the `[en savoir plus]` link
- [ ] Tried in a browser: `npm run dev`, both with and against a save picker; typecheck, tests and build pass — **typecheck, tests (1093) and build pass; the browser pass is Julien's, listed in the Comments below**

## Comments

Built as two modules beside each other, the way `messages.ts` and
`chrome/messages.ts` already are:

- **`picasso/src/new-planning.ts`** — pure, in the DOM-free project: what the
  dialog asks (`newPlanningForm`, `CARRY_BOXES`), what the typed answer means
  (`readSeed`, which refuses by FIELD so the dialog can put the cursor in it),
  the ticked boxes as the model's flags (`carryOver`) and the planning the
  answer makes (`newPlanningOf`, which is `newPlanningFrom` and nothing else).
- **`picasso/src/chrome/new-planning.ts`** — the flow and its two dialogs, in
  that order: the unsaved question, the form, the picker, the switch. It knows
  nothing about `main.ts` except the eight things in `NewPlanningHost`.
- `picasso/src/save.ts` gained **`writeNewPlanning(doc)`**, and the reason it
  is not `savePlanning(doc, true)` is worth knowing: the kernel's picker offers
  **the name of the file already open** when it is asked to save, so a new
  planning would have been proposed under last year's file name — one confirmed
  overwrite from losing it. So this one passes `suggestedName` from the new
  planning's own title, `purpose: 'copy'` (what a host must be told this is) and
  `keepHandle: true`, which is what makes every later save rewrite the new file.

### What ticket 04 needs to know about the dialog

The dialog is **data in, choice out**, and the copy's defaults are a `SeedForm`:

```ts
// in your own code (chrome/ is where the flow lives, or main.ts)
newPlanning.start({
  form: {
    heading: 'Edit a copy',           // English source strings, worded by t()
    confirm: 'Create…',               // reuse, or your own key
    title: copyTitle(store.doc.title, t('(copy)')),
    startDate: store.doc.startDate ?? '',   // pre-filled: clearing it is a decision
    dayCount: null,                   // null = the dialog does not ask (a copy keeps its Days)
    // no boxesLabel: one box standing alone needs no legend
    boxes: [{ id: 'clear-activities', label: 'Empty the board', checked: false }],
  },
  build: (source, choice) => copyPlanningFrom(source, {
    title: choice.title,
    startDate: choice.startDate,
    clearActivities: choice.ticked.includes('clear-activities'),
  }),
})
```

`start(plan)` is the whole flow — the unsaved question, the dialog, the picker,
the aperçu, the gate's memory and the switch — so ticket 04 writes a form, a
`build` and one `case 'save-as'`-shaped line in `runCommand`, and nothing else.
Three things to know:

- `SeedBoxId` already carries `'clear-activities'` beside the five carry-over
  flags, and `carryOver()` drops it: it is not a flag for `newPlanningFrom`.
- `readSeed` refuses a blank title (`field: 'title'`) and, when the form asks
  for one, a Day count that is not a whole number ≥ 1. It accepts any number of
  days above that: **no upper bound was invented.**
- The `'(copie)'` suffix is `copyTitle` in `gate.ts`, untouched — ticket 05's
  region, so 04 should read it rather than move it.

### `main.ts`, and only these places

1. **The mount block at the end** — `planningView(doc, arrival)` now takes an
   `Opening`: `becomes(doc, greeting?)`, `editing?`, `greeting?`. A local
   `function mount(doc, arrival)` builds the view and replaces `#app`'s
   children, and hands each view a `becomes` that calls `mount` again with
   `editing: true`. That is the whole of « this window becomes the new
   planning ». The error path (`problemPanel`) is unchanged.
2. **`case 'new-planning':`** immediately after `case 'save':`, plus the
   `createNewPlanning({...})` host object just above `runCommand`.
3. Three one-line touches in `planningView`'s head: the signature, the store's
   opening mode (`arrival.editing === true ? 'edit' : 'show'`) and the greeting
   said once the view is assembled. `'new-planning'` joined `WIRED`, which is
   what un-greys the button.

Nothing in `startEditing` / `requestEdit` / `askCopyTitle`, the `docId`/`armed`
declarations, the boot section or the notice wiring was touched. `commands.ts`
needed **no change at all** — but the label is still `'New picasso'` with no
ellipsis, and ticket 04, which rewrites the Fichier group's four lines, should
make it `'New picasso…'` (and add the FR key).

### Decisions where the ticket left room

- **The unsaved question's words** say what is true and no more: « Ce planning a
  des modifications qui ne sont pas dans son fichier. Un nouveau planning va
  prendre sa place à l'écran. » It deliberately does *not* promise that the
  abandoned work waits in the history — the live head is written two seconds
  after a change and that is not a promise to make in a dialog.
- **« Enregistrer » that does not save stops the flow.** The question's Save
  branch awaits the shell's own `run()` and then reads `store.dirty`: a
  cancelled picker, a full disk or the kernel's « the file changed on disk »
  refusal all leave the work unsaved, and the flow bows out rather than replace
  it. The disk-change dialog is then standing where it was raised.
- **The aperçu is closed after the write, before the switch** (« l'aperçu se
  ferme d'abord »), so cancelling the picker leaves the sheets exactly as they
  were. The switch would have taken them with the old view anyway; the call is
  there so the rule is visible.
- **The message is the new window's, not the old one's.** A message area leaves
  the page with the view that owns it, so the Chromium recommendation travels
  as `Opening.greeting` and is said once the new planning is up. `Message.links`
  carries the `[en savoir plus]` href — `BROWSERS_HELP_URL` in `messages.ts`,
  built from `about.ts`'s `SITE_URL` so there is one address to change; it 404s
  until ticket 09 publishes the chapter.
- **The gate is told before the mount** (`rememberEdit` on the new `docId`), so
  there is no instant in which the question could be asked about a document this
  window minted.
- **A planning of zero Days is not offered.** The form's Day count is
  `max(1, days.length)` and the dialog refuses less than one: the model allows
  a planning with no Day, a leader staring at one has nothing on screen.
- `isCalendarDate` was added to the `model.ts` barrel (one word) so `readSeed`
  judges a date with the model's own rule rather than a second regex.
- `src/chrome/new-planning.ts` had to be added to `tsconfig.json`'s exclude
  list, as every shell file is — the DOM-free project said so loudly, which is
  what that list's comment promises.

### What only a browser can confirm

The dialog's DOM, the picker and the window switching documents have no test
seam. For `npm run dev`:

1. **The clean case** — Fichier ▸ « Nouveau picasso » with nothing unsaved: no
   question, the form opens, the title is selected (typing replaces it), the
   date is empty, the days say 4 (the sample camp's count), the five boxes are
   unchecked.
2. **Annuler** at each step — the form's Cancel, Escape on the form, and the
   file picker's own Cancel: the sample camp is still there, same title, same
   identity, same dirty state, same mode, the aperçu still open if it was.
3. **Créer…** — the picker opens with a name made from the title typed (not the
   open file's name), and after it: the new planning on screen, one Day column
   per day asked, empty board, **Édition**, « enregistré » in the first row, no
   identity question. Then Ctrl+Z — the new planning's undo stack is its own
   and empty.
4. **Every later save rewrites the NEW file** — type something, Ctrl+S, and
   check the file on disk (and that the old one is untouched).
5. **The boxes** — tick Catégories + Pistes and check the legend and the Track
   headers arrive, and that the people and the Teams did not.
6. **Unsaved work** — move an activity, then « Nouveau picasso »: the three-way
   question. « Enregistrer » writes the old file and goes on; « Continuer sans
   enregistrer » goes on and the old file is unchanged; « Annuler » stops
   everything. Cancel the save's picker (on a first save) and watch the flow
   stop with the work still unsaved.
7. **The aperçu** — open « Aperçu et impression… », then « Nouveau picasso »:
   the sheets give way to the new planning's board.
8. **A refused name** — clear the title and press Créer: a red line under the
   fields, the dialog stays, the cursor is in the title. Same with 0 days.
9. **No save picker** — Firefox at `http://127.0.0.1:5173`, or Chromium with
   `delete window.showSaveFilePicker` typed in the console first: the planning
   is created anyway, the file lands in the downloads folder, and the message
   area says « nous recommandons un navigateur Chromium… » with
   « En savoir plus » (which 404s, as the ticket says it should).
10. **Later, from the file itself** — save the new planning, close the tab, open
    that file: it opens in Lecture (as every file does) and the slider goes
    straight to Édition with **no identity question**, because this machine
    remembers editing it.

### What I left

- The old view's two document-level listeners (`visibilitychange`, `pagehide`,
  both flushing its history) are **not** unregistered when the window switches
  planning: one pair per switch stays, holding the old store alive and flushing
  the old document's own timeline. Harmless — a different `docId`, and
  flushing abandoned work to its own history is if anything what one would
  want — and removing them means a teardown in `planningView`, which is
  ticket 05's and 07's region this week. Worth doing in the slice's last
  ticket, or the first time a window switches planning more than twice.
- No upper bound on the Day count, and no cap invented in the dialog.

### Après relecture (2026-12-04, à l'intégration)

- **Un écart non déclaré, à déclarer** : `begin()` appelle `store.commitEditor()`
  / `store.commitCell()` *avant* la question sur le travail non enregistré, si
  bien qu'une fiche ou une cellule en cours de frappe est validée (une entrée
  d'annulation, document sali) **même si on annule ensuite**. La case
  « Annuler ne change rien » du ticket est donc vraie de l'identité, du fichier
  et du mode, mais pas d'une frappe en cours. Le commentaire du code le dit ;
  le ticket ne le disait pas. À reprendre si Julien le lit comme une surprise :
  annuler devrait rendre l'entrée d'annulation.
- Le bouton « vider la date » du formulaire ne sert qu'au ticket 04 (la date du
  « nouveau » part vide) — posé d'avance, inoffensif.
- Le commentaire de `noSavePickerMessage` promet de dire *où* le fichier est
  allé ; la phrase ne dit que la recommandation Chromium (le libellé exact de
  l'histoire 16). Le chef sur Firefox n'est toujours pas renvoyé vers ses
  téléchargements.