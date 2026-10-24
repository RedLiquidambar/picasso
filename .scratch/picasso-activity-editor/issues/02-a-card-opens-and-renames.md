# 02: A card opens on an activity, and renames it

**Status:** ready-for-agent

**Blocked by:** 01

**What to build:** the tracer bullet. A leader presses `Enter` on a selected
activity — or double-clicks it — and a card grows out of its centre: a header
in the Category's colour carrying the computed number and the activity's name,
and a ✕. They type a name, press `Enter`, and the board shows it. `Escape`
puts everything back. One `Ctrl+Z` undoes the whole visit.

This is the ticket that exercises the whole spine at once — open, press,
commit, repaint, dirty, undo — which is why it is first and why it is narrow:
**the name field only**. The three reference rows arrive in 03 and 04.

**The keymap guard lands here, and it is the first thing to write.**
`main.ts`'s keydown handler is on `window` with bare letters and has no "the
reader is typing" guard; the first keystroke into an unguarded name field
creates an activity on `N` and deletes one on `Backspace`. The last slice
wrote this down and left it (its ticket 02's comments). While a session is
open the board's keymap is **suspended wholesale**: only the card's own keys
act, every letter types (notes 154).

Shape, from the prototype — `editor.ts` is to the card what `drag.ts` is to
the drag, `store.ts` owns the session and the undo entry, `main.ts`
translates physical keys into intentions and paints (spec, *Where the session
lives*). The adapter decides nothing: it holds one switch on `event.key`.

```ts
type EditorPress =
  | { kind: 'text'; value: string }
  | { kind: 'move'; step: 1 | -1 }     // ↑ ↓
  | { kind: 'complete' }                // →
  | { kind: 'field'; step: 1 | -1 }     // Tab / Shift+Tab
  | { kind: 'enter'; chain?: 1 | -1 }   // Enter / Ctrl+Enter / Shift+Enter
  | { kind: 'escape' }
```

The card is a **fixed ~17 rem** whatever the box's size — a 30-minute box is
~112×36 px and a common activity is a Day wide, so the box's own size can
never be the card's (notes 144). It is anchored on the box's centre, animated
out of it, **clamped** into the board's visible window, and lives inside the
board's scrolling content so it travels with it. A card that is closing is no
longer the session but is still on screen: the painter keeps it alive for the
length of the animation, and an animation must never be what makes the control
visible — a `requestAnimationFrame` that does not fire must not leave an
invisible card (notes 175, 183).

- [ ] `Enter` on a selected activity opens the card; so does a double-click
      (notes 195); both inert in show mode
- [ ] The header carries the Category's colour with the ink chosen for
      contrast, the **computed** number in grey before the caret, and the name
      (notes 155, 190). The number is never stored
- [ ] Typing, then `Enter`, writes the label; `Escape` reverts the session
      whole; the ✕ and a click away both commit (notes 182, 153)
- [ ] A click on **another** box commits, selects it, and does **not** open its
      card (notes 153)
- [ ] One undo entry per session, written on close; **none** when nothing
      changed (notes 152)
- [ ] The board's keymap is suspended while the card is open: `N`, `D`, `E`,
      `C`, `Delete` and `Backspace` all type (notes 154)
- [ ] The card is clamped into view at the board's edges and travels with the
      board's scroll
- [ ] Driven through the store in the tests, asserting on the document, the
      selection, dirty and undo — never on markup (spec, *Testing Decisions*)

**Browser pass: the most important of the whole slice**, with 04. Two things
cannot be tested and both fail silently. **The keymap guard**: open a card and
type "Nettoyage" — the `N` must not create an activity and a `Backspace` must
not delete one. **The geometry**: open a card on a 15-minute box, on a
three-hour box, on a common activity spanning a Day, at the right edge of the
last Day and at the bottom of the grid, and scroll with it open. `npm run dev`,
and `prototype/index.html#demo` is the reference for what right looks like.
