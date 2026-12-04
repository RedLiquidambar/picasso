# 05: Le garde-fou devient une question d'identité

**What to build:** people duplicate files in their file manager — that is how a
camp's planning has always been copied — and the app has to cope with two files
claiming one identity. So the question in front of Édition stops being « this file
or a copy? » and becomes the one that matters: **is this the same planning, or a
new one?**

It fires exactly when it fires today: this machine has never edited this document,
or has not edited it for 21 days. Under three weeks, no question at all. What
changes is what it asks:

> **Ce planning a-t-il déjà été modifié ici ?**
> *Ce fichier n'a jamais été modifié sur cet ordinateur.* (or « …n'a pas été modifié ici depuis huit mois. »)
>
> **[ Continuer ce planning ]** — modifier le planning tel qu'il est, en gardant son historique.
> **[ C'est un nouveau planning ]** — ce fichier devient un planning distinct, à partir du contenu actuel. **En enregistrant, vous remplacerez ce fichier.** *(+ a title field, pre-filled with the « (copie) » suffix)*
> **[ En faire une copie ]** — garder ce fichier intact et travailler dans un nouveau fichier, que vous choisirez en enregistrant.
> **[ Annuler ]**

« Continuer » is today's « modifier ce fichier ». « En faire une copie » is today's
armed path, unchanged: the next save forces the picker and mints the identity.
« C'est un nouveau planning » is the new one: a **new `docId` in place**, no file
picked, no `collab`, the title taken from the dialog's field — and the next ordinary
save rewrites the file that was opened.

**This branch is an accepted risk, and the wording is the mitigation.** It is right
for the file that is already a disk copy, and destructive on an original: the
consequence is written in that button's own description with « remplacerez »
emphasised, the two safe branches say what they protect, « En faire une copie »
stands beside it, and nothing reaches the disk before an explicit save. The old
identity's history is **left alone** — its entries stay under the old `docId`, so
the original file, wherever it is, keeps its timeline — and the new identity opens
an empty one.

**Blocked by:** 02 (identity minting and the `collab` rule).

**Status:** done

- [x] The dialog fires on exactly the same condition as today, and never under three weeks
- [x] One dialog serves both cases, and its subtitle says which one it is (never edited here / not since a long time)
- [x] « Continuer ce planning » keeps the identity, the history and the file, and enters Édition
- [x] « C'est un nouveau planning » mints a new `docId` in place, takes the title from the dialog's field, drops `collab`, and enters Édition without picking a file
- [x] After that branch, an ordinary save rewrites the file that was opened
- [x] The destructive consequence is on that button, with « remplacerez » emphasised
- [x] « En faire une copie » behaves as today: the file stays intact and the next save picks a new one and mints the identity
- [x] Annuler leaves the mode, the document and the dirty state exactly as they were
- [x] The old `docId`'s history entries are not deleted, and the new identity starts with an empty history
- [x] The 21-day memory is recorded for the identity that ends up being edited, so the question does not come back next week
- [x] The pure parts (the trigger, the identity minting) are covered black-box; the dialog is tried in a browser

## Comments

Built in the worktree `.worktrees/gate`, branch `slice11/identity-gate`. The
pure half is in `picasso/src/gate.ts` beside the trigger that was already
there; the dialog and the three branches are in `main.ts`'s gate region
(`startEditing`, `gateSubtitle`, `gateChoice`, `requestEdit`, `answerGate`,
`becomeNewPlanning`, `askCopyTitle`) and nowhere else — plus two import lines,
the French block of `locale-fr.ts` and a block of `style.css`. `run()` needed
**no change at all**: once this session's `docId` is the minted one and
`armed` is false, its « every other save keeps the identity this session has »
line already rewrites the file that was opened.

### The exact wording shipped

> **Ce planning a-t-il déjà été modifié ici ?**
> *Ce fichier n'a jamais été modifié sur cet ordinateur.* — or *Ce fichier n'a
> pas été modifié ici depuis {n} semaines. / depuis {n} mois. / depuis un an. /
> depuis {n} ans.*
>
> **[ Continuer ce planning ]**
> Modifier le planning tel qu'il est, en gardant son historique.
>
> **[ C'est un nouveau planning ]**
> Ce fichier devient un planning distinct, à partir du contenu actuel. En
> enregistrant, vous **remplacerez** ce fichier.
> *Titre du nouveau planning* [ Camp … (copie) ]
>
> **[ En faire une copie ]**
> Garder ce fichier intact et travailler dans un nouveau fichier, que vous
> choisirez en enregistrant.
>
> **[ Annuler ]**

« remplacerez » is a `**…**` run in the catalogue key itself, which the dialog
turns into `<strong>` (and the stylesheet colours `--alarm`): the sentence stays
one key, so a translator decides which word carries the weight, and a test pins
that the run exists and holds `remplacerez` in French and `replace` in English.
After the branch is taken, a transient message repeats the consequence: « Ce
fichier est maintenant un planning distinct — l'enregistrer le remplacera. »

### Decisions where the ticket left room

- **The subtitle names an age, in a unit a leader would use.** `gateReason`
  returns `{ kind: 'never' }` or `{ kind: 'stale', unit, count }` — weeks up to
  two months, then months up to a year, then years — and the shell picks one of
  seven keys. « depuis huit mois » is what says *last year's camp*; « depuis 243
  jours » is a measurement. The question never fires under three weeks, so the
  smallest answer it can give is « depuis trois semaines ».
- **The three answers are a pure table**, `gateOutcome(answer) → { edit,
  reidentify, arm, remember }`, so what each branch commits the session to can
  be read by a test where no test can read a button. `startEditing` now takes
  that outcome instead of a `copy` boolean, which is what makes `remember`
  load-bearing: only the armed copy stamps nothing (its identity does not exist
  yet).
- **« C'est un nouveau planning » is one `store.restoreDoc`** of
  `copyPlanningFrom(doc, { title, startDate: doc.startDate })` — ticket 02's
  function, called and not changed. One undoable step, left dirty: nothing
  reaches the disk before an explicit save. **Ctrl+Z gives the old title back
  but not the old identity** — undo moves content and never identity, as in
  `store.ts` and `history.ts` — which is why the session's `docId`, the gate's
  memory and the history are pointed at the new identity in the same breath.
- **« Continuer ce planning » now disarms a copy** that was armed earlier and
  left in Lecture. It promises *this* file; leaving `armed` set would have had
  the next save ask for another one. The old dialog had the same hole and
  nobody had walked into it.
- **« En faire une copie » keeps its own naming dialog** (`askCopyTitle`,
  « Nommer la copie »), unchanged, as the ticket asked. So a leader taking that
  branch is asked for a title twice over — once in the field they did not use
  and once in that dialog. Sharing the gate's field with it would be a two-line
  change if Julien reads that as noise.
- **An empty title field falls back to the planning's current title** rather
  than refusing: the branch is about identity, not about naming, and a blank
  title is not a thing the model accepts.
- The gate's old keys (« Modifier ce fichier ? », its paragraph, « Modifier ce
  fichier ») were **removed** from the catalogue: nothing reads them any more.
- The keyboard: the dialog opens with **« Continuer ce planning » focused**, so
  a return pressed out of habit replaces nothing; Enter in the title field takes
  the branch that field belongs to; Escape and the backdrop are Annuler.

### What only a browser can confirm

- The dialog itself: the three blocks, the button-then-description layout, the
  bold « remplacerez » in both themes, the title field inside the second block,
  the focus on « Continuer », Enter in the field, Escape as Annuler.
- The trigger in the flesh: a file never edited here (the « jamais » subtitle),
  and one whose `picasso-edited-<docId>` is set far back (the « depuis … »
  subtitle, at a few ages).
- « Continuer ce planning »: Édition, the title unchanged, the History panel
  still showing this document's entries, a save that rewrites the file in place.
- « C'est un nouveau planning »: the title in the first row changes, the state
  reads « Non enregistré » (not « Copie — non enregistrée »), the History panel
  is empty, the transient message appears, **the next Ctrl+S rewrites the file
  that was opened with no picker**, and reopening that file afterwards asks
  nothing. Then: Ctrl+Z gives the old title back; reopening the *original* copy
  of the file elsewhere still finds its own history.
- « En faire une copie »: unchanged from before — the bar says « Copie — non
  enregistrée » and the next save opens the picker.
- Annuler and Escape: still in Lecture, the title untouched, nothing dirty.

### For the collaboration slice

- **A minted identity drops `collab`, and there is exactly one place that does
  it: `copyPlanningFrom` / `newPlanningFrom` in `model/seed.ts`** (ticket 02).
  This branch mints by calling it, so the room and its keys are gone before the
  document reaches the store — `main.ts` has no `collab` line of its own. The
  armed-copy path still mints at save time with `crypto.randomUUID()` in
  `run()`, which does **not** drop `collab`: when sync exists, that line is the
  one to look at.
- **One gap, named**: between « c'est un nouveau planning » and the first save,
  the live head is written under the new identity while the file on disk still
  carries the old one — so a crash in that window leaves that work in a timeline
  no file points at. Writing it under the *old* identity instead would
  contaminate the original file's timeline, which notes 407 forbids. The first
  save closes the window.
- `history.open(minted)` is what gives the new identity its empty timeline; it
  also cancels the live-head write the restore had just scheduled under the old
  id, so the write is asked for again under the new one.

### Verification

`npm run typecheck` (four projects) clean; `npm test` **1090/1090** (1082 on the
branch's base, 8 new in `tests/gate.test.ts`); `npm run build` fine
(353.2 kB). The new tests pin: the four answers' outcomes; that only the copy
arms and only the copy remembers nothing; the subtitle's unit at 21, 40, 55, 56,
243, 364, 365 and 700 days; junk in storage reading as « never »; the minting
(a new uuid `docId`, `collab` gone, the title from the field, the camp kept, the
source untouched); the 21-day memory written for the minted identity only, with
the file's own identity still asking; and — against a real `createHistory` with
an in-memory storage and a still clock — that re-identifying leaves the old
`docId`'s entries byte-identical, opens an empty timeline, writes what follows
under the new id, and that no entry of either carries `collab`.
