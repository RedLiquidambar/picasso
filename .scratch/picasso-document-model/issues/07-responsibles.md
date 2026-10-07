# 07: Responsibles

**What to build:** A leader can maintain a curated list of Responsibles
(an initial and a full name), assign one to an Activity, and add a new
person on the fly mid-assignment without going somewhere else first. An
Activity references a Responsible by id rather than storing free text, so
renaming a person once is reflected through every Activity that references
them.

**Blocked by:** 04 (Activities — place, move, resize). Independent of
05–06; can run in parallel with them.

**Status:** resolved

- [x] A Responsible can be added (fresh stable id, initial, full name) to
      the document's curated list
- [x] An Activity can be assigned a Responsible via `responsibleId`, and
      unassigned
- [x] Adding a Responsible and assigning them to an Activity composes as
      one on-the-fly flow (add, then reference the returned id)
- [x] After renaming a Responsible, resolving any referencing Activity's
      `responsibleId` yields the new name — nothing about the person is
      duplicated onto Activities
- [x] Responsible operations follow the pure-mutation contract

## Comments

Done 2026-09-09, TDD (3 cycles). API mirrors the Category one:
`addResponsible` mints the id and APPENDS (so the on-the-fly flow reads it
back from the tail — no special `{doc, id}` return shape invented for this
one collection), assignment both at creation (`addActivity`'s optional
`responsibleId`, validated) and after (`setActivityResponsible`, null
clears), and `renameResponsible` edits initial and/or name in place while
the id never moves. Nothing about a person is ever copied onto an
Activity, so one rename is the rename everywhere.

Follow-up (same day, Julien's request): `removeResponsible` now exists.
It cascades — the person goes, and every activity that referenced them is
unassigned — rather than refusing while references remain, so the result
is a document `validatePlanning` still accepts. See docs/DECISIONS.md
(2026-09-09). 44/44 tests, typecheck green.
