# 04: « Éditer une copie… », et la fin de « Enregistrer sous… »

**What to build:** the door that turns last year's camp into this year's. A leader
opens the 2026 picasso, clicks « Éditer une copie… », names it, picks a file, and
is editing a complete duplicate — Activities and all — while the 2026 file sits
untouched on the disk.

The dialog is the one ticket 03 built, with different defaults: the **titre**
pre-filled through the existing « (copie) » suffix helper, the **date de début**
pre-filled with the old one so that clearing it is a decision, and a single
checkbox **« vider les activités »**, unchecked. Then the picker, then this window
switches to the copy — in Édition, clean, with its **own identity**: a new `docId`,
an empty history of its own, and no `collab`. The original file keeps its own
identity, its own history and its own keys.

And the removal that makes this honest: **« Enregistrer sous… » leaves the app.**
It was in the command table and never wired, and a save that keeps the identity
gives two files on a shared drive one `docId` — which the autosave history, the
21-day guard and (next slice) the collaboration room all key on. `PLATFORM.md` §3
already says the `docId` is created once and never regenerated, and that
duplicating as a new planning is the only legitimate way to change it. Fichier
ends at four commands: *Nouveau picasso…*, **Enregistrer**, *Éditer une copie…*,
*Historique…*.

**Blocked by:** 02 (`newPlanningFrom`), 03 (the dialog it shares).

**Status:** done

- [x] « Éditer une copie… » is in the Fichier group and wired
- [x] The copy carries everything, Activities included; « vider les activités » removes only them
- [x] The title is pre-filled with the « (copie) » suffix, and a title that already ends in it is not suffixed twice
- [x] The start date is pre-filled with the source's, and can be cleared
- [x] The copy has a new `docId`, an empty history of its own, and no `collab`
- [x] The original file on disk is byte-unchanged, and its history and identity are untouched
- [x] This window switches to the copy, clean, in Édition, with no identity question
- [x] The unsaved-work question and the aperçu rule behave as in ticket 03
- [x] `save-as` is gone from the command table, the action union and the shortcut sheet, and nothing in the shell still dispatches it
- [x] The Fichier group shows exactly four commands, in the order above
- [ ] Tried in a browser; typecheck, tests and build pass — **typecheck, tests (1127) and build pass; the browser pass is Julien's, listed below**

## Comments

Ticket 03 built the flow to be reused and it was: this ticket is **a form, a
builder, one line in `runCommand`, and a removal**. Nothing in
`chrome/new-planning.ts` was touched.

- **`src/new-planning.ts`** (pure) gained `copyPlanningForm(source, suffix)`
  and `copyPlanningOf(source, choice)` beside the new planning's two, plus
  `CLEAR_BOX` beside `CARRY_BOXES`. Nine tests in `tests/new-planning.test.ts`
  pin the three differences the ticket asked for — the suffixed title (and a
  title already ending in the suffix, left alone), the pre-filled date (and
  `''` for a planning that has none), `dayCount: null` — and what the answer
  makes: everything over, a new `docId`, no `collab`, the source untouched,
  « vider les activités » emptying `activities` **and** `annotations` and
  nothing else, and a cleared date leaving the copy without one.
- **`copyTitle` was read, not moved**, as the ticket said: `new-planning.ts`
  imports it from `gate.ts`, so the guard's « (copie) » and this door's are
  one function and cannot drift.
- **`src/main.ts`**: one import, `case 'edit-copy'` under `case 'new-planning'`,
  `'edit-copy'` in `WIRED`, and the host's comment now says « the two doors ».
  The suffix is resolved at the call (`t('(copy)')`), as ticket 03's
  `untitled` is: a title is document data and is never run through `t()` once
  it is in a file.

### The removal, and the one naming decision in it

`save-as` is gone from `CommandAction`, from `IconName`, from `IN_PREVIEW` and
from the Fichier group; `'edit-copy'` takes its place in all four, and
Fichier is four commands — *Nouveau picasso…*, **Enregistrer**, *Éditer une
copie…*, *Historique…*. Two things fell out of it:

- **The glyph is new.** `save-as` was a floppy with a pencil, which would have
  been a lie on a button that writes a *new* file; `copy` is two sheets, one
  behind the other, in the same hand-drawn 16×16 idiom. The old path data is
  gone rather than renamed.
- **`'New picasso'` became `'New picasso…'`**, as ticket 03's comments asked:
  both doors ask a question before they do anything, and the ellipsis is how
  this ruban says so. The FR catalogue follows; `'Save as…'` left it, and
  `'Edit a copy'` (the dialog's heading) and `'Empty the board'` (its box)
  joined it.

`save-as` had **no keyboard binding**, so the shortcut sheet needed no change:
it reads the command table, and a command that is not in it is not printed.
Two tests in `tests/commands.test.ts` moved with the table (Fichier's four
labels, and what stays live while the sheets are on screen — `edit-copy` is in
`IN_PREVIEW` for the same reason `new-planning` is: the flow closes the aperçu
itself).

### What only a browser can confirm

Everything DOM here is ticket 03's, already passed by hand, so the pass is
short:

1. **Fichier** shows four buttons in that order, « Éditer une copie… » with a
   two-sheets icon, and no « Enregistrer sous… » anywhere.
2. **The form** opens with « Camp de la Dent Jaune 2026 (copie) » selected,
   the sample camp's start date filled in, **no « nombre de jours » row**, and
   one unticked box « Vider les activités » with no legend above it.
3. **Créer…** → the picker offers a name made from the title typed, and after
   it: the whole camp again on screen, activities and all, in Édition,
   « enregistré », no identity question, and an empty undo stack.
4. **The original** — open last year's file again: unchanged, and it still
   opens in Lecture with its own history (the History panel of the copy is
   empty; the original's is not).
5. **Vider les activités** — tick it: the Days, Tracks, categories, people and
   notes arrive, the board is empty.
6. **The date** — clear it with the button: the copy's Days lose their dates.
7. **Unsaved work, Annuler, the aperçu** — exactly as ticket 03's pass 2, 6
   and 7, through the same code.

### What I left

- The copy is minted **before** the picker (`build` runs, then
  `writeNewPlanning`), so a cancelled picker has already spent a `docId` on a
  document nobody will ever see. Harmless — nothing was written and the value
  is thrown away — and it is ticket 03's order, not a new one.
- Ticket 03's two named leftovers are untouched and still true of this door:
  a card or cell mid-typing is committed before the unsaved question, and the
  old view's `visibilitychange` / `pagehide` listeners are not unregistered
  when the window switches planning.
