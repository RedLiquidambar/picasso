# 01: Scaffold + create an empty planning

**What to build:** A leader can create a new, empty picasso planning with a
title and get back a complete, well-formed `picasso/planning` document: the
kernel envelope (`docId` minted once via `crypto.randomUUID()`, `title`),
`format: 'picasso/planning'`, a `version` number, a `modified` timestamp,
a grid with sane defaults (start/end time, slot granularity, no days yet),
and empty `activities`, `categories`, `library` and `responsibles`
collections. The document is plain serializable JSON data.

This is also the prefactoring ticket: it establishes the `picasso/` module
and its dependency-free test wiring (in `kernel/`'s no-dependency spirit —
plain TS, typecheck + a standard runner, no browser, no DOM), so every
later ticket is purely "add a function + tests".

**Blocked by:** None (can start immediately).

**Status:** resolved

- [x] `createEmptyPlanning(title)` returns a document carrying the kernel
      envelope fields plus `format: 'picasso/planning'`, `version`, and
      `modified`
- [x] The returned document has a grid with default start/end times and
      slot granularity, and zero days
- [x] All collections (`activities`, `categories`, `library`,
      `responsibles`) exist and are empty
- [x] `docId` is a fresh uuid on every call, never reused
- [x] The document round-trips through `JSON.stringify`/`JSON.parse`
      unchanged
- [x] Typecheck passes and the test suite runs red→green from a clean
      checkout with no installed runtime dependency
- [x] Tests assert only through the module's public API (the seam
      confirmed in the spec)

## Comments

Done 2026-09-09, TDD (4 red→green cycles). `picasso/src/model.ts` holds
the full type set from the spec (Day/Track/Activity/Category/LibraryEntry/
Responsible/Grid/PlanningDoc) and `createEmptyPlanning`; grid defaults are
docs/format.md's (07:00–23:00, slotMinutes 15). The model deliberately
does NOT import kernel/src/doc.ts — KernelDoc is satisfied structurally,
keeping the module runnable by node without the kernel's DOM types. Test
wiring: `picasso/package.json` (devDeps only: typescript 5.6.3 pinned,
tsx, @types/node), `npm test` = tsx --test, `npm run typecheck` also
typechecks ../kernel per kernel/README.md.
