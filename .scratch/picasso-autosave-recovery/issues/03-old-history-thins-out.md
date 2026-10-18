# 03: Old history thins out instead of piling up

**What to build:** the history keeps depth where it is useful. After each
insertion one pure function decides what survives: the five newest, then the
newest of each local calendar day for twelve days, then the newest of each
week (Monday to Sunday) for three weeks — twenty at most. Entries older than
about five weeks are pruned at boot. Nothing else is ever removed by the
policy, and a day or week with no edits simply has no entry.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Controller tests over long fake timelines yield exactly 5 newest + one
      per edited day for 12 days + one per week for 3 weeks, never more than
      20, across local day and week boundaries and a local-timezone change of
      date
- [ ] The newest of a day survives, not the first; skipped days leave no gap
      entries
- [ ] Entries older than the maximum reach are dropped at boot
- [ ] Interim behaviour from ticket 01 (a plain cap) is replaced, not
      layered on top of
- [ ] `npm run typecheck`, `npm test` and `npm run build` pass
