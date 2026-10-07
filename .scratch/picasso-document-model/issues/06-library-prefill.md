# 06: Library prefill

**What to build:** A leader can maintain a Library of reusable activity
presets — a name, a default duration in minutes, and a default Category —
embedded in the planning document itself (never shared externally: a single
file remains everything you need). Creating an Activity from a Library
entry prefills its label, duration, and Category, so a typical activity
("SC Raid", "Déjeuner") never has to be retyped. A Library entry is a
preset catalog item, distinct from a Category (a color-coding taxonomy) —
see CONTEXT.md.

**Blocked by:** 05 (Categories + computed prefix) — an entry carries a
default `categoryId`.

**Status:** resolved

- [x] A Library entry can be added (fresh stable id, label, `categoryId`,
      `defaultDurationMinutes`) and lives inside the document's `library`
      collection
- [x] Creating an Activity from a Library entry at a given Day/Track/start
      yields an Activity with the entry's label and Category, ending
      `defaultDurationMinutes` after its start
- [x] The created Activity is a normal Activity: it can then be moved,
      resized, and recategorized with no remaining tie to the entry
- [x] Library operations follow the pure-mutation contract

## Comments

Done 2026-09-09, TDD (3 cycles). `addActivityFromLibrary` delegates to
`addActivity`, so placement validation and the fresh-id rule come for
free and the result carries no reference to the entry. One decision: a
prefill whose computed end would pass 24:00 THROWS (`… runs past 24:00`)
rather than wrapping — a TimeOfDay can't say "25:00", and silently
minting a midnight span from a preset drop would surprise everyone; the
UI shortens or repositions instead. 25/25 tests, typecheck green.
