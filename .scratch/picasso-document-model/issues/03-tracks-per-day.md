# 03: Tracks, per Day

**What to build:** A leader can add, rename, and remove a Track within one
specific Day without affecting any other Day's tracks — so a hike day can
have a single track while a base-camp day has parallel tracks by patrol.
A Track belongs to exactly one Day and has no identity that carries across
Days (see CONTEXT.md).

**Blocked by:** 02 (Days).

**Status:** resolved

- [x] `addTrack` adds a Track (fresh stable id, label) to the named Day
      only
- [x] Renaming a Track changes that Track's label and nothing else in the
      document
- [x] Removing a Track removes it from its Day only
- [x] After any track operation on one Day, every other Day's tracks
      deep-equal what they were before
- [x] Track operations follow the pure-mutation contract (new document
      returned, input untouched)
- [x] Addressing a Day that doesn't exist fails predictably (no silent
      no-op that returns a corrupted document)

## Comments

Done 2026-09-09, TDD (4 cycles). "Fails predictably" resolved as THROW
(`no Day with id …` / `no Track with id … on Day …`) — a silent no-op
would hand back a document the caller believes changed; same convention
for every later reference-taking mutation. Internal `withDay()` helper
carries the lookup+replace shape rename/remove reuse. 11/11 tests,
typecheck green.
