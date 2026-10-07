# 02: Days

**What to build:** A leader can add a Day to the planning with a date and a
label, so the schedule reflects each day of camp. Each Day gets a stable id
minted at creation and never regenerated or derived from content. This
ticket also locks in the mutation contract every later ticket inherits:
mutation functions are pure — they take a document value and return a new
one, never touching their input.

**Blocked by:** 01 (Scaffold + create an empty planning).

**Status:** resolved

- [x] `addDay` returns a new document whose grid contains the new Day with
      the given date and label
- [x] The new Day carries a fresh stable id
- [x] Days keep their insertion order in `grid.days` (this order is what
      later gives a Day its ordinal for numbered prefixes)
- [x] The input document is not mutated: it deep-equals a pre-call snapshot
      after the call
- [x] A Day starts with no Tracks of its own

## Comments

Done 2026-09-09, TDD (2 cycles; the order and purity tests pinned
behaviour the spread-based implementation already had). `addDay` does not
touch `modified` — stamping the save timestamp is the save layer's job,
and a mutation that rewrote it would make every deep-equal snapshot and
CRDT diff noisy. 7/7 tests, typecheck green.
