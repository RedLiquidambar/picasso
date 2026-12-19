# 03: Saving under remote edits

**Parent:** `../spec.md`

**What to build:** saving stays right when others write. `markSaved` stops searching the undo stack for the document that was sent and uses the revision counter instead, so an edit made during a write stays unsaved even when remote changes arrive in the meantime. A change from another person marks the file unsaved, in every mode. The « file changed on disk » guard treats a changed file whose content equals the document on screen (the « modified » stamp ignored) as the new baseline with no dialog, and behaves exactly as today for any other change. A saved file carries nothing of the sync: no key, no engine state.

**Blocked by:** 01

**Status:** done, browser pass for the disk guard still to do

- [ ] With a remote change arriving between « start saving » and « saved », the document is correctly reported unsaved when it differs from what was sent, and saved when it does not
- [ ] A remote change marks the file unsaved in Lecture and in Édition, and the leave-the-page warning follows
- [ ] A disk file equal in content to the screen is adopted as baseline with no dialog; a different one raises the existing dialog with its three choices unchanged
- [ ] A document saved from a replica holds no sync state and no key; a legacy `collab` section already in a file is left alone
- [ ] The existing save-race and disk-change tests pass unchanged
- [ ] `DECISIONS.md` entry; `collab-design.md` points 6, 10 and 12 updated (point 10's rule is replaced, said so)
- [ ] `npm run typecheck` and `npm test` pass
