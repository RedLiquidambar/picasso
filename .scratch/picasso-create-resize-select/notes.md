Status: built 2026-10-18 — tickets 01–09 done; the browser passes of 02–08 are still owed (each ticket's last checkbox). Decisions 81–139 here; the entries a later session should read are the 2026-10-18 ones in docs/DECISIONS.md.

# Create, delete, resize, extend, select — decisions

Running record of the /grill-me session of 2026-10-11, which precedes the
second editing slice. Not a spec: a log, so a later session doesn't
re-litigate what is already settled. Numbering continues the editing
foundation's, which ended at 80 — a reference like (74) below points there,
not here.

Read `.scratch/picasso-editing-foundation/notes.md` first. It settles the
store, the gesture engine, the inverse geometry and the twenty-odd decisions
this slice spends: every item in its "Decided now, built later" table under
*Resize + whole-day extend* (28, 46, 47), *Create* (29, 49, 58, 59) and
*Delete + multi-selection gestures* (11, 12, 13, 14, 24, 52) is cashed here,
plus 19, 20, 23, 75, 78 and the three prototype findings 69, 71, 73.

## State of the ground when this session started

- The foundation shipped (branch `editor/editing-foundation`, 2026-10-07):
  `store.ts` holds doc, selection, cursor, undo/redo, dirty and the gesture
  in flight; `drag.ts` is the pure gesture machine; `board/hit.ts` the
  inverse geometry and `board/landing.ts` the snapping and clamping;
  `main.ts` is the DOM adapter, with no test seam by design.
- **`mutations.ts` has no `removeActivity`.** It is the only new model code
  this slice needs. Nothing in the document references an activity id —
  neither `view`, nor the Library, nor a header field — so a removal is a
  pure splice with no referential work.
- `beginGesture(kind, activityId, metrics, at)` is **singular and
  subject-bound**, and `GesturePreview` carries one `activityId`, one
  `landing`, one `outline`. Three of this slice's five features have no
  activity at the grab (create, lasso) or N of them (a group move).
- `.board-box` carries `overflow: hidden`, which decision 78 forbids: the
  handles would be clipped. A painter prefactor, not a feature.
- `GestureKind` is `'move'` alone, documented as "the resize and
  whole-day-extend slices add cases to `targetOf` rather than restructure
  anything". This session is that claim being tested.
- `validate.ts` types an activity's `label` as `'string'` with no non-empty
  rule, so an empty label is already legal in the format.
- `architecture.md` §5 is rewritten and `DECISIONS.md` carries the
  2026-10-07 entries: the foundation paid its documentation debt, so this
  slice owes only its own.

## Settled

### Scope

81. **Ctrl-drag copy ships here; `C`+arrow does not.** Copy was not in the
    slice as stated, but it is the same gesture as a move with one flag
    already in `Modifiers`, already painted in `GesturePreview.copy`,
    already settled by 20 and 75, and once create exists a copy is a create
    plus a move landing. Leaving it out means a later slice re-touching
    every group path it finds. `C`+arrow is a different thing — 48 and 80's
    held-key *session* — and nothing structural waits on it.
82. **No inline editor.** 49 specifies `N` as "create, type, Enter, `N`,
    type, Enter", but 50/51's editor is its own slice. `N` ships without it,
    which makes the naming problem every create path's problem, not `N`'s.
83. **The context menu stays out**, and 58's right-click create with it. One
    menu component serving the grid *and* the header is 54's explicit
    requirement, and a grid-only menu bolted in here is what it warns
    against. The cost is accepted: for one slice the whole-day extend is
    discoverable only by finding the side handle and seeing the cursor
    change.
84. **Creating a *Day* stays out.** 34's grey phantom Day with its `+` is a
    layout change under 35's add-only invariant, not a gesture; it belongs
    with the hidden-Track marker (27) and the drop hints in one "edit-mode
    affordances" slice. This slice creates activities.
98. **One branch, nine tickets.** Splitting would put the prefactor in one
    and all nine of its consumers in another, which is the shape that
    produces a merge nobody can review.
102. **Every feature ships both halves**, pointer and keyboard: `E` with the
    resize and the extend, `N` with create, `Delete`/`Backspace` with
    delete. The foundation's best test — "`D`+arrow produces the same
    document as the equivalent drag, asserted by running both and
    comparing" — only exists for a gesture that has both, and that test is
    what keeps the two paths from drifting.

### The gesture's subject

85. **A gesture has a SUBJECT, as a discriminated union**, and the preview
    is a union on the same tag:

    ```ts
    type GestureSubject =
      | { kind: 'move'; ids: readonly string[] }
      | { kind: 'resize-start' | 'resize-end' | 'span'; id: string }
      | { kind: 'create'; spot: BoardSpot }
      | { kind: 'lasso' }

    beginGesture(subject: GestureSubject, metrics: BoardMetrics, at: BoardPoint): boolean
    ```

    Rejected: separate `beginCreate` / `beginLasso` entry points, which
    duplicate the threshold, the metrics and the autoscroll re-entry three
    times; and `activityId: string | null` plus an optional `ids`, which
    makes every reader work out which fields this `kind` means. There is one
    gesture in flight, one `pointerAt`, one `commitGesture`, one
    `cancelGesture` — and the union is what keeps story 54 true, that the
    DOM adapter has nothing left in it worth testing: it still translates
    one description.
88. **The preview stays a single outline.** 73 is real — dropping onto an
    occupied span halves both boxes for the whole overlap cluster, so a drop
    changes the width of an activity the leader never touched — but showing
    it means running `layoutBoard` over the would-be document on every
    pointer move and outlining boxes the gesture isn't moving. The outline
    was chosen (74) as an honest *hint* about where the thing lands, not a
    rendering of the result, and Julien reports the current behaviour as
    convenient in practice. Recorded as a known gap, cheap to revisit
    precisely because the preview is already a description rather than
    markup.
91. **The new clamp arithmetic goes beside `landActivity` in
    `landing.ts`**: a fixed-edge resize, a two-point span, and the rigid
    group clamp. That module exists to be "the arithmetic every gesture
    shares, written once so that two of them can never disagree about where
    the grid ends", and 24's whole-block clamp is exactly that kind of
    rule — one that must not depend on whether a pointer or a key is
    asking. `drag.ts` keeps only the threshold, the delta, and which case
    this is.
92. **The lasso's geometry is `hitRect` in `hit.ts`** — a rectangle to a
    list of activity ids, the inverse geometry like `hitBoard` beside it,
    and a node test rather than a browser one.

### Create

89. **An unnamed activity stores `label: ''`, and the painter draws
    nothing.** The alternative — a translated placeholder — puts "Activité"
    in a French reader's file and "New activity" in an English one, and
    `PLATFORM.md` §3 is explicit that the interface language never enters
    the document format. The validator already allows the empty string, so
    this costs one branch in the painter and a line in `format.md`.
    Temporary in spirit: once the inline editor exists a created activity is
    named within a second, and the empty label is what it is named from.
90. **A created activity lands selected**, with the cursor on its column.
    All three paths: the drag-out, `N`, and the Ctrl-drag copy (20 already
    said the copy lands selected). It is what lets `N` chain down a Track,
    what gives the later inline editor a target, and what makes `Delete`
    the immediate undo of a mistaken create.
100. **A create's column is fixed at the press.** A hand pulling downward
     over three hundred pixels drifts sideways whether it means to or not,
     and reading the release's column would silently put the activity on the
     patrol next door. It also means the one place a create needs an
     absolute position is the press itself (69's second exception, after the
     demote), after which it is deltas like everything else.
103. **A create-drag that spans the centres of the Day's first and last
     visible columns creates a COMMON activity** — the horizontal axis is
     read, but only for this binary flip, never to choose a different Track.
     "Centres" reuses the rule the foundation already settled for what a
     band covers; edge-to-edge would ask the hand to reach a boundary it
     cannot see. **A Day showing one Track never creates a band by drag**:
     there, the whole Day's width is that one column, so every create would
     be common, and worse, a band and a Track activity are *visually
     identical* on such a Day — a gesture whose effect cannot be seen is
     59's complaint about indistinguishable creation paths. The create lands
     on the Track, and `E`+→ or the side handle promotes it visibly.
105. **A created activity inherits nothing** — no Category, no Responsible,
     no Team, on any path, extending 58's rule for the right-click create to
     all of them. Inheriting the followed activity's Category is tempting
     and is the one that would bite: `N` after a meal produces a
     meal-coloured box, and until the inline editor exists a created box's
     colour is the only thing it says. It should not say something false.
     Worth revisiting when `N` can name.
19.  (cashed) **One slot is the minimum duration**, applied after the fact,
     and the grid's end shortens a create rather than refusing it. Below the
     8px threshold a press on empty grid is a click, which 29 makes a
     deselect.

### Delete

86. **`removeActivity(doc, ids)` — a singular name, plural capable, one
     pass.** Julien's standing preference, and the one that matters here:
     the alternative is a loop in the store building a list and a loop
     inside the mutation consuming it, for a removal that is one `filter`.
     6 requires a multi-delete to be one undo entry, which the store's
     one-snapshot-per-commit already gives.
99.  **After a delete the selection is the PREVIOUS activity in the cursor's
     column, falling back to the next, falling back to an empty selection
     with the cursor intact.** Never the mouse: a delete that costs the
     cursor means clicking an activity again to carry on with the keyboard,
     and that is the workflow this slice exists for. For a multi-delete, the
     neighbour of the lowest member. Previous before next because deleting
     walks *up* a Track you are pruning, where `N` walks down one you are
     filling.
52.  (cashed) `Delete` and `Backspace` both delete, and neither asks. Undo
     covers the mistake — 62's reasoning for cut, applied here.

### Resize and the whole-day extend

87. **The handles are hit-testable on every box in edit mode, and the press
     that selects also grabs.** Pressing the border of an activity that was
     not selected selects it on the press and starts the gesture if the hand
     keeps holding: one motion, not two. The side means resize, anywhere
     else means move. This is what the prototype already did and what 78's
     handle geometry was measured for.
101. **The handles are never visible.** They exist for the hit test and for
     the `ns-resize` / `ew-resize` cursor, which is the real announcement
     and is already free. A permanent mark on the selected box would compete
     with the ring and the glow that 15 spent a revision getting right.
93.  **Escape abandons the gesture, never the selection.** A press that
     selected is a press that selected. Putting the selection back would
     make Escape sometimes deselect and sometimes not, depending on whether
     the box happened to be selected already — which nobody can predict
     mid-drag. Coherent with 99: nothing in this slice takes a selection
     away as a side effect. A press on a handle that never crosses the
     threshold is a plain click: it selects and does nothing else.
95.  **A resize never flips.** One edge moves, the other is fixed, and the
     moving one stops one slot short of it — 23 already said a resize shrunk
     to nothing stops at one slot, and a flip would make `E`+↑ mean
     "shorten" until it suddenly meant "lengthen upward". The grid's hours
     are a wall for a resize exactly as for a move, and here the clamp is
     visible rather than merely duration-preserving: the end stops at the
     last hour and the start stays put.
96.  **The whole-day extend reads the pointer's TRAVEL in column widths**,
     consistent with 69, so the handle can be grabbed anywhere. Below 0.3
     of a column the outline is the activity unchanged — the gesture is
     honest that it has not decided. At or past 0.3 outward the outline
     snaps to the whole Day; at or past 0.3 inward, a band's outline snaps
     to the single column **under the pointer, live**, which is 69's one
     named exception where the absolute position genuinely is the question.
     Released outside the Day's columns, it clamps to that Day's nearest
     visible Track: the Day is fixed by the activity, only the Track is
     being chosen.
97.  **`E`+← demotes to `cursor.trackId`. No new memory field.** 47's "the
     Track it was last on" and 44b's column cursor are the same thing said
     twice: a click on a band under 2B leaves the cursor on 2B, so `E`+←
     puts it back on 2B. 47's "nothing remembered, so the Day's first
     visible Track" becomes the cursor's own fallback, and the pointer
     demote sets the cursor as it goes — one memory instead of two that
     drift.
104. **`E` does nothing while several activities are selected** (11 forbids
     group resize, and silently collapsing a selection the leader assembled
     is what 57 warns against for the right-click). **`N` places after the
     last-ending member of the selection, on that member's own Track** —
     49's sentence with "the selected one" read as "the one the new activity
     follows" — and the cursor moves to the new activity, so a second `N`
     chains from it rather than from the old block.

### Multi-selection

94. **Press inside a selection drags the block; press outside collapses to
    that one and drags it; Ctrl held adds it and drags the enlarged block;
    a press on a handle collapses to that handle's own activity and
    resizes.** 57's right-click convention read for a left press — a
    selection you assembled is not dropped silently — and a handle press is
    unambiguous about which activity it is about, so there is nothing to
    guess.
92b. **The lasso is additive, takes what it TOUCHES, and includes bands.**
     Additive because it is shift, and because "lasso these three, then
     shift-lasso those two" is otherwise impossible. By touch because
     enclosure fails on exactly the activities a lasso is for, the long ones
     you cannot get a rectangle around on a scrolled board. Bands in because
     13's exclusion is about a *range* being a coherent vertical block,
     while a lasso is spatial and a band it crosses is spatially there. A
     lasso commit pushes **no undo entry**: selection is reader-local and
     never document data (10).
106. **A bare arrow collapses a multi-selection to `headId`** — the last
     activity selected, or for a lasso the activity nearest the release
     point. Collapsing on a *navigation* key is different in kind from
     collapsing on a gesture: moving the selection is what the key is for,
     so nothing is discarded that the key did not mean to discard.
107. **Shift+↑/↓ extends a range by moving a HEAD**, so `shift+↓↓↑` leaves
     two selected: the third press moves the head back and the second
     activity leaves the selection. 13's rule driven by a key instead of a
     second click — within the cursor's column, bands excluded.
108. **`Selection` gains `anchorId` and `headId`:**

     ```ts
     interface Selection {
       readonly ids: readonly string[]
       readonly cursor: BoardCursor | null
       /** Where a range started: the last plain click or walk. */
       readonly anchorId: string | null
       /** The last activity selected — what a bare arrow collapses to and
        *  what shift+arrow moves. */
       readonly headId: string | null
     }
     ```

     `ids` stays the truth, because a ctrl-clicked set is not a range.
     `cursor` tracks the head, except where 44b already says otherwise — a
     click in a band's column sets it explicitly, since a band covers every
     column and the head alone cannot say which one was clicked in.
109. Four consequences, derived rather than decided: a **shift+arrow range
     replaces `ids`** (keeping stray ctrl-clicked ids makes "what does ↑
     unselect" unanswerable); **shift+←/→ is a plain ←/→** (13 makes a range
     vertical and within one column, 14 already treats a sideways
     shift-click as a plain click); **shift+↓ skips a band** (bands are on
     the walk by 44 but excluded from ranges by 13, so the head steps past
     one); and a **lasso sets `headId` to the activity nearest the release
     point** and `cursor` to the column it was released in.
24.  (cashed) **A group moves rigidly and clamps AS A WHOLE**: if any member
     would pass the last hour, the whole block stops. Clamping members
     independently would silently deform it.
20/75. (cashed) **Ctrl-drag copies the block** — fresh ids, carrying label,
     Category, Responsible and Team, landing selected, the floating clone
     being what will be created while the originals stay put at full
     strength. `copy` is read only for a `move`: it means nothing for a
     resize or an extend.

## Known gaps, named on purpose

- **The preview does not show the lane halving** (73, 88). A drop into an
  occupied span narrows an activity the leader never touched, and they find
  out at the commit.
- **The whole-day extend has no discoverable affordance** (83). Until the
  context menu lands, the `ew-resize` cursor on the side handle is the only
  hint.
- **`N` sows unnamed boxes** (82, 89). Until the inline editor lands, naming
  means opening the Excel file — or waiting one slice.
- **`main.ts` grows again.** It is 706 lines with no test seam by design,
  and this slice adds the handles, the lasso, the create-drag and the
  press-through to it. The arithmetic all lands in tested pure modules, but
  the adapter grows and the browser pass is the only thing that checks it.

## Frontier: empty (2026-10-11)

Every branch of the tree is visited and [spec.md](spec.md) is written. The
test seam is unchanged from the foundation and was confirmed before writing:
**one seam, the store**, with two additions that are existing seams rather
than new ones — `removeActivity` joins the model's own suite where every
other mutation is tested, and `hitRect` is reached through the lasso gesture
exactly as `hit.ts` and `landing.ts` are reached through the move.

Nine tickets in [issues/](issues/), in dependency order. **Delete is the
tracer bullet**, second after the prefactor: it is the only feature needing
new model code, it exercises the group path (one undo entry for N removals)
and the selection-after rule, and it carries no new geometry at all. Resize
then adds the first new landing, and create the first gesture with no
subject.

Not yet done, and owed by the slice:
- `docs/DECISIONS.md` entries — at minimum the gesture subject (85), the
  empty label against PLATFORM §3 (89), the press that selects and grabs
  (87), invisible handles (101), the band-create by centres with its
  one-Track carve-out (103), no inheritance (105), the selection's head and
  anchor (106–108), the delete neighbour (99), and the lane-halving gap
  accepted as such (88),
- `docs/architecture.md` §4 (`drag.ts` and `landing.ts` gain cases) and §5
  (the gesture as it is then actually written),
- `docs/format.md`: an activity's label may be empty, and what that means,
- `CONTEXT.md`: *selection*, *gesture*, *handle* and *band* may now deserve
  entries — the session added no new domain noun, but it leaned on four.

## Decided while building (2026-10-17 / 18)

Tickets 01–06 are built. Everything below is a choice the ticket did NOT
settle and the implementation had to make anyway — gathered here because
CLAUDE.md points a resuming session at this file, not at four ticket files'
comment tails, and a decision nobody can find is a decision that gets made
again differently. The full reasoning stays in each ticket's `## Comments`.

Numbering continues from 109. Ticket 04's own list is missing — see the end.

### From ticket 01, the gesture's subject

110. **The gate and the implementation are ONE table.** `drag.ts`'s `ANSWERS`
     maps each answered kind to the function that describes it, rather than a
     list of allowed kinds beside a switch implementing them. A gate the
     compiler cannot relate to its implementation goes stale, and the failure
     it produces is the worst available: a kind let through with nothing to
     describe still STARTS a gesture, so the adapter takes the pointer
     capture and calls `preventDefault` — the box sticks to the hand, nothing
     is painted, and the drop is thrown away. Turning a kind on is now
     writing its answer, with nowhere left to forget. Found by review; the
     first build had the two apart.
111. **A head and an anchor are kept only while they name something
     selected.** A gesture may begin on an activity the selection does not
     contain — the store's API allows it, and ticket 08's "a press outside
     the selection collapses to what was pressed" is exactly that. Without
     the guard a drop left the ring on one activity while the next arrow
     walked from another.

### From ticket 02, delete

112. **"The neighbour of the lowest member" means the neighbour of the
     TOPMOST** — the doomed activity that comes first in the column's walk
     order — with the survivor sought above it, then below it, past the rest
     of the doomed. For a contiguous block, the case the rule exists for,
     every reading agrees; they differ only for a scattered multi-selection,
     where this one leaves the ring above the topmost rather than in a gap.
113. **Nothing deleted in the cursor's column means nothing selected.** When
     no removed activity is on the cursor's path — one on a Track its Day
     hides, a cursor somewhere else — the selection empties rather than
     ringing an activity in a column the deletion never touched.
114. **`deleteSelection` returns false when there was nothing it could
     delete**, so the shell does not `preventDefault`: an untaken key belongs
     to the browser, exactly as for the arrows.
115. **Ctrl, ⌘ and Alt spellings of Delete are refused; Shift is not, and key
     repeat is allowed.** Alt+Backspace is the browser's Back and
     Ctrl+Backspace a word deletion, so neither may mean this; Shift is let
     through because a hand that has just shift-clicked a range may still be
     holding it. A held Delete prunes a column the way a held Backspace eats
     words, each repeat its own undo entry.

### From ticket 03, resize

116. **The side handles win the corners**, being painted last, so a corner
     press is `ew-resize` and not `ns-resize`. Measured both ways: with the
     sides last a one-slot activity keeps a side handle its whole height,
     where the other order left it 7px of 18. The cost is 14px at each end of
     a top or bottom handle a column wide — and the prototype's failure was
     mid-edge, not in a corner, so the corner is where the cheaper loss
     belongs.
117. **A resize goes through `resizeActivity`**, the mutation the model
     already had, rather than `moveActivity` with a start and an end: it is
     the model's own name for this change and it validates the span.
118. **`landEdge` returns a whole `Landing`**, Day and Track copied unchanged
     from the activity, rather than a start and an end — which is what lets
     the preview, `outlineOf` and `samePlace` be the same code for a resize
     as for a move.
119. **`resizeSelection` takes `'up' | 'down'`, not a `WalkDirection`.**
     `E`+←/→ is the whole-day extend, its own gesture and not a narrower case
     of this one.
120. **A resize keeps the cursor where it was** and moves only the head: it
     is about one activity's hours and says nothing about which column the
     keyboard is in.
121. **`.board-box-sizing`, not `board-box-dragging`, while an edge is
     held** — the latter says `grabbing`, and a box being resized is not
     being carried anywhere.
122. **A box's text is clipped at its content box now**, not its padding box,
     the clip having moved to an inner element so the handles can overflow
     (notes 78). Three pixels vertically; only a two-line name in a short box
     could notice.

### From ticket 05, create

123. **`landBetween` snaps, where `landActivity` and `landEdge` deliberately
     do not.** The no-snapping rule exists so a caller can choose between
     stepping and rounding — a key steps from a time something already has, a
     pointer rounds a position. A create has nothing to choose with: both of
     its points are free positions a hand left. Leaving the snap out would
     have written `snapToStep` twice, in the drag's answer and in `N`. The
     spec's sentence saying all three clamp and none snap was corrected at
     the merge, not the code.
124. **A create is never refused at the grid's end, only shortened** — one
     slot tall against the wall. "Refused below one slot" is vacuous for the
     drag: the minimum duration wins over the wall, as it already does in
     `clampStart`, because a press that produces nothing cannot be told from
     a misfire.
125. **`N` IS refused when what it follows ends on the grid's last line** —
     the one place the two create paths differ on purpose. `N` means *after*,
     and a span not reaching past what it follows would be stacked on it.
126. **`N` after a common activity makes another common activity.** "On its
     Track" reads as "wherever it is", and a band's "after" is still the
     whole Day; demoting the successor onto the cursor's Track would invent a
     Track nobody named.
127. **A band create must start on one of the Day's edge columns.** It
     follows from spanning the centres rather than being chosen: the swept
     interval is anchored at the press and extends one way, so a press in a
     middle column can never contain both outer centres. Recorded so nobody
     reports it as a bug.

### From ticket 06, multi-selection

128. **A modified click that finds no activity keeps the selection.** Ctrl
     and Shift each speak about one activity and there is none, so a hand
     landing beside a box is a miss, not a letting go. The cursor still
     moves, and a PLAIN grid click still deselects.
129. **Ctrl and Shift together are read as the Ctrl one.** A key saying two
     things says neither; the one about a single activity wins.
130. **A ctrl-click that removes the head leaves head and anchor naming
     nothing**, and a bare arrow then walks from `ids[0]`, which carries the
     ring. Walking was chosen over refusing.
131. **A bare arrow collapses a multi-selection even with nowhere to go** —
     at a column's end the honourable half is still honoured. Before this, a
     dead-end arrow changed nothing at all.
132. **A shift-click onto, or from, a band is a plain click** and resets the
     anchor: bands are out of ranges (notes 13), and a range with a band for
     an end is no range.
133. **`ids` is in the board's own top-to-bottom order for a range** — so a
     range built upward and the same range built downward are one selection —
     and in click order for a ctrl-clicked set.
134. **Shift+↓ from a band steps off it and selects one activity**, head and
     anchor together; same fallback when the anchor is on another column. A
     range of one is the only honest reading of a range whose other end is
     not on the board.
135. **`D`+Shift+arrow is left to the browser.** Shift is not a second
     spelling of `D`, and the two together would be two instructions at once.

### Decided by Julien after the build, amending 99

136. **A delete that empties its column falls back to the nearest column on
     the LEFT that still has something**, and the survivor brings its own
     column with it; nothing to the left means the cursor goes too. 99's
     first two steps did not keep its own promise — an emptied column kept
     the cursor and selected nothing, and while nothing is selected the
     arrows belong to the board, so the cursor survived with nothing able to
     start from it and the hand went back to the mouse.

     Settled this way rather than by teaching `walk` to start from a bare
     cursor, which is what the implementation first tried: that would have
     flipped a foundation rule two tests state deliberately ("nothing
     selected leaves the arrows to the board, cursor or no cursor"). This
     way the foundation's rule is untouched, because a delete now always
     leaves something selected unless there is genuinely nowhere to be.

     The fallback is `walkBoard`'s own ← rather than a second implementation
     of "the previous column with something in it", so the delete and the
     arrow cannot come to disagree. Leftward and not rightward because a
     Track is pruned leftward the way it is pruned upward — with the
     consequence, worth knowing, that a delete never looks right even when
     the rest of the camp is over there.

### Ticket 04's list is missing

The whole-day extend was built by a different session, in the shared checkout
rather than a worktree, and it recorded nothing: its ticket file has no
`## Comments` section and commit `6aef736` has a subject line and no body. So
whatever the 0.3-of-a-column threshold, the live demote, the release outside
the Day and the corner presses (notes 116) had to decide for themselves is
not in the repo. It has been asked for; until it arrives, read the diff of
`6aef736` and treat its choices as undocumented rather than as settled.

**The lesson, for 07 and 08:** a ticket's decisions belong in its own file
before its session ends, and a session that shares the main checkout cannot
be merged on its own terms. One branch, one worktree, one subject
(PARALLEL-WORK.md §2).

### Decided by Julien after trying 07 and 08, amending 12, 94 and 92b

137. **The press decides nothing the hand can still decide.** A Ctrl-press
     on a box is a toggle if the hand stays and a copy-drag if it travels; a
     Shift-press anywhere is a range click if the hand stays and a lasso if
     it travels. The click is held and made on release. Ticket 08's rule
     that a Ctrl-press which removes begins no gesture is withdrawn: it made
     copying a selected activity impossible.
138. **Ctrl-drag from an unselected activity copies just that one**, and the
     earlier selection is let go of because the copy lands selected. From a
     selected one it copies the whole selection.
139. **A held `C` is Ctrl for a drag**, live. `C` + click is a plain click.
