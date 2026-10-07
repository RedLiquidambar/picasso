# 01: Prefactor — the painter stops computing geometry

**What to build:** Nothing a leader can see. The board renders exactly as it
does today, and that is the whole acceptance test.

Today the painter multiplies minutes by a scale of its own and builds each
activity's rectangle inline. That arithmetic is about to acquire an inverse —
editing needs pixels turned back into a Day, a Track and a time — and two
copies of geometry that must agree will not stay agreeing. So the forward
direction moves into the board module beside `layoutBoard`, as a small pure
function from a laid-out box plus a scale to a rectangle, and the painter
calls it instead of computing.

The inverse half deliberately does NOT arrive here. It would have no caller
and no way to be proven; it comes with the drag that exercises it, where a
test can assert that a gesture lands where the painter would have drawn it.

The painter also starts stamping each activity box with its activity's
identifier. "Which box did I grab" is a DOM question and will stay one; "where
does it land" is arithmetic and will stay that. Both halves of the editor need
this one attribute and nothing else from the markup.

**Blocked by:** None (can start immediately).

**Status:** done

- [x] A pure function in the board module answers an activity box's rectangle
      from the box and a scale, and is exported alongside the layout.
- [x] The painter uses it for every activity box and computes no geometry of
      its own beyond the scale multiplication the module cannot own.
- [x] Every activity box carries its activity's identifier as a data
      attribute.
- [x] The existing board tests pass untouched. If one needs changing, the
      boundary is wrong — that is a signal, not a licence to edit the test.
- [x] Typecheck, test and build are green, and the board is visually identical
      in a browser: same column widths, same box positions, same gutters.

## Comments

**2026-10-07 — implemented, branch `editor/editing-foundation`.**

`boxRect(box, pxPerMinute)` lives in `src/board/hit.ts` — the module decision 30
names, created now with only its forward half and a header saying in so many
words that `hitBoard` is missing on purpose, so the next reader does not take the
empty file for an oversight. The alternative, a `rect.ts` the drag would later
have to merge or import across, costs a file move to say the same thing. It is
re-exported from `layout.ts`, which calls itself the board module's only entry
point; the painter therefore imports it from `layout.ts` like everything else.

**The rectangle is in columns across and pixels down**, and that is the decision
the ticket left open. The spec sketches `{ left, top, width, height }`, which
would need a column's width as a number — and on screen that is `7rem` in the
stylesheet, which the painter has never measured and does not want to: CSS grid
places the box from `column`/`span` and resolves the lane as a percentage of the
grid area. So `BoxRect` carries `column`, `span`, `lane`, `lanes` horizontally
and `top`/`height` in pixels, plus `labelShift` — a band's name moved past what
sits on it, which is the same arithmetic even if it is not the outline. The
inverse loses nothing by this: `hitBoard` answers a Day, a Track and a time, and
a column index is exactly what a Day and a Track are; a lane has no inverse at
all. When the drag brings its `BoardMetrics`, `boxRect` takes
`metrics.pxPerMinute` — the one field a painter needs.

What stayed in the painter is the stylesheet's own vocabulary, not geometry: the
`+1` because CSS counts grid lines from 1, and the 1px `--edge` compensation for
the rule a column draws down its left side, which is a fact about this
stylesheet and would be false for print. The time axis keeps its own `px()`:
gridlines and the grid's height are not activity boxes.

The stamp is `data-activity-id`, as decision 31 and story 58 spell it — not the
prototype's shorter `data-id`, which was a prototype's own namespace.

**Verification.** Four typechecks, 218 tests (213 before, five new in
`tests/board-rect.test.ts`) and the build pass. For "identical in a browser",
two mechanical checks stand in for the hand the agent does not have: the sample
camp rendered headless in Firefox gives a screenshot **byte-identical** to the
one taken before the change, and the painted DOM, dumped through a throwaway
stub-`document` harness, differs from the baseline in exactly one way — the new
`data-activity-id` on each of the 335 boxes. Every `--offset`, `--height`,
`--lane`, `--lanes`, `--edge` and the one `--label-shift` the sample produces
(`0.3333333333333333`) match character for character.

Still wanting a human's eye: the dark theme, the print preview, and a real
scroll — one headless screenshot at 1600×1200 shows the light theme and the top
left of a twelve-Day camp, and nothing in this change is theme- or
scroll-dependent, but nothing proved that either.

**Deliberately not done:** the inverse, `hitBoard`. It has no caller and no way
to be proven before the drag (ticket 05) exercises it.
