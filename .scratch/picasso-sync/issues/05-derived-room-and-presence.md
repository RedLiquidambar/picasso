# 05: A room from the file, and presence

**Parent:** `../spec.md`

**What to build:** open a picasso and it finds the others who opened the same one. The room name and the key are one-way hashes of the `docId` under two different labels, on the relay's unsigned path; nothing is created, nothing is stored in the file. On opening, the app joins in *presence only*: it announces itself and applies nothing it hears. Two tabs of the same file see each other (a local channel, no server needed yet). Two peers in different file formats refuse each other before any document moves, with a message to update. The relay host defaults to Picasso's own, never Bento's. The About box tells that Picasso contacts an encrypted relay. This ticket is where the project reverses its « nothing over the network without explicit action » principle and PLATFORM §5, in writing.

**Blocked by:** 01

**Status:** done (the relay address was set when ticket 10 was deployed)

- [ ] Two sessions on the same `docId` derive the same room and key; different `docId`s never share one
- [ ] The room name sent is not invertible to the `docId`, and a test fails if the `docId` appears in anything sent other than as a hash
- [ ] Opening a picasso joins in presence only; a frame carrying a document or operations received before acceptance is ignored
- [ ] Two tabs of one file are aware of each other
- [ ] Peers at different format versions do not synchronise, nothing is exchanged, and a message says to update
- [ ] An unreachable relay is a mark in the first row, never an error dialog, and the app is fully usable
- [ ] No default host points to Bento; the developer override is read only from a real origin
- [ ] The About box says Picasso contacts an encrypted relay
- [ ] `DECISIONS.md` records both reversals with their reason; `PLATFORM.md` §5 and `security.md` (the file as capability, who can read a room, what the relay and Cloudflare see) are updated; `collab-design.md` points 14 and 15 updated
- [ ] `npm run typecheck` and `npm test` pass; the About text is listed for Julien's browser pass
