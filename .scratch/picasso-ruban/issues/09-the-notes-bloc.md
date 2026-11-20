# 09: The Notes bloc, and the markdown it renders

**Status:** done (browser pass pending: Julien)

**Blocked by:** 01, 07

**What to build:** somewhere to think, and the renderer the help page will one
day reuse.

**One note per planning** — `notes?: string` from ticket 01 (notes 319).
Per-Day comments already exist as a `text` Day field and are not this.

**The editing**: a `textarea` while focused, a rendered tree when blurred —
exactly the behaviour Julien described. The blur commits, as one undo entry.
Hidden by default; when shown, it shows **even when empty**, because a bloc you
type into must be visible precisely when there is nothing in it. `printOn` is
`'none'` by default and changeable.

**The renderer is a pure seam** (the spec's fourth): text in, a **tree of plain
data** out — never DOM nodes, so it compiles under the model's no-DOM project
and is tested in node like `layoutBoard`. `main.ts` paints that tree with
`createElement` and `textContent` only.

**The subset** (notes 320): headings (3 levels), bold, italic, inline code,
bullet and numbered lists, checkboxes as glyphs (ticked by editing the text,
not by clicking), links, quote, horizontal rule, hard line breaks. **No tables,
no footnotes, no images, and no raw HTML passthrough, ever.**

That last rule is not fussiness. A picasso is a self-writing HTML file that
travels between leaders, and a note rendered through `innerHTML` from a
document someone else edited is script execution inside a file holding a write
handle to the disk. Emitting a data tree and painting it with `textContent` is
what makes the rule structurally true rather than a promise. A library plus a
sanitiser was costed at 60–120 KB and refused; per-block live preview at 5–10×
and refused — this renderer is what it would reuse.

**Tests**: each construct; nesting; and the three refusals that matter — a raw
`<script>` stays text, a raw `<b>` stays text, a `javascript:` link is not a
link.

**Browser pass**: focus and blur round trip; a long note scrolling in a narrow
panel; the panel resized while editing.

## Done when

- [x] the bloc is hidden by default and, once shown, shows **even when empty**
- [x] it is a `textarea` while focused and a rendered tree when blurred; the blur commits as one undo entry
- [x] the renderer emits **plain data, never DOM nodes**, and compiles under the no-DOM project
- [x] every construct of the subset renders, including nesting
- [x] a raw `<script>` stays text, a raw `<b>` stays text, and a `javascript:` link is **not** a link
- [x] nothing in the painting path uses `innerHTML` — `createElement` and `textContent` only
- [x] `printOn` is `'none'` by default and can be changed
- [ ] **browser pass**: focus/blur round trip; a long note scrolling in a narrow panel; the panel resized while editing
- [x] four typecheck projects, `npm test`, `npm run build` green
