# 02: Export the save-result type from the kernel

**What to build:** Nothing a leader sees — this closes a trap for whoever
writes the next app surface that saves.

The kernel's save function returns one of four outcomes, but that union is not
exported. An app therefore has two options: re-declare it and cast, or derive
it from the function's return type. Re-declaring is the dangerous one, and it
fails silently in the worst possible direction: the day the kernel adds a
fifth outcome, a **successful** save falls through a copied exhaustive mapping
and is reported to the user as a failure. Picasso avoids it today by deriving
the type, which cannot drift — but the missing export is what forced that
workaround, and the next app surface will meet the same choice.

Exporting the union is the whole change. The point is that no consumer should
ever have a reason to re-spell it.

This is a **kernel** change in the shared zone, and it touches the same module
as ticket 01, which is why it waits for it: `PARALLEL-WORK.md` §1 asks for one
coordinated kernel change at a time rather than two agents in one file.

**Blocked by:** 01 (same kernel module — serialised, not parallel).

**Status:** done

- [x] The save-result union is exported under its own name, so a consumer can
      name it without re-declaring it.
- [x] The app keeps compiling with no edit — its derived spelling stays valid,
      so adopting the exported name is a later, optional tidy-up rather than
      part of this change.
- [x] Nothing else about saving changes: the same four outcomes, the same
      values, the same behaviour on each path.
- [x] The kernel typecheck passes, and the app's typecheck, tests and
      single-file build pass untouched.

## Comments

**2026-09-26 — implemented (`04df811`, branch `kernel/save-findings`).**

The union is exported under its own name, with a comment saying why re-spelling
it is the dangerous option. The app was left alone: it still derives the type,
which stays correct, so adopting the exported name is an optional tidy-up
rather than part of a kernel change.

Verified that the exported name and the app's derived spelling are the same
type, by assigning in both directions in a throwaway file compiled under the
shell project and then removed. Three typechecks, 203 tests and the build pass;
no app file changed.

**2026-09-26 — review follow-up (`ef0acde`), and a deliberate deviation.** The
review pointed out that exporting the type made the app's own comment false: it
justified deriving `SaveOutcome` on the grounds that the kernel "does not export"
this type. So the only app in the repo contradicted the invariant the export
exists to establish, and the next reader was told something untrue about the
kernel.

Fixed in its own commit: `SaveOutcome` is now an alias of the exported type and
the comment tells the story in the right tense. This **deviates from this
ticket's criterion** that no app file change. That criterion was about the fix
not *needing* an app edit — still true — but leaving a comment in the repo that
asserts the opposite of reality is worse than stepping a hair outside scope.
