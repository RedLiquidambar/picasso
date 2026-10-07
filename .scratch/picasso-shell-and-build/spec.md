Status: ready-for-agent

# Picasso app shell and single-file build

## Problem Statement

Picasso's whole premise is a single HTML file that carries its own
planning, opens from `file://`, and rewrites itself when you save. None of
that exists. `picasso/` contains a document model and its tests — five
files, no shell, no build, nothing that can be opened in a browser. The
build pipeline that produced Bento's single-file shells was removed with
`scripts/` when this repo was cut, and `docs/RELEASING.md` says it must be
re-implemented.

Two things follow. Julien has no artifact at all: he cannot open a
picasso, cannot see one, cannot save one, and the model that took nine
tickets to build is unreachable code. And the project's own bar for
calling work done — CLAUDE.md: *"the single-file build succeeds, the
feature was tried in a real browser (not just read in the code)"* — is
currently unmeetable, so every future ticket, starting with the grid
renderer, would have to be accepted on faith.

## Solution

Build the file and the boot loop, and nothing more. `npm run build`
produces one self-contained `picasso.html`: the runtime inlined as a
single module script plus a single style block, no external requests, and
an embedded document block that is empty in a fresh shell. Opening that
file reads the embedded planning (or starts an empty one), validates it,
and mounts a deliberately minimal panel — the planning's title and its day
/ track / activity counts, plus a save control. Saving rewrites the same
file in place through the File System Access API, falling back to a
download, using the save machinery already sitting unused in the kernel.

The panel is a placeholder on purpose. It proves the loop end to end — a
file that opens itself, reads itself, and saves itself — while leaving the
grid renderer to its own spec, so this work cannot quietly turn into the
renderer before that design is settled.

Guarding it, one test seam: a gate that inspects the built file and
enforces the PLATFORM.md §2 contract, which is what keeps a saved planning
openable at all.

## User Stories

1. As a leader, I want a single `picasso.html` file I can double-click, so
   that I can use Picasso without installing anything or being online.
2. As a leader, I want that file to work from `file://`, so that it keeps
   working on a laptop with no network at camp.
3. As a leader, I want the file to contain my planning, so that sending
   the file to someone sends the planning with it.
4. As a leader opening a fresh shell that carries no planning, I want a
   usable empty planning rather than an error, so that a downloaded file
   is a working starting point.
5. As a leader, I want the window title to name my planning, so that I can
   tell two open picassos apart.
6. As a leader, I want to see that the file really loaded my planning —
   its title and how many days, tracks and activities it holds — so that I
   can trust the file before the editor exists.
7. As a leader, I want a save control, so that I can write my changes back
   without knowing which browser API is involved.
8. As a leader on a Chromium browser, I want saving to rewrite the same
   file on disk, so that I don't accumulate `picasso (3).html` copies.
9. As a leader on a browser without that API, I want saving to download a
   copy, so that saving never simply fails.
10. As a leader, I want the downloaded copy to be named after my planning,
    so that I can find it again.
11. As a leader, I want the keyboard save shortcut to save the planning
    rather than let the browser save the page, so that the reflex does the
    right thing.
12. As a leader, I want the file to follow my system's light or dark
    setting, so that it doesn't glare at me in a tent at night.
13. As a leader, I want the interface in French, so that it matches the
    people I hand it to.
14. As a leader whose file was hand-edited or corrupted, I want to be told
    what is wrong when it opens, so that I learn about it before I overwrite
    good data with a broken save.
15. As a leader, I want opening an old picasso to run that file's own
    runtime, so that a file that worked at last year's camp still works.
16. As a developer, I want one command that produces the shipping file, so
    that building isn't a remembered sequence of steps.
17. As a developer, I want the built file to make no external requests, so
    that the offline and privacy promises are structural rather than
    aspirational.
18. As a developer, I want the document block to be plain readable JSON in
    the file, so that a planning can be inspected or rescued with a text
    editor.
19. As a developer, I want the build to fail loudly when the produced file
    breaks the document-block contract, so that a shell that would corrupt
    saved plannings never ships.
20. As a developer, I want the runtime to never contain a literal script
    close, so that inlining it can't truncate the file.
21. As a developer, I want the JSON in the document block escaped so it
    cannot close its own script tag, so that a planning containing markup
    in a label can't break the file.
22. As a developer, I want a document written into the block and read back
    out to be unchanged, so that the save/open cycle is lossless.
23. As a developer, I want the boot path to go through the existing model
    validation, so that the file's own invariants are checked at the one
    moment it matters.
24. As a developer, I want the shell to declare its app identity to the
    kernel at boot, so that kernel modules behave as Picasso rather than
    generically.
25. As a developer, I want editing state to stay out of the saved file, so
    that only the planning JSON changes between two saves.
26. As a developer, I want the mounted panel to be trivially replaceable,
    so that the renderer spec can take its place without unpicking the boot
    path.
27. As a developer, I want the built file small enough to mail, so that
    sharing a planning stays a one-step act.

## Implementation Decisions

- Four modules, matching the runtime layout already sketched in
  `docs/architecture.md` §4: a boot entry point, an app-side save façade
  over the kernel's save module, the existing document model, and a
  placeholder view. The store, the renderer and the editor are named there
  too but are not built here.
- The build is esbuild — already a dev dependency of `picasso/` — bundling
  the runtime to a single ES module and inlining it, with the CSS, into an
  HTML template. One npm script produces the artifact. No bundler config
  file format, no plugin ecosystem, no external asset references of any
  kind: a build whose output fetches something has failed.
- The file's anatomy is fixed by `docs/architecture.md` §1 and
  `docs/PLATFORM.md` §2 and is not open for reinterpretation: a document
  block of type `application/picasso+json` at the id `picasso-doc`,
  carrying the planning as plain JSON with every `<` escaped, and a runtime
  that contains no literal script close anywhere.
- Boot order: capture the pristine shell before any DOM mutation, read the
  embedded document text, parse it, validate it with the model's
  `validatePlanning`, then mount. Capturing first is what lets the editor
  mutate the DOM freely later without polluting what gets saved.
- An absent or empty document block is not an error: it yields a new empty
  planning, so a freshly downloaded shell is a working starting point.
- A document that fails validation stops the boot with a readable report
  of what failed rather than mounting over broken data. The reasoning is
  the one already recorded for `validatePlanning`: with no server to repair
  anything, a bad file must be legible at the moment it opens, and must not
  be silently overwritten by the next save.
- App identity is declared to the kernel once at boot, before any kernel
  module is used. The release manifest URL has no home yet, so it is
  configured as a placeholder and the update check is deliberately not
  wired — the signing key in the kernel is still Bento's, a release blocker
  already recorded in DECISIONS.
- Saving goes through the kernel's existing save module rather than any new
  implementation: in-place rewrite where the File System Access API exists,
  download otherwise, with the filename derived from the planning title.
  The keyboard save shortcut is intercepted so it saves the planning
  instead of the browser saving the page.
- The mounted view is a placeholder by contract: planning title, day,
  track and activity counts, and a save control. It reads through the model
  and holds no editing state. Everything it does must remain true when the
  renderer replaces it.
- Interface text goes through the kernel's `t()` from the start, French as
  the displayed language, so that adding a catalog later is not a sweep
  through hand-written strings. Interface language never enters the
  document format.
- Theme follows the kernel's light/dark module — a reader preference, never
  document data.
- The document's `modified` timestamp is refreshed on save; nothing else
  about the planning is touched by the shell.

## Testing Decisions

A good test here asserts on what the artifact *is*, not on how it was
produced. The build's internals — which flags esbuild got, how the template
was assembled — are free to change; what must not change is the shape of
the file that comes out, because that shape is what every saved planning
depends on.

- **One seam: the built file.** The suite runs the build, then reads the
  produced HTML as text and asserts the PLATFORM.md §2 contract on it. This
  is Bento's `shell-gate.mjs` reborn as a test rather than a script, and it
  is the only new seam this spec introduces.
- What the gate checks: the document block is present, at the expected id
  and type, and its content is plain readable JSON; no literal script close
  appears anywhere outside a place that can't break parsing; the runtime is
  inlined with no external references; a planning written into the block and
  read back out is deep-equal to the original, including one carrying
  angle brackets and quotes in a label; a shell with an empty block yields
  an empty planning.
- Prior art is the model's own suite: plain synchronous assertions on plain
  data, no mocks, no DOM, run by the same test command. The gate follows it
  — string and JSON assertions on a build output, nothing stubbed.
- Deliberately *not* automated: that the file opens, mounts and saves in a
  real browser. That would mean a headless-browser dependency, the first in
  this repo, and it was weighed and declined for now. It stays a manual
  check, and it is part of the definition of done for every ticket here per
  CLAUDE.md — the browser check is the bar, the gate is the regression net.
- The model's existing tests must keep passing untouched. If wiring the
  shell requires changing the model's public API, that is a signal the
  boundary is wrong, not a licence to edit the tests.

## Out of Scope

- The grid renderer, the drag-and-drop editor, phone mode and PDF export —
  each its own spec. The placeholder view exists precisely so this work
  doesn't drift into them.
- The store, undo/redo, and selection. The placeholder doesn't mutate the
  planning, so it needs none of them, and the store's shape is entangled
  with a question this spec shouldn't settle: snapshot undo versus the
  per-property operations the CRDT layer wants.
- The signed release pipeline in `docs/RELEASING.md` — key generation,
  payload signing, release assembly, manifest hosting, shell compression.
  It needs a Picasso keypair and a hosting decision first, and it is a
  separate spec.
- The update check. The kernel implements it; wiring it before a Picasso
  signing key exists would mean a Picasso file trusting manifests signed by
  Bento.
- Autosave, version history and crash recovery. The kernel implements them;
  wiring them is small but is genuinely additional surface, and the loop
  worth proving first is open → read → save.
- Live collaboration. The CRDT engine and relay exist; binding them to this
  document shape is separate work.
- Encryption at rest, sharing links, and the save-purpose variants (copy,
  backup, share) the kernel supports.
- Any change to `kernel/`. If something there turns out to be unusable as
  is, that is a finding to report, not a patch to make in passing — the
  kernel is a shared zone.

## Further Notes

- This spec exists because the model spec finished and left nothing
  runnable. It is deliberately unglamorous and deliberately small: its
  value is that afterwards, every later ticket can be *seen* working, which
  is the standard CLAUDE.md already sets and that nothing in this repo can
  currently meet.
- It also front-loads the parts of the file format that are expensive to
  get wrong later. The document-block contract is what a saved planning
  depends on forever; discovering a flaw in it after files exist in the
  wild is the one mistake PLATFORM.md is written to prevent.
- Sequencing note for whoever picks up the renderer: do this first, then
  hold the grill session on the renderer with a real file on screen. The
  open question there — whether one renderer honestly serves the editing
  grid, phone mode and print — is much easier to argue about against
  something you can look at.
