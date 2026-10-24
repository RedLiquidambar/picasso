# 03: The search list, on the name field

**Status:** ready-for-agent

**Blocked by:** 02

**What to build:** a leader starts typing a name and the activities already in
the planning are offered underneath. They walk the list with `↑↓`, finish it
with `→`, or press `Enter` once to choose and again to validate. Picking a
suggestion also sets the Category — which is how a board gets its colours from
the second activity onward.

This ticket builds the **list mechanics** once, on the name field; 04 reuses
them for the three reference rows.

Rules, all of them settled against the prototype:

- **It opens when you type**, not when the field takes focus, and it closes
  again when the field empties (notes 178). `↑↓` do nothing when no list is
  open. Browsing a dozen rows before having typed anything is a menu nobody
  asked for, and it covered the rows the leader was about to read.
- **It floats over the rows below** rather than pushing them down, so the
  card's height never moves while searching (notes 157).
- **It is capped twice**: by the row count (8) *and* by the room actually
  available on screen, taking whichever side of the field has more room. The
  prototype shipped the first cap alone and a twelve-item list ran off the
  bottom of the board (notes 172). Below about two rows a list stops being
  one. When it opens upward it covers the header — accepted (notes 173).
- **Alphabetical**, and nothing is highlighted until the leader highlights it
  (notes 150, 157).
- **`→` completes** with the highlighted row, or with the **first** one when
  none is highlighted, and closes the list (notes 179). It is the one key that
  accepts without ceremony, and the only deliberate exception to "nothing is
  ever accepted on its own": there is exactly one row it can mean.
- **`Enter` is two-stage, like `Escape`**: with the list open it chooses and
  closes the list; with it closed it validates and closes the card (notes 180).
  `Enter` on nothing highlighted closes the list and writes nothing.
- **A suggestion is keyed on the (label, Category) PAIR**, one row per distinct
  pair, each carrying its colour chip (notes 158). No heuristic ever chooses a
  Category; two rows for one label is how an inconsistency in the planning
  becomes visible, and picking either one fixes that box.
- **Accepting a name always overwrites the Category** and **never touches the
  duration** (notes 159). A box's height is always the hand's.
- **A unique match is never taken on the name field** (notes 192): typing
  `Grande veill` and moving on must leave the text alone rather than adopt a
  name *and a Category* nobody asked for. That rule arrives for real in 04.

`suggestions: null` means closed and `suggestions: []` means **open and
empty** — the distinction 04's refusal is built on, and the one the prototype
found cannot be collapsed.

- [ ] The list is closed until the first keystroke and closes when the text
      empties
- [ ] Alphabetical; nothing highlighted on open; `↑↓` wrap
- [ ] `→` takes the highlighted row, and the first when none is
- [ ] First `Enter` chooses, second `Enter` validates
- [ ] One row per (label, Category) pair, with its colour; accepting sets the
      Category and leaves `start` and `end` alone
- [ ] Typing a name that matches nothing, then validating, writes that name and
      changes no Category
- [ ] The list floats over the rows below, is capped by rows **and** by the
      room on screen, and flips above the field when there is more room there

**Browser pass: important.** The cap and the flip are the two things a test
cannot see. Open a card on an early-morning activity and on a 21:00 one and
type a letter that matches everything; the list must stay on screen in both.
`prototype/index.html#demo` and `#demo-bord` are the reference.
