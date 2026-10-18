# 02: A colleague's newer file is never overwritten

**What to build:** opening a file that was saved elsewhere since the last
session (typically on a shared folder) never offers stale local work over it.
When the newest entry's base differs from the file just opened, no Restore is
offered. The stale head is frozen as an ordinary version and the file's
content is recorded as the newest version, so both states appear in History.
A one-line notice — "This file was changed elsewhere since your last session
— your earlier work is in History" — is shown only when unsaved work was
actually shadowed, not on every foreign-file opening.

**Blocked by:** 01

**Status:** done, browser pass pending

- [ ] Controller tests: file changed elsewhere after unsaved work offers no
      banner, freezes the stale head, records the file as newest, and reports
      the notice; the same with no unsaved work reports no notice; reopening
      afterwards offers nothing
- [ ] A hash mismatch caused only by a different `modified` stamp is not
      treated as a change elsewhere
- [ ] In a browser: edit and kill the tab, change the file on disk between
      sessions, reopen — no banner, the notice appears, nothing is lost
- [ ] `npm run typecheck`, `npm test` and `npm run build` pass
