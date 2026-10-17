# 01: A gesture carries a subject

**Status:** ready-for-agent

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

- [ ] `beginGesture` takes a subject rather than a kind and an activity id
- [ ] The preview is a union on the same tag, sharing only the threshold
      flag and the kind; `'move'` carries a list of landings and outlines,
      one per member, even though nothing yet puts more than one id in a
      move
- [ ] `Selection` gains `anchorId` and `headId`, both maintained by the
      existing click and walk paths, and both restored by undo with the
      rest of the selection (notes 108)
- [ ] A bare arrow collapses a selection to `headId` — which with one
      activity selected is what it already does, so nothing visible changes
- [ ] The existing drag, editing, selection and mode suites pass, with
      changes only where a call's shape changed
- [ ] `npm run typecheck` (four projects), `npm test` and `npm run build`
      pass
- [ ] Moving an activity by pointer and by `D`+arrow was tried in a browser
      and behaves exactly as before
