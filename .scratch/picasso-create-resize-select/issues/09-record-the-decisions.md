# 09: Record the decisions

**Status:** ready-for-agent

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

- [ ] `DECISIONS.md` entries written, dated, in the existing style and
      language
- [ ] `architecture.md` §4 and §5 match the code as it now is
- [ ] `format.md` records the empty label
- [ ] `CONTEXT.md` gains the entries that earn a place
- [ ] The slice's known gaps are recorded where the next slice will read
      them
- [ ] `.scratch/picasso-create-resize-select/notes.md` has its status set to
      reflect the finished slice
- [ ] CLAUDE.md's "What this repo is, today" and "next steps" paragraphs
      describe the editor as it now is
