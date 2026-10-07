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

**Status:** ready-for-agent

- [ ] The layout accepts a mode of `show` or `edit` and produces identical
      geometry for both.
- [ ] A test lays the same document out in both modes and asserts the columns,
      gridlines, header rows and boxes are identical.
- [ ] A visible control in the bar switches between the two modes and says
      which one is current.
- [ ] A file opens in show mode on first open, every time, whatever was used
      last on another document.
- [ ] The chosen mode is remembered per document identifier in local storage,
      under the project's existing key convention, and a saved file contains
      no trace of it.
- [ ] A document saved while in edit mode is byte-identical to the same
      document saved in show mode.
- [ ] Typecheck, test and build are green, and the toggle has been used in a
      browser.
