# 04: Undo by rebasing the stacks

**Parent:** `../spec.md`

**What to build:** with others present, Ctrl+Z undoes what *I* did and nothing anyone else did. When a remote batch is applied, the values the current document actually adopted are written into every snapshot of the undo and redo stacks where the node exists; remote creations are added to all of them and remote deletions removed from all. No conflict rule is replayed on a snapshot. An undo is then an ordinary edit, diffed against the current document and sent like any other change. A property someone else changed since is already equal in the snapshot, so the undo leaves it alone and a message says so. Undoing the creation of an activity others edited since deletes it, with their work. Alone, nothing is rebased and nothing changes.

**Blocked by:** 02

**Status:** built, browser pass for Julien (the « Annulé, sauf N… » message)

- [ ] After a remote edit, Ctrl+Z leaves the remote edit in place and reverses only my own
- [ ] Ctrl+Z on a property someone else changed since changes nothing for that property and says so in the message area
- [ ] Undoing the creation of an activity others edited since removes it; Ctrl+Y follows the same rules
- [ ] Two replicas pressing Ctrl+Z close together in the random test end identical and neither undoes the other's work
- [ ] In the random test, every snapshot of every undo and redo stack of every replica is a valid planning after every remote batch
- [ ] Solo, the snapshots are the same objects as before and every existing undo test passes unchanged
- [ ] `DECISIONS.md` entry and `collab-design.md` point 2 updated
- [ ] `npm run typecheck` and `npm test` pass
