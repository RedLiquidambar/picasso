# 01: A gesture carries a subject

**Status:** done

**Blocked by:** None (can start immediately)

**What to build:** nothing a leader can see. After this ticket the board
moves an activity exactly as it does today, by pointer and by `D`+arrow,
with the same preview and the same undo — but the gesture engine can be
asked for a gesture that has no activity, or one that has several, which
is what every ticket after this one needs.

Today a gesture is begun with one `activityId` and previewed as one
`activityId`, one landing, one outline. A create starts on empty grid and
has no activity; a lasso has none either; a group move has many. Bolted on
as extra entry points, each would re-implement the 8-pixel threshold, the
once-per-gesture metrics and autoscroll's idempotent re-entry, and the
copies would drift (spec, *The gesture's subject*; notes 85).

This is the one wide change in the slice: it touches every line of the
gesture machine that assumes a single activity, with no new behaviour to
prove it worked. The existing drag and editing suites are the proof. They
must pass with no change except where the call shape itself changed — a
diff that edits an assertion about a *document* here is a diff that broke
something.

The shape, which came out of the grilling session rather than a prototype:

```ts
type GestureSubject =
  | { kind: 'move'; ids: readonly string[] }
  | { kind: 'resize-start' | 'resize-end' | 'span'; id: string }
  | { kind: 'create'; spot: BoardSpot }
  | { kind: 'lasso' }

beginGesture(subject: GestureSubject, metrics: BoardMetrics, at: BoardPoint): boolean
```

`'span'` is the whole-day extend, named for what it changes rather than
for the edge it is dragged from, because both side edges do the same thing.
Only `'move'` is implemented by this ticket; the other three are cases the
machine can be given and that it rejects or ignores until their own ticket
fills them in.

- [x] `beginGesture` takes a subject rather than a kind and an activity id
- [x] The preview is a union on the same tag, sharing only the threshold
      flag and the kind; `'move'` carries a list of landings and outlines,
      one per member, even though nothing yet puts more than one id in a
      move
- [x] `Selection` gains `anchorId` and `headId`, both maintained by the
      existing click and walk paths, and both restored by undo with the
      rest of the selection (notes 108)
- [x] A bare arrow collapses a selection to `headId` — which with one
      activity selected is what it already does, so nothing visible changes
- [x] The existing drag, editing, selection and mode suites pass, with
      changes only where a call's shape changed
- [x] `npm run typecheck` (four projects), `npm test` and `npm run build`
      pass
- [x] Moving an activity by pointer and by `D`+arrow was tried in a browser
      and behaves exactly as before

## Comments

**2026-10-17 — implemented, one box left.** Commit `0348583`, on branch
`editor/create-resize-select`. `npm run typecheck` (four projects), `npm test`
(300 pass) and `npm run build` are green, and no assertion about a document
changed in the existing suites — only call shapes and the preview's shape,
which is this ticket's own test for whether the prefactor broke anything.

Two departures from the ticket as written, both from the review:

- **The gate and the implementation are ONE table**, `ANSWERS` in `drag.ts`,
  rather than a list of answered kinds beside a switch. Spelling the kinds
  out in a switch would NOT have given what the ticket promised: a later
  ticket adding its kind to the list and a `case` returning null would still
  typecheck, and the failure is a box that takes the pointer capture, sticks
  to the hand, paints nothing and throws the drop away. With one table,
  turning a kind on *is* writing its answer. A test pins the refusal, which
  matters because `holdOf` returns an empty hand — a success — for a create
  and a lasso.
- **A head is kept only when it names something selected.** A gesture may
  begin on an activity the selection does not contain, which is exactly how
  ticket 08 will drag a block after a press outside the selection; without
  the guard the drop left the ring on one activity and the next arrow walked
  from another. Regression test included, and checked to fail without the
  fix.

`architecture.md` §5 was corrected here rather than left to ticket 09: it
documented the old signature and "un seul `GestureKind`", and ticket 09 is
blocked by every other ticket, so the doc would have been wrong for the whole
branch.

**2026-10-17 — browser pass done.** Julien: « it works, drag and keyboard are fine. »
The paragraph below is kept for the record of how the ticket was left.

**Was outstanding:** the browser pass. No browser was available in the session
that wrote this, so the pointer drag and `D`+arrow have not been tried by
hand. `npm run dev` serves the sample camp; the ticket is not done until
someone has dragged an activity, dragged the meal band across Days, walked
the arrows through the band, pressed `D`+arrow, undone it, and pressed Escape
mid-drag.
