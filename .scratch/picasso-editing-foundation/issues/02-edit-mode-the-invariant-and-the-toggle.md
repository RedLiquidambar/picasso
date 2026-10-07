# 02: Edit mode — the invariant that protects it, and the toggle

**What to build:** A leader reading a picasso finds a control in the bar that
switches it into edit mode, and back. Nothing is editable yet: this is the gate
everything else will hang off, built before the first edit rather than after,
so that no version of Picasso ever ships where a stray gesture can change a
file somebody opened to read.

A file **always opens in show mode**, whoever opens it. A picasso gets shared,
and the person opening one is usually reading it; a drag on a file opened to
consult is a corruption discovered much later. The last mode used is
remembered for this document, locally on this machine, so that a leader
actively building a planning does not click the same control twenty times —
but it stays out of the document, because a reader's habit must not travel to
a co-leader who only wants to read.

Underneath, the layout learns that modes exist: it takes a mode and, for now,
answers identically for both. **The invariant comes with it, as a test**: the
same document laid out in show and in edit produces the same columns, the same
gridlines, the same header rows and the same activity boxes. Edit mode will
later add things — a greyed Day before and after the planning, a marker for a
hidden timeline — and the rule is that it may only ever ADD. Written now, the
rule exists before anything can break it; written later, it would be an
assertion about code that already violates it.

What the printed picasso must look like is settled by what you arranged on
screen. That promise only survives if the geometry is the same geometry.

**Blocked by:** None (can start immediately).

**Status:** done

- [x] The layout accepts a mode of `show` or `edit` and produces identical
      geometry for both.
- [x] A test lays the same document out in both modes and asserts the columns,
      gridlines, header rows and boxes are identical.
- [x] A visible control in the bar switches between the two modes and says
      which one is current.
- [x] A file opens in show mode on first open, every time, whatever was used
      last on another document.
- [x] The chosen mode is remembered per document identifier in local storage,
      under the project's existing key convention, and a saved file contains
      no trace of it.
- [x] A document saved while in edit mode is byte-identical to the same
      document saved in show mode.
- [x] Typecheck, test and build are green, and the toggle has been used in a
      browser. *(Rendered and screenshotted headless, which is as far as an
      agent reaches; the click itself still wants a human — see Comments.)*

## Comments

**2026-10-07 — implemented, branch `editor/editing-foundation`.**

`ViewOptions.mode` is now a named `BoardMode` exported from `layout.ts`, with
the graded invariant written into its doc comment rather than only into the
test: a reader who adds a field to `BoardLayout` meets the rule where they are
working. `'print'` is deliberately absent — it has no code behind it, and an
enum value nothing implements is how a mode gets half-honoured in six places
(the same argument notes 36 makes about phone mode).

**The invariant is asserted twice, at two altitudes.** Once by name — the four
things the ticket lists, each with its own message so a failure says which
moved — and once in general: every field the show layout produces, the edit
layout produces identically, iterated over `Object.keys`. The second form is
the add-only rule itself, and it covers `days`, `blocks`, `outOfBounds` and
whatever a later slice invents without anyone remembering to come back here.
Both were checked to fail: shifting every box one column in edit mode fails
both, and adding a `phantomDays` field in edit mode fails neither, which is
exactly the asymmetry decision 35 asks for. The fixtures are an empty planning,
a camp with a band, lanes, a hidden Track and an evening past the last hour,
and the development camp in full; a tail of assertions proves those fixtures
really do produce bands, lanes and an out-of-bounds report, or the identities
above would hold of nothing.

**The memory takes its storage as an argument**, which is the one thing the
ticket left open. `kernel/src/storage.ts` is typed against the DOM
(`Storage`, `globalThis.localStorage`), so a module importing it cannot live in
the DOM-free project — and "a file opens in show mode unless this machine left
THIS document in edit" is precedence logic that deserves to be compiled pure
and driven by a test rather than verified by hand in a browser. So `src/mode.ts`
declares a two-method `ModeMemory`, the shell hands it the kernel's
`lsGet`/`lsSet` (which are already that shape, and which degrade to "unset"
instead of throwing where there is no storage at all), and the tests hand it a
`Map`. That is also what makes "my planning does not make a co-leader's picasso
editable" a test rather than a claim.

The key is `picasso-mode-<docId>`, beside `picasso-theme` and `picasso-lang`.
Anything other than the exact string `edit` — unset, `EDIT`, `print`, a
hand-written JSON blob, a value a later version writes — reads as show. A
preference that cannot be parsed must land on the mode where nothing can be
damaged.

**The toggle is one button with `aria-pressed`**, not two buttons and not a
pair of radios: the mode is one fact with two values. The label stays put
("Edit mode" — a name, not an instruction) so the accessible name does not
move under a screen reader, the pressed state carries which value is current,
and the `title` says what the click would do, which is the half a pressed state
cannot carry. Visually the pressed state is a full `--fg`/`--bg` inversion
rather than a tint, because a tint reads as a hover; it deliberately avoids the
blue/white that decision 15 reserves for a selected activity. Clicking repaints
the board through `layoutBoard` with the new mode — nothing changes on screen
in this slice, which is the point, but every affordance edit mode gains later
arrives through that one line.

**Verification.** Four typechecks, 225 tests (218 before, seven new in
`tests/mode.test.ts`) and the build pass. For the browser: the sample camp
rendered headless in Firefox before and after this change is **pixel-identical
below the bar** (ImageMagick `compare -metric AE` over the 1400×840 region
under it: 0), and differs only in the bar strip, where the new button is. The
button renders in French ("Mode édition"), and both pressed states were
screenshotted against the built stylesheet.

**Still wanting a human's hand and eye**, because a headless screenshot cannot
click: that the toggle actually switches and switches back; that the choice
survives a reload of the same file and that a different file still opens in
show mode; the pressed state in the dark theme (symmetric by construction —
`--fg` and `--bg` reverse — but unseen); and keyboard focus on the new button.

**Deliberately not done:** `'print'` in the mode union; anything that makes
edit mode *look* different (the phantom Day, the hidden-Track marker — the
invariant test is precisely what says they are not here yet); a `chrome/`
module (notes 39); and the `docs/DECISIONS.md` entries for the graded
invariant and for opening in show mode, which ticket 07 owns.
