# 05: Record the decisions

**What to build:** nothing a leader can see. The slice's decisions are
written where the next session will read them, as ticket 09 did for the
previous slice: a dated `docs/DECISIONS.md` entry covering one store instead
of two, the live head, the content-hash boot rule and why not a machine hash
or a timestamp, the retention tiers, Discard as a version, and the kernel
compatibility exception (no shipped file exists yet). `docs/PLATFORM.md` §4
is updated to the single stream, and the status text in `CLAUDE.md` moves
autosave and recovery from "next steps" to done, with the next steps list
adjusted. A notes file for the slice records what the browser passes covered.

**Blocked by:** 01, 02, 03, 04

**Status:** ready-for-agent

- [ ] `docs/DECISIONS.md` has the dated entry, append-only
- [ ] `docs/PLATFORM.md` §4 no longer describes a separate recovery snapshot
- [ ] `CLAUDE.md` status and next steps are current
- [ ] The browser passes of tickets 01, 02 and 04 are noted as done by hand,
      with what was tried
