# 02: The shell gate

**What to build:** The one new test seam of this spec — a suite that runs
the build and asserts the docs/PLATFORM.md §2 contract on the file that
comes out. Bento's `shell-gate.mjs` reborn as a test rather than a release
script, because this contract is what every saved planning depends on
forever, and a shell that breaks it would corrupt files that already exist.
Assertions are on the artifact as text and JSON: no mocks, no DOM, no
headless browser (weighed and declined — the browser check stays manual).

**Blocked by:** 01 (the single-file build) — there is nothing to inspect
until the build produces a file.

**Status:** resolved

- [x] The suite builds the shell itself, then reads the produced file —
      it never asserts on build internals (flags, template assembly), only
      on the output
- [x] The document block is found by id and type, and its content is plain
      readable JSON
- [x] Every `<` inside the document block's JSON is escaped, so the block
      cannot close its own script tag
- [x] A planning written into the block and read back out is deep-equal to
      the original — including one whose labels contain `<`, `</script>`,
      quotes and accents
- [~] A shell whose document block is empty or absent reads as an empty
      planning, not an error — the gate asserts only that a shipped shell
      carries no planning; "reads as an empty planning" is boot behaviour
      and is asserted in ticket 03
- [x] No literal `</script>` appears anywhere it could truncate the file
- [x] The file references nothing external
- [x] The gate fails loudly and specifically: a broken contract names which
      rule broke, not just that the file differs
- [x] It runs under the same test command as the model's suite, which keeps
      passing untouched

## Comments

Done 2026-09-09. `tests/shell.test.ts` — 8 tests, run by the same
`npm test` as the model's suite (54 total now), building the shell itself
first so a stale artifact can never pass a gate for a broken build.

**Every assertion is proved to bite** — each was checked by breaking the
thing it guards and confirming the right test fails BY NAME. A gate that
has only ever been green is indistinguishable from one that asserts
nothing:

- block type changed (with the build's own check neutered, which otherwise
  refuses first) → the frozen id/type test
- a planning shipped inside the shell → the empty-shell test
- a second document block → the "exactly one" test
- external stylesheet (build guard neutered) → "reaches for nothing
  outside itself"
- a build placeholder left unreplaced, and an EMPTY runtime → the inlining
  test
- a raw close token injected into the bundle or the stylesheet after
  minification (the scenario the build's guards exist for) → "every
  raw-text element is closed exactly where the build meant it to be"
- splicing corrupted anything outside the block → the byte-identical test
- **the `<`-escaping removed from the splice** → the round-trip test AND
  the hostile-label test. That last one is what makes the round-trip
  non-tautological: it fails when the rule it depends on is gone.

The first version of this file claimed the same thing and was wrong: the
review found THREE assertions that could not fail — the runtime-inlined
check sliced to end-of-file so an empty runtime passed; the "no payload
carries a close token" pair sliced up to the first close token and then
asserted the slice lacked it (true by construction); and the
"nothing else disturbed" check compared only the half that `splice` builds
by definition. All three are rewritten above and now fail on the
reviewers' own repro steps. Worth remembering next time: the mutations I
ran only covered the assertions I thought to break.

Two honest limits, both worth knowing before ticket 04:

- **The writer under test is not the real one.** The kernel's writer
  (`kernel/src/save.ts`) needs a DOM, so the test restates the
  PLATFORM.md §2 escaping rule to splice a planning in. It therefore
  proves the FILE tolerates any planning, not that the kernel's
  implementation is correct — that gets exercised for real in ticket 04
  and in a browser. Nothing couples the two copies of the rule: if
  `save.ts` changed its escape, this gate would stay green. Worth a look
  when wiring 04.
- **Nothing here constrains the escaping of the SHIPPED file**, because a
  shipped shell carries no planning to escape. What is constrained is
  that the file tolerates one being spliced in.
- **The build's own guards shadow parts of the gate.** Break the template
  with an external `<link>` and the build refuses before the gate ever
  sees the file. The gate still earns its place: it checks the finished
  artifact rather than the inputs, and it is what remains if a build guard
  is ever removed. Verified by neutering each guard in turn.

The hostile planning used throughout carries a `</script>`, `</style>`,
markup, quotes, a backslash, accents and an emoji in its labels and title.
