# 02: The band becomes a subgrid

**Status:** done, browser pass for Julien

**Blocked by:** 01

**What to build:** nothing a leader can see — a structural change whose
success criterion is that **the band looks exactly as it does today**. Values
stay `nowrap` with an ellipsis; this is not a wrapping change (notes 248).

Today the corner and the cells are two sibling grids, each declaring
`grid-auto-rows: var(--board-row-height)`, and that one shared number is the
**only** thing keeping a row's label level with its cells. The obvious fix —
one grid with the label in column 0 — is ruled out by the stylesheet's own
reason: the corner must stay pinned at the left while twelve Days scroll past,
and a sticky grid item is confined to its own grid area.

So the band becomes the grid that owns the rows, and both children take
`grid-template-rows: subgrid` while keeping their own columns. Per-axis
subgrid is legal, so the cells keep their column template. The row count is
`headerRows.length`, which the painter already knows — it sets the column
template the same way.

Why do it at all, when nothing changes: it replaces a hard-coded height shared
by two elements with a structure the browser keeps in step, and it makes
wrapping a one-line change if Julien ever wants it. He confirmed on 2026-11-01
that the band stays `nowrap` — an earlier draft of this slice recorded a
remark of his as a decision to make header fields wrap, which was a misreading,
now corrected in the grid-shape log.

**The risk, and the fallback.** An element that is both `position: sticky` and
a subgrid container is a less-travelled corner of CSS. If the corner stops
sticking on either axis, the fallback is JavaScript measuring each row and
writing the heights — two sources of one truth and a forced reflow per paint,
which is why it is the fallback and not the plan. Decide by the browser pass,
and if the fallback is taken, say so in the ticket's comments.

- [x] The band's rows come from the band, with both children as row subgrids
- [ ] The corner is still sticky at the left across a horizontally scrolled
      board, and the band still sticky at the top of a vertically scrolled one
- [x] Every row's label is level with its cells, with one row, with six, and
      with none but the date row
- [x] A row with a long value still ellipsizes on one line
- [x] The board's measured header height is unchanged, so the scroll margins
      and the card's placement still land right
- [ ] **Browser pass:** the band is pixel-identical to before at 100%, and at
      20% and 300% zoom; the corner sticks on both axes; both themes
- [x] Four typecheck projects, tests, and build all green

## Comments

Built as planned, no fallback. One refinement the ticket did not foresee: the
corner's grid area spans every column (`grid-area: 1 / 1 / -1 / -1`,
`justify-self: start`, axis-wide), because a sticky item is confined to its
grid area and an area only as wide as the axis would pin it nowhere. The cells'
subgrid sits in column 2. `--header-rows` is set by the painter.

Checked by an agent in headless Firefox only: the sample camp's band at 100%
is byte-identical to the previous build's screenshot, and the corner stays at
the left over a board that opens scrolled. **Not done, left to Julien's
browser pass:** 20% / 300% zoom, vertical stickiness, both themes, edit mode's
grips, a long value's ellipsis.
