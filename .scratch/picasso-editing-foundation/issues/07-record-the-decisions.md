# 07: Record the decisions

**What to build:** No code. The documents that a later session will read before
re-opening something already settled.

`docs/DECISIONS.md` gains entries for what this tree decided, each with its
reasoning rather than just its conclusion — especially the reversals, which are
the ones a later reader will otherwise undo in good faith:

- **Gestures are hand-rolled on pointer events, not Moveable + Selecto.** A
  reversal of `architecture.md` §5, which plans the two libraries and then
  spends itself describing how to turn almost all of the first one off.
  Timeline columns are categorical, not continuous — you snap to a timeline,
  you do not slide between two — and the file's promise is to be
  self-contained.
- **The editor holds a succession of document snapshots, never one it
  mutates.** The mutations were already pure; this is what makes undo a stack
  and dirty a position in it.
- **The mode invariant is graded**: show and print strictly identical, edit
  additive only, phone exempt because it is a different arrangement for a
  different use.
- **Phone mode will be its own entry point, not a fourth mode** of the board's
  layout.
- **Held letters rather than modifier keys**, because every natural
  modifier-plus-arrow is already taken by browser navigation or the window
  manager.
- **A file always opens in show mode.**
- **The drag preview is a free clone with a snapped outline** — reversed at the
  prototype against a snapped box.
- **The snap step is the planning's own step; the gridline density is a
  separate display setting.**

`docs/architecture.md` §4's runtime map is corrected: its one-line `store.ts`
understates what the editor's store owns, and the inverse geometry and the
gesture machine are missing from it. §5 is rewritten around the hand-rolled
gesture, keeping what is still true — resize on the vertical edges only,
snapping to the grid's step and not to other activities' edges, the library
drag left open.

The design log and the spec in this tree stay as they are: they are the
reasoning, and `DECISIONS.md` is the conclusion.

**Blocked by:** 06.

**Status:** done

- [x] `docs/DECISIONS.md` carries an entry for each decision listed above,
      dated, in the file's existing language and format, each saying why and
      not only what.
- [x] Every entry that reverses an earlier position says so explicitly and
      names what it reverses.
- [x] `docs/architecture.md` §4 names the editor's store, the inverse geometry
      and the gesture machine, and describes what each owns.
- [x] `docs/architecture.md` §5 no longer plans Moveable or Selecto and
      describes the gesture actually built.
- [x] No claim in either document describes something that does not exist;
      anything still unbuilt says so.
- [x] `CLAUDE.md`'s "next step is the editor" paragraph reflects where the work
      now stands.

## Comments

**2026-10-07** — Documentation only, no code. `docs/DECISIONS.md` gains
sixteen entries, `docs/architecture.md` §4 and §5 are rewritten, and
`CLAUDE.md` is brought up to where the work stands. Typecheck (four
projects), the 289 tests and the build are green, untouched.

**Sixteen entries, not eight.** The ticket listed eight decisions; seven more
were taken *during* the six code tickets and were nowhere a later session
would find them, so they are logged beside the eight. The three most likely to
be undone in good faith lead: dirty as a position in the undo stack — with the
two honesty rules the implementation discovered, that a new edit after an undo
sets the save point to *never* when the saved state was on the discarded
branch, and that the save point moves down with the cap and off the end if
that is where it was; `hitBoard` deliberately not snapping, which **reverses
this tree's own `spec.md`**; and the add-only mode invariant being checked
generically over `Object.keys()` of the show layout, which reads as a broken
test to whoever meets it cold and is in fact the test being right. The other
four are the column cursor, the drag's target coming from distance travelled,
the no-repaint rule being enforced in the store rather than hoped for, and
autoscroll re-stating a position instead of reporting a movement. Two smaller
ones — `boxRect` answering in columns across and pixels down, and the mode
memory taking its storage as an interface argument — went into one shared
entry rather than being padded into two.

**Every reversal names what it reverses.** Moveable + Selecto names
`architecture.md` §5 and the same commit rewrites it; the free-clone preview
names the snapped-box decision it replaced and says the hand settled it, not
the argument; `hitBoard` names the tree's `spec.md`. The convention was
already in the file (`**Ce que ça renverse :**`, used by three of the
2026-09-26 entries) and is followed.

**§4 is no longer titled "(cible)"**, because it is no longer a target: it
lists the runtime as it is, says what each of the four new modules owns, and
states plainly that there is **no `editor/` directory** — the board's DOM
adapter is in `main.ts` and a `chrome/` module will be extracted when the
library panel justifies it. §5's title changed from "glisser-déposer et
redimensionnement par les bords" to "le geste, écrit à la main", and it is
split: what is built, then a section headed *ce qui reste à écrire* that
keeps the three things still true (resize on the vertical edges only, snapping
to the grid's step and never to other activities' edges, the library drag left
open) plus the prototype's hard-won warning that edge handles must overflow
the box, and marks all of it as not wired.

**The honesty pass was the real work.** Every claim was checked against the
code rather than against the notes, and several sentences changed as a result:
`'print'` is *not* yet a `BoardMode` value, so the strict half of the mode
invariant is recorded as arriving with the print path; only `D` of the three
held letters is bound, `E` and `C` are named as belonging to their slices;
`Modifiers.copy` is read live and carried through the preview but **nothing
copies yet**, so no entry claims Ctrl-drag works; the gridline-density setting
does not exist and the entry says the board draws one line per `slotMinutes`
today; and no edit-mode layout affordance exists at all, so the mode entry
says `layoutBoard(doc, { mode: 'edit' })` currently returns exactly what show
returns. The §4 sentence about three surfaces multiplying the same numbers now
says that two of the three are unwritten.

**Beyond the ticket, in `CLAUDE.md`:** the paragraph after the one the ticket
names opened "Two questions are open and worth settling *before* the first
editing feature" — both are answered, so it could not stand; it now says they
are settled and where. The "**The app exists.** … the board is read-only"
sentence two paragraphs above was false for the same reason and is corrected
in the same spirit, including the part that is *not* simply "it edits now": a
file opens read-only unless this machine last left that document in edit mode.
The read-next list's `DECISIONS.md` and `architecture.md` entries, and the
closing `.scratch/` paragraph, were updated to point at this tree.

**Deliberately not done:** `spec.md` and `notes.md` are untouched — they are
the reasoning and `DECISIONS.md` is the conclusion, as the ticket says.
`CONTEXT.md` gained nothing: the tree added no domain nouns, and *selection*,
*gesture* and *clipboard fragment* are editor vocabulary rather than picasso
vocabulary — worth entries if and when a leader has to say them out loud.
`PLATFORM.md` needed nothing either: no invariant moved, and the two
reader-local choices this tree added (the per-document mode, and later the
gridline density) are already covered by its §3 and §4.

**Nothing here needs a browser.** The code it describes was verified in
tickets 01-06; this slice changed no behaviour.
