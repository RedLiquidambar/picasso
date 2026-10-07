# 01: The single-file build

**What to build:** One command that produces `picasso.html` — a
self-contained file with the runtime bundled and inlined as a single module
script, the CSS inlined as a single style block, and an empty document block
of type `application/picasso+json` at the id `picasso-doc`. No external
references of any kind: a file that fetches something at open time has
failed its purpose. Anatomy is fixed by docs/architecture.md §1 and
docs/PLATFORM.md §2, not open for reinterpretation.

**Blocked by:** nothing. First ticket of this spec.

**Status:** resolved

- [x] One npm script builds the artifact from a clean checkout, with no
      steps to remember around it
- [x] The output is a single HTML file: runtime inlined, CSS inlined, no
      `src=`, `href=`, `@import`, `fetch` or font/image URL pointing off the
      file
- [x] It carries a document block at the id `picasso-doc`, type
      `application/picasso+json`, empty in a fresh shell
- [x] The bundled runtime contains no literal `</script>` — the one place
      that needs to emit that text builds it by concatenation
- [x] Opening the built file in a browser shows something (even a bare
      "chargement…") rather than a blank page or a console error
- [x] Build output is git-ignored: the artifact is built, never committed

## Comments

Done 2026-09-09. `npm run build` → `dist-single/picasso.html`, 1.4 kB,
already covered by the repo's `dist-single/` ignore rule. esbuild bundles
`src/main.ts` and minifies `src/style.css`; `shell.html` is the template
they are inlined into, so the file's anatomy stays readable instead of
being assembled inside a script.

Three things worth knowing for the next tickets:

- **Two TypeScript projects now.** The shell entry point touches
  `document`, so it can't live in the DOM-free project that keeps the
  model honest. `tsconfig.shell.json` compiles `src/` with DOM (and no node
  types); `tsconfig.json` covers everything else and EXCLUDES the shell —
  excluding rather than listing, because forgetting to exclude a shell file
  fails loudly while forgetting to include a model file would quietly stop
  covering it. See docs/DECISIONS.md.
- **Each esbuild minifier escapes the close token of its own host element**
  — `<\/script>` in JS, `<\/style>` in CSS — and not the other's. So both
  build guards are belts esbuild makes unreachable from source today; they
  stay because the guarantee belongs to the build, not to a minifier's
  current behaviour. The reachable check is ticket 02's gate.
- Inlining uses split/join, never `String.replace`: a `$&` in minified JS
  would be read as a replacement pattern and corrupt the bundle silently.
- External-reference checking covers the template and the CSS, never the JS
  bundle — minified JS legitimately contains `src=` and `fetch`, so
  grepping it would block tickets 04/06 while proving nothing.

`main.ts` only proves the page is reached ("picasso — chargement…") —
reading the document block and mounting a real view is ticket 03.
Verified in Firefox from `file://`: renders, styled, no console error.
46/46 model tests and typecheck (three projects) still green.

Reviewed on both axes before landing. Fixed from the review: the CSS guard
targeted `</script`, inert inside `<style>`, leaving `</style` unguarded
(and rejecting valid CSS); the external-reference check scanned the whole
artifact including minified JS, so an `iframe.src` would have failed the
build once ticket 04 needs one; `esbuild` was used without being a declared
dependency, working only because tsx hoists it; the DOM-free project pinned
a single filename; the placeholder DOM lacked `data-picasso-transient`
(PLATFORM.md §4). One review claim did NOT hold up and was checked against
the bytes rather than taken on trust: the build was said to ship a
truncated file when CSS contains `</style>` — esbuild escapes it, the
artifact keeps exactly one real `</style`, and no such file was ever
produced.
