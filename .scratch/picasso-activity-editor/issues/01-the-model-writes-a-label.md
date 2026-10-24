# 01: The model writes a label, and writes to many

**Status:** ready-for-agent

**Blocked by:** None (can start immediately)

**What to build:** nothing a leader can see. The model gains the one function
this slice needs, and the three it already has learn to take several
activities at once — so that every later ticket writes a field the same way
whether one activity is selected or twenty (notes 162).

`setActivityLabel` is new. `setActivityCategory`, `setActivityResponsible`
and `setActivityTeam` widen their id argument to a **list**, following the
convention the last slice set with `removeActivity(doc, activityIds)`: a
singular name with a plural argument, one pass over the document, no loop in
the caller building a list for a loop inside the mutation (notes 86). Their
only callers today are `tests/group.test.ts` and `tests/model.test.ts`, which
update with the signature.

An empty label is legal and must stay legal: `validate.ts` types `label` as a
plain string with no non-empty rule, and notes 151 leans on that —
`Enter` on an empty name is how a deliberately unnamed activity is made.

**No format change.** The Library is deferred whole (notes 141), so
`doc.library` is neither read nor written, and `doc.version` does not move.

- [ ] `setActivityLabel` over one id, over several, with an unknown id (which
      throws, as `refs.ts` has every other setter do), with an empty list, and
      with an empty label
- [ ] The three widened setters over several ids, and with `null` to clear
- [ ] The existing model and group suites pass with their call sites updated
      and **no assertion about a document changed** — a diff that edits one is
      a diff that broke something
- [ ] `doc.library` untouched, `doc.version` still 1
- [ ] `npm run typecheck`, `npm test` and `npm run build` pass

**Browser pass:** not applicable. This is the only ticket in the slice that is
finished when the runner is green — everything else below needs a hand on it.
