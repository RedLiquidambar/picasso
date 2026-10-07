# 08: `validatePlanning`

**What to build:** A loaded document can be checked against the
`picasso/planning` invariants, so a malformed or hand-edited file fails
predictably at load time instead of corrupting the app at render time.
Validation covers structural shape and referential integrity across the
whole document, and honors the additive-format invariant: unknown or newer
fields are tolerated, never rejected (a file saved by a newer version of
the app must still validate — see docs/PLATFORM.md).

**Blocked by:** 06 (Library prefill) and 07 (Responsibles) — it validates
the full document shape the earlier tickets establish.

**Status:** resolved

- [x] A document freshly produced by the model's own functions validates
      clean
- [x] Required top-level shape and `format`/`version` are checked; extra
      unknown fields anywhere in the document are tolerated
- [x] Duplicate ids within a collection are reported
- [x] Every dangling reference is reported: an Activity's `dayId`,
      its `trackId` (which must resolve within that `dayId`'s own Tracks),
      `endDayId`, `categoryId`, `responsibleId`, and a Library entry's
      `categoryId`
- [x] A `trackId` that exists on a *different* Day than the Activity's
      `dayId` is reported (tracks are per-Day)
- [x] The result names what failed precisely enough to act on (not a bare
      boolean)
- [x] `validatePlanning` is pure and never modifies the document

## Comments

Done 2026-09-09, TDD (5 cycles). `validatePlanning(doc: unknown):
{ ok, problems }` — it takes `unknown` because the whole point is checking
what came off disk, and it reports EVERY problem rather than the first: a
hand-edited file usually has several, and surfacing them one save at a
time is miserable. Each problem is `{ path, message }`, the path
addressing the value the way you'd reach it in JS
(`activities[2].trackId`).

Additive tolerance, per PLATFORM.md §3: only fields the model knows are
checked, unknown ones anywhere pass untouched, and any whole `version` ≥ 1
is accepted — a file from a NEWER build must still open. `format` is the
one exact match.

Two judgement calls beyond the checkboxes: shape checking extends to
`"HH:MM"` times and `"YYYY-MM-DD"` dates (a garbage time is exactly the
kind of hand-edit that corrupts the renderer, which is what this function
exists to prevent — `24:00` is accepted as an end, since the model itself
can produce it); and a malformed entry's id is left out of the reference
sets, so a broken entry is reported once for its own shape instead of
again as everyone else's dangling reference. Same for a dangling `dayId`:
the `trackId` isn't also blamed, since there's no Day left to resolve it
on. 39/39 tests, typecheck green.
