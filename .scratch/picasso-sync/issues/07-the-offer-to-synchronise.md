# 07: The offer to synchronise

**Parent:** `../spec.md`

**What to build:** when another person is in the room, each of the two sees one blocking dialog: another user has opened the same file, do you want to synchronise your changes together? Accepting asks for a pseudonym (prefilled with the last used on this computer, kept on the computer, never in the file), puts the open document in the local history, adopts the room's state, and says where the old version went; from then on changes flow both ways. Declining makes the document a copy: a new `docId`, out of the room, the history entries copied to the new identity, and a message « Ce document devient une copie ». Identical contents ask nothing. The dialog waits for the end of the current gesture or open card, closes by itself if the other leaves, shows the other's pseudonym when they have already accepted, is asked once per arrival, and appears in Lecture too. With three people, the synchronised group is the ones who accepted.

**Blocked by:** 02, 03, 05

**Status:** built, tried by Julien with two tabs and two browsers on a local relay

- [ ] The offer is produced exactly when it should be (someone else present, content different, no prior answer for that arrival) and in no other case, for every combination of presence, content and answers in the room-of-replicas test
- [ ] Accepting puts the old version in the history, adopts the room, and the replicas end identical
- [ ] Declining yields a new `docId`, leaves the room, keeps a copy of the history under the new identity and leaves the old identity's history in place
- [ ] The dialog is held until the gesture or card ends, and closes if the other leaves
- [ ] The pseudonym is remembered per computer and absent from the saved file
- [ ] A third person who declines does not break the other two
- [ ] Two tabs of one machine behave as two people
- [ ] `DECISIONS.md` entry for the single dialog and the copy-on-decline; `collab-design.md` updated
- [ ] `npm run typecheck` and `npm test` pass; the dialog, in both modes, is listed for Julien's browser pass
