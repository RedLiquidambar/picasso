# 01: Two replicas converge on activities

**Parent:** `../spec.md`

**What to build:** the first thread through every layer. N in-memory replicas, each with a real store, the real sync session and a new Picasso adapter, connected by a fake transport that can delay, reorder, duplicate and cut frames. Creating, moving, resizing and deleting an activity on one replica shows on all the others, and they end identical, whatever the interleaving. This ticket builds the main test seam of the whole slice (the « room of replicas »), and the adapter's foundations: remote changes are applied to a *copy* and put into the store as a new current state that is not an undo entry; the planning is validated and repaired after every remote batch; repairs are deterministic; an activity's geometry (Day, Track, start, end) travels as one value; deletion beats a concurrent edit and an orphan activity disappears silently. The store also gains the monotonic revision counter that later tickets rely on. The engine is not otherwise changed.

**Blocked by:** None (can start immediately).

**Status:** done

- [ ] A test builds a room of at least three replicas of a sample planning with a fake transport that delays, reorders, duplicates and cuts frames, and drives them with the editor's own mutations
- [ ] Random concurrent create / move / resize / delete sequences, from a fixed seed (a failure replays), always end with every replica identical
- [ ] `validatePlanning` is true at every replica after every remote batch
- [ ] A move and a resize of the same activity at the same time give one of the two whole gestures, never a mix
- [ ] An activity added on a Track or Day another replica deletes at the same moment disappears, with no message
- [ ] Repairs create no random identifier: two replicas repairing the same problem produce the same result
- [ ] Applying a remote batch never changes an existing snapshot object; the store's immutability test still passes and no existing test changes
- [ ] The revision counter advances on every local mutation and every remote application
- [ ] `docs/DECISIONS.md` has the entry for this ticket's decisions (adapter copy-then-replace, atomic geometry, deletion wins, deterministic repair) and `docs/collab-design.md` points 1, 4 and 5 say where they were resolved
- [ ] `npm run typecheck` and `npm test` pass
