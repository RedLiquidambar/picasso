# 05: Categories + computed prefix

**What to build:** A leader can define Categories (label, color, and a
`numbered` flag) and assign one to an Activity so it displays with a
consistent color. For a numbered Category (AC, VC, SC…), the display
prefix — e.g. "AC 2.1" — is computed live by a pure function, never stored
on the Activity (see docs/DECISIONS.md, 2026-09-06): short code + day
ordinal + per-day sequence among same-Category activities sorted by start
time. Non-numbered Categories (meals…) show the typed label exactly as
written, with no prefix. For a numbered Category, its `id` is the literal
displayed prefix text (e.g. `"AC"`).

**Blocked by:** 04 (Activities — place, move, resize).

**Status:** resolved

- [x] A Category can be added (id, label, color, `numbered` flag) and
      assigned to an Activity via `categoryId`
- [x] `computeActivityPrefix` returns `` `${category.id} ${dayOrdinal}.${seq}` ``
      for a numbered Category, where `dayOrdinal` is the Day's 1-based
      position in `grid.days` and `seq` the Activity's 1-based position
      among same-Category activities on that same `dayId` (not `endDayId`),
      sorted by `start`
- [x] The computed number reflects current order: adding activities out of
      chronological order, or moving one earlier/later, renumbers correctly
      with nothing persisted
- [x] `computeActivityPrefix` returns `null` for an Activity with a
      non-numbered Category or with no Category
- [x] The prefix appears nowhere in the serialized document
- [x] Category operations follow the pure-mutation contract

## Comments

Done 2026-09-09, TDD (3 cycles). API: `addCategory` takes a CALLER-CHOSEN
id (never minted — for a numbered Category the id IS the prefix, "AC";
plain ones use a readable slug, "repas"); duplicate ids throw. Assignment
both at creation (`addActivity`'s optional `categoryId`, validated) and
after (`setActivityCategory`, null clears). Equal start times keep
document order (stable sort) — no further tie-break invented. 22/22
tests, typecheck green.
