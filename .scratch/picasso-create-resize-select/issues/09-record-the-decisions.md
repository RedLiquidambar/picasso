# 09: Record the decisions

**Status:** done

**Blocked by:** 01, 02, 03, 04, 05, 06, 07, 08

**What to build:** no behaviour. The slice's reasoning written where the
next resumption of work will find it — the thing CLAUDE.md asks for and the
editing foundation delivered as its own last ticket.

`docs/DECISIONS.md` gains an entry per decision that could surprise a later
reader, at minimum:

- a gesture carries a subject, and the preview is a union on the same tag
  (notes 85);
- an unnamed activity stores an empty label, because the interface's
  language never enters the document format (notes 89, `PLATFORM.md` §3);
- the press that selects also grabs: side means resize, elsewhere means
  move, and it is one motion (notes 87);
- the handles are never visible — they exist for the hit test and the
  cursor (notes 101);
- a create-drag spanning the Day's first and last column *centres* makes a
  common activity, and a one-Track Day never does (notes 103);
- a created activity inherits nothing, and why the tempting opposite would
  mislead (notes 105);
- the selection carries a head and an anchor, and what each is for (notes
  106–108);
- a delete leaves the previous neighbour selected and never costs the cursor
  (notes 99);
- a resize never flips (notes 95);
- the whole-day extend reads travel, flips at 0.3 of a column, and demotes
  onto the Track under the pointer — the second place an absolute position
  is the right question (notes 96);
- `E`+← needs no memory of its own, because the column cursor already is it:
  47 and 44b turned out to be one decision said twice (notes 97);
- the preview still does not show the lane halving, accepted as a known gap
  with its reasons (notes 73, 88).

`docs/architecture.md`: §4 gains the new cases in the gesture machine and
the landing arithmetic; §5 describes the gesture as it is then actually
written, including the five subjects and the press-through.

`docs/format.md`: an activity's label may be empty, and what a reader and
the painter do with that.

`CONTEXT.md`: the session added no new domain noun but leaned on four —
*selection*, *gesture*, *handle* and *band*. Give entries to the ones that
earn them, with the synonyms to avoid.

And the honest list: the four known gaps from notes.md, carried into
whatever the next slice reads first, so that the undiscoverable whole-day
extend and the unnamed created activity are choices on a page rather than
bugs somebody rediscovers.

- [x] `DECISIONS.md` entries written, dated, in the existing style and
      language
- [x] `architecture.md` §4 and §5 match the code as it now is
- [x] `format.md` records the empty label
- [x] `CONTEXT.md` gains the entries that earn a place
- [x] The slice's known gaps are recorded where the next slice will read
      them
- [x] `.scratch/picasso-create-resize-select/notes.md` has its status set to
      reflect the finished slice
- [x] CLAUDE.md's "What this repo is, today" and "next steps" paragraphs
      describe the editor as it now is

## Comments

**2026-10-18 — documentation only, no code.** Typecheck, 428 tests and the
build are untouched.

`docs/DECISIONS.md` gains **seventeen** entries dated 2026-10-18, not the
twelve the ticket listed: the twelve are all there (the subject and the union;
the empty label; the press that selects also grabs; the invisible handles; the
create-drag's centres and the one-Track Day; the created activity that
inherits nothing; head and anchor; delete and the cursor; the resize that
never flips; the extend's travel, 0.3 and demote; `E`+← without a memory of its
own; the lane-halving gap), and the rest are what the tickets decided on the
way and left in their comment tails or, for ticket 04, nowhere — the group
that moves as one (`landGroup` replacing `landActivity`), the copy, the lasso,
and *the hand decides, not the press*. The ticket's own list of decisions came
from notes 81–109; the entries also cover 110–139, which `notes.md` gathered
from tickets 01–06 and from Julien's amendments, so a later session reads one
file. Ticket 04's choices were reconstructed from its code and are in its own
`## Comments` as well, which was empty.

**One reversal is logged as one, and it is the most likely to be undone in good
faith:** *the hand decides, not the press*. It reverses the first builds of
tickets 07 and 08 (a Shift-press on an activity was a range click only; a
Ctrl-press that removed an activity began no gesture) and the exception in
note 94. It was settled by Julien after trying them. The delete entry also
carries the amendment 136 under "Ce que ça renverse". The convention was
already in the file.

`architecture.md` §4 lists the new geometry and §5 describes the gesture as it
is now written: six subjects, all honoured, the table of what each previews
and commits, the deferred click, and the honest line that the adapter has no
test seam. `format.md` already recorded the empty label (written with ticket
05), so nothing changed there. `CONTEXT.md` gains *Band*, *Selection*,
*Gesture* and *Handle*, each with its synonyms to avoid. `CLAUDE.md`'s "today"
and "next steps" describe the editor as it is and say plainly that tickets
02–08 have not had their browser pass.

**The known gaps** are one entry, the last of the day, which says to read it
first: the undiscoverable whole-day extend, the unnamed created activity, the
lane halving the preview does not show, `main.ts` growing without a test seam,
Day creation left out — plus the browser passes still owed.

**Later the same day:** Julien tried tickets 02–08 by hand and everything worked, so the browser-pass debt named above is settled (see the closing entry in DECISIONS.md, and CLAUDE.md, which no longer says "unverified").
