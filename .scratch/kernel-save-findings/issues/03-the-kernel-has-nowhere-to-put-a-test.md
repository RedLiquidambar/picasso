# 03: The kernel has nowhere to put a test

**What to build:** A place where a test of shared kernel behaviour can live,
run, and be typechecked — so that a kernel fix can leave a regression guard
behind instead of only a commit message.

Found while implementing ticket 01. The fix there was verified with seven
cases at the kernel's own exported seam, and every one of them ran green in
node — but none of them could be committed:

- the kernel has no package manifest and no test runner of its own, so there is
  no command that would ever run such a file;
- the only runner in the repo belongs to the app, and its glob does not reach
  outside the app;
- putting the test in the app's test directory poisons the DOM-free TypeScript
  project on purpose-built grounds: that project deliberately omits the DOM
  libraries so "the model touches no DOM" stays compiler-checked, and a test
  importing the kernel's save module drags DOM-dependent code into it;
- a test directory inside the kernel would not be typechecked either — the
  kernel's project includes only its source, and node's type definitions are
  not resolvable from there, so importing a test runner fails to compile.

So the shared zone — the code whose breakage bricks files already on someone's
disk — is the one zone with no test coverage at all. The platform document
already asks for a convergence sieve over the CRDT before any change to it
merges; that has nowhere to live either.

Decide the shape and build it: a manifest and runner for the kernel, or a
repo-level workspace serving both, or a third project in the app that carries
DOM libraries and is allowed to import the kernel. Each has consequences for
how dependencies are installed and how a worktree gets them, which is why this
is a ticket and not a side-effect of someone's fix.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] One command runs kernel tests, and it is discoverable from the repo's own
      documentation rather than only known to whoever wrote it.
- [ ] Kernel tests are typechecked, including their use of the test runner.
- [ ] The DOM-free guarantee over the app's model survives untouched — adding
      kernel tests must not be what weakens it.
- [ ] The seven filename cases from ticket 01 are committed as the first tests,
      red against the pre-fix filter and green after it.
- [ ] A fresh worktree can run the kernel tests after the documented setup.
- [ ] The platform document's requirement of a CRDT convergence sieve is either
      satisfied or pointed at this runner as the place it will live.

## Comments

**2026-09-26 — partially addressed (`543a0ec`), still open.** Julien asked for
the test to sit next to the code for now, so it does: the eight filename cases
are committed beside the module they cover, the app's runner reaches them
(211 → 213 tests), and they are typechecked by a project of their own.

Two of this ticket's criteria are met — kernel tests run by one command, and
they are typechecked. The DOM-free guarantee survives, and so does a second one
worth naming: the kernel's own project now *excludes* test files, so kernel
source still cannot use `process` or `Buffer` and typecheck.

What is still owed, and why this stays open: the kernel's test project reaches
into `picasso/node_modules` for node's type definitions, because the kernel has
no manifest of its own. That is a layering inversion — the shared base pointing
at the app that depends on it — tolerated deliberately, commented on site, and
to be undone when the kernel gets dependencies of its own. A fresh worktree also
still needs the app's dependencies symlinked before any of it runs.
