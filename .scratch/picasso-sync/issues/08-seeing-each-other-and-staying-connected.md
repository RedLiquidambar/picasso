# 08: Seeing each other, and staying connected

**Parent:** `../spec.md`

**What to build:** the board shows who is where, and a bad connection never gets in the way. An activity another person has selected carries a ring in their colour (a hash of their session, shifted on collision), with their pseudonym in a bubble at a corner of the first activity of their selection in reading order; bubbles of several people on one activity stack. A list shows who is present, dimmed when their tab is in the background. Nothing blinks, and nothing of a colleague's gesture in progress moves before the drop. When the connection drops, a mark in the first row says « Déconnecté — vos modifications partiront au retour »; editing goes on; on return what was done goes out and merges by the same rules; if the page is closed first, what has not gone out stays in the saved file and the local history.

**Blocked by:** 07

**Status:** built, tried by Julien with two tabs and two browsers

- [ ] Presence carries what the board needs (pseudonym, colour, selected identifiers, away flag) and a test pins a person's selection reaching the others
- [ ] Two people never share a colour in a room of up to the size the relay allows, or the collision rule is pinned by a test
- [ ] A drop and a return in the room-of-replicas test merge by the same rules and end identical; nothing done during the drop is lost
- [ ] Closing before the return leaves the unsent work in the saved file and the history
- [ ] Rings, bubbles, the list, the dimming and the disconnection mark are in the DOM adapter and listed for Julien's browser pass (two tabs, then two browsers; a drop and a return)
- [ ] `DECISIONS.md` entry
- [ ] `npm run typecheck` and `npm test` pass
