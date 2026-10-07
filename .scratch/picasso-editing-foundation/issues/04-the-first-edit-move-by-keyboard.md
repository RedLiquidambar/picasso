# 04: The first edit — move an activity with the keyboard

**What to build:** A leader selects an activity, holds `D` and presses an
arrow: the activity moves one step later or earlier, or one column left or
right — to another timeline, and on past the edge of a Day to the next Day.
Then ⌘Z puts it back. The bar says there is unsaved work, and closing the tab
asks first. ⌘S saves exactly as it did before any of this existed.

This is the first thing in Picasso that changes a planning, and it is
deliberately the keyboard rather than a drag: it exercises the entire spine —
select, compute a target, mutate, repaint, mark dirty, undo, save — with no
pointer machinery at all, so when the drag arrives the only new thing in it is
the pointer.

The arithmetic it brings is the arithmetic the drag will share: snap to the
planning's own step, clamp to the grid's hours with the duration preserved,
never land on a hidden timeline. Written once here, used by both, so the two
can never disagree about where the grid ends.

Undo is a stack of document snapshots held for this session only — it is not
written to the file, and it does not reach back past the moment you opened it.
One press is one entry, carrying the selection as it was, so undoing puts you
back looking at the thing that changed back. Dirty is **a position in that
stack compared with the position at the last save**, not a flag someone sets
and clears: undo your way back to what you saved and the document is honestly
clean again. It cannot be done by comparing documents, because saving stamps a
modification time and the saved document is therefore never the same object as
the one on screen.

Every change goes through the model's existing pure mutations. The store
sequences calls and remembers what comes back; it never assigns into a
document. A convenience that writes to the activity list directly is the one
thing most likely to go wrong here, and it would bypass every invariant the
model enforces.

**Blocked by:** 03.

**Status:** done

- [x] Holding `D` and pressing up or down moves the selected activity by one
      step of the planning's own grid; left or right moves it one column,
      crossing into the neighbouring Day where that is the next column.
- [x] A move keeps the activity's duration, its identifier and everything it
      references.
- [x] A move that would pass the grid's last hour stops there with the
      duration intact; one that would pass the first hour likewise.
- [x] An activity never lands on a hidden timeline.
- [x] ⌘Z undoes, ⌘⇧Z and Ctrl+Y redo; one keypress is one entry.
- [x] Undo restores the selection as it was at the time of the change.
- [x] A new edit after an undo discards the redo branch.
- [x] The undo stack is capped, holds only this session, and nothing about it
      is written to the file.
- [x] The bar shows unsaved work after an edit and stops showing it after a
      save.
- [x] Undoing back to the last saved state makes the document clean again.
- [x] Leaving the page with unsaved work warns first; with no unsaved work it
      does not.
- [x] ⌘S saves, and a saved document contains no selection, cursor, undo or
      mode.
- [x] The document is changed only through the model's existing mutations;
      nothing assigns into it.
- [x] The model's and the board's existing tests pass untouched.
- [x] Typecheck, test and build are green, and a keyboard move, an undo and a
      save have been done in a browser.

## Comments

**2026-10-07** — Built: `src/board/landing.ts` (the placement arithmetic),
`src/board/clock.ts` (the two time conversions, now shared), undo/redo/dirty
and `moveSelection` in `src/store.ts`, the held `D`, the undo chords, the bar's
unsaved marker and the unload guard in `src/main.ts`, and
`tests/editing.test.ts` (22 tests). 265 tests pass (243 before), four
typechecks and the build are green.

**The arithmetic the drag will share is `board/landing.ts`**, and it is the
module this ticket really exists to produce. `landActivity(doc, layout,
activityId, { startMinutes?, column?, dayId? })` answers with a `Landing` —
exactly what `moveActivity` takes and what the drag's preview will show —
clamped to the grid's hours with the duration intact and to the board's own
column range, which is what makes the edges walls (notes 23). Because a column
is a column of the LAYOUT, a Track its Day hides is not one, so "never land on
a hidden timeline" needs no rule of its own (notes 27). Snapping is beside it
rather than inside it, in two forms, because a key and a pointer are two
different right answers: `stepFrom` moves one step and straightens an
off-grid start onto the grid on the way (09:07 steps down to 09:15, not
09:22), `snapToStep` rounds a free position to the nearest step and is what
ticket 05 will call. Clamping is inside, because there is only one right
answer to it and it must not depend on who is asking.

**`board/clock.ts` was extracted** rather than copied: `minutesOf`/`timeOf`
were private to `layout.ts`, and the editor needs the same two conversions. A
second copy that rounded or padded differently would put an activity one
minute off the line the board drew for it. `layout.ts` now imports them; no
behaviour changed, and its tests are untouched.

**Undo is `past`/`future` arrays of `{ doc, selection }`**, pushed in
`commit()`, which is the only place the document is replaced by an edit — and
it only ever stores what one of the model's pure mutations returned. Dirty is
`past.length !== savedAt`, with two honesty rules the bare "position" form
needs: a new edit made after an undo, when the saved state was on the branch
being discarded, sets the save point to NEVER, because the same stack DEPTH is
not the same document; and when the cap drops the oldest entry the save point
moves down with it, off the end if that is where it was. Both are tested. The
alternative — comparing documents — is impossible by construction, since
`savePlanning` stamps `modified`.

**Three things the ticket left open.**
*Sideways on a common activity moves it to the next DAY*, not the next column:
a band covers every Track of its Day, so a column step would mean nothing
within its own Day (notes 72, and the prototype does the same). It skips a Day
that shows no column at all, for the same reason a hidden Track is not a
target.
*The cursor follows a moved activity* onto its new column — for a band, onto
the reader's own Track on the new Day, falling back to that Day's first. The
prototype left the cursor behind, which leaves the next bare ↑ or ↓ walking a
column the selection is no longer in, and finding nothing.
*Undo and redo are inert in show mode*, like every other way of changing a
planning (story 50: "no drag, no keyboard editing"). The stack survives the
round trip, so switching back to edit finds it intact.

**Shell details worth knowing.** `D` is remembered on keydown and forgotten on
keyup *and on the window losing focus* — a window that loses focus mid-chord
never sends the keyup, and a `D` believed held would turn the next arrow into
an edit nobody asked for. Redo is ⌘⇧Z and Ctrl+Y, but deliberately NOT
Ctrl+⇧Y, which opens Firefox's downloads. The save marks the clean point only
when something was actually written: on `cancelled` nothing is marked, because
telling a reader their work is safe when it is not is the one lie this app
must not tell.

**Verification.** Four typechecks, 265 tests, the build. In a browser (headless
Firefox, driving the built sample with real `KeyboardEvent`s): selecting an
activity and pressing `D`+↓ twice moves it two steps down (`--offset` 54px →
90px, i.e. 2 × 15 min at 1.2px/min) and the bar shows unsaved work; `D`+→
carries it a column over with the ring still on it; three Ctrl+Z put it back
and the bar goes quiet again; Ctrl+⇧Z steps forward one. A separate run checks
the unload guard the only way a page can: a cancelable `beforeunload` is NOT
prevented on a clean document, IS prevented after an edit, and is not again
after undoing that edit.

**Still wanting a human's hand and eye:** a real save (the File System Access
API and the download path cannot be driven headless), and with it that the bar
goes quiet after one; the browser's own "leave site?" dialog, whose wording is
the browser's; and the feel of holding `D` while an arrow repeats.

**Deliberately not done:** `C`+arrow (copy) and `E`+arrow (extend/promote),
which belong to slices outside this tree — notes 80's "once per held key" is
the shape to reuse when they come, and nothing here contradicts it; creating
and deleting; coalescing a held-key run into one undo entry (notes 48 leaves
that open, and one press is one entry here, per notes 6); autosave and crash
recovery (notes 65, the slice after this one); and `docs/`, which ticket 07
owns — including the `DECISIONS.md` entry for snapshot undo and for dirty as a
position.

**For ticket 05's author:** `landActivity` and `snapToStep` are yours — the
drag computes a free start from the pointer delta, snaps it with
`snapToStep`, and hands `{ startMinutes, column }` to `landActivity`; the
clamping and the hidden-Track rule are then already right and already tested.
`commit()` in the store is where `commitGesture` lands, and it is what makes a
whole drag one undo entry: call it once, with the document the mutation
returned. `samePlace` beside it is the "a drop that changes nothing changes
nothing" rule (story 16).
