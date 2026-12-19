# 02: Every list, and what is shared

**Parent:** `../spec.md`

**What to build:** the rest of the planning travels. Annotations, Days, Tracks, Categories, Responsibles, Teams and the field definitions are declared to the engine as tables keyed by identifier, on the wire only (the file and the memory keep their arrays). Two people adding to the same list at the same moment keep both. The layout of the blocs stays each person's own; the camp's content and the paper and printing settings are shared. Nothing may depend on the order of an array. A gesture, a card, a cell or a note in progress meets a remote deletion of its subject without ever writing into an object that no longer exists.

**Blocked by:** 01

**Status:** done, browser pass for the card warning and the cancelled gesture (listed in DECISIONS) still to do

- [ ] Two replicas adding a Category, a Responsible, a Team, a Track, a Day, a field or an annotation at the same time both keep theirs, in the random test of ticket 01
- [ ] Ticking different Responsibles or Teams on one activity at once costs at most one tick, and the test pins that
- [ ] Deleting a Category that an activity references follows exactly the rule of a local deletion
- [ ] Moving a bloc on one replica leaves the other's layout untouched; changing the paper or print settings reaches the other
- [ ] Zoom, theme and mode are shown not to travel
- [ ] An audit of every reading of an array's order (tie-break of two activities at the same time, the reading order of Ctrl+Enter, the lasso, the arrow walk) is written down, and every dependence found is removed or made order-independent
- [ ] A remote deletion of the subject of a gesture cancels it; of the subject of an open card keeps the card open with a warning; selection and cursor re-attach by identifier
- [ ] Adding a Day at the front or changing the start date with others present is not blocked
- [ ] `DECISIONS.md` entry and `collab-design.md` points 3, 7, 8 and 9 updated
- [ ] `npm run typecheck` and `npm test` pass; the DOM-side behaviour (card warning, gesture cancel) is listed for Julien's browser pass
