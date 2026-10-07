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

**Status:** ready-for-agent

- [ ] A pure function in the board module answers an activity box's rectangle
      from the box and a scale, and is exported alongside the layout.
- [ ] The painter uses it for every activity box and computes no geometry of
      its own beyond the scale multiplication the module cannot own.
- [ ] Every activity box carries its activity's identifier as a data
      attribute.
- [ ] The existing board tests pass untouched. If one needs changing, the
      boundary is wrong — that is a signal, not a licence to edit the test.
- [ ] Typecheck, test and build are green, and the board is visually identical
      in a browser: same column widths, same box positions, same gutters.
