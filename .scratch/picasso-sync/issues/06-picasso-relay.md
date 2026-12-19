# 06: Picasso's own relay

**Parent:** `../spec.md`

**What to build:** the relay becomes Picasso's. It serves derived rooms with no signatures, keeps the encrypted journal and latest encrypted snapshot for 24 hours after the last connection (every connection pushes the expiry back), bounds the journal with a per-room byte ceiling in which snapshots supersede the operations they cover, and records daily aggregate counters: rooms opened, peak simultaneous people, the number of people per room, and volume. The counters hold no file identifier, no address and no pseudonym. Logging is off. It is built and tried locally; deploying it is ticket 10.

**Blocked by:** None (can start immediately; kernel and server work is serialised with the other tickets).

**Status:** done, deployed with ticket 10

- [ ] The second test seam exists: the relay instantiated with an in-memory store, no network
- [ ] An unsigned room accepts and replays frames; a signed room's behaviour is unchanged
- [ ] Data is gone 24 hours after the last connection, and any connection in between pushes the expiry back
- [ ] The byte ceiling holds; a snapshot supersedes the operations it covers and relieves a full room
- [ ] The counters are exactly those listed, per day, and a test shows they hold nothing that identifies a file, an address or a pseudonym
- [ ] Two clients on a local `wrangler dev` instance exchange frames with the rest of the code unchanged
- [ ] `DECISIONS.md` entry (ephemeral relay, statistics, 24 hours) and `security.md` updated
- [ ] `npm run typecheck` and `npm test` pass
