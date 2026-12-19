# 09: Catching up on the last 24 hours

**Parent:** `../spec.md`

**What to build:** a person who opens a picasso alone, within 24 hours of others having edited it in the room, is told in the same dialog as ticket 07, with its own text: a planning with the same identity was edited by other users in the last 24 hours and your version does not match, do you want to download their changes? Accepting works as in ticket 07 (pseudonym, old version to the history, adopt); declining makes a copy. Whether to ask is decided by replaying the room's journal onto a copy and comparing its content with the open document, the « modified » stamp ignored; equal contents ask nothing.

**Blocked by:** 06, 07

**Status:** built, merged 2026-12-19; the 24-hour catch-up on the deployed relay still to try by hand

- [ ] With a journal newer than the file, the dialog is offered with the catch-up text; with equal content, nothing
- [ ] After 24 hours without a connection the journal is gone and nothing is offered
- [ ] Accepting adopts the room's version after saving the old one in the history; declining makes a copy as in ticket 07
- [ ] Opening twice in a row asks only the first time
- [ ] `DECISIONS.md` entry
- [ ] `npm run typecheck` and `npm test` pass; the text is listed for Julien's browser pass
