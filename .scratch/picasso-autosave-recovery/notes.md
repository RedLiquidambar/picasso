# Autosave and recovery — notes

Spec: [spec.md](spec.md). Tickets: [issues/](issues/). The decisions are the
2026-10-18 entries of `docs/DECISIONS.md` opening with « Une seule
chronologie ».

## Browser passes (by hand, Julien, 2026-10-18)

The DOM adapter in `main.ts` has no test seam; these were tried in a browser
with `npm run dev`.

- **Ticket 01 — crash recovery.** Edit, kill the tab, reopen: the banner
  offers the work; Restore brings it back unsaved and Ctrl+Z undoes it;
  Discard clears the banner for good; Save then reopen shows nothing; the
  « backed up in this browser » text appears only with a stored write.
- **Ticket 02 — a file changed elsewhere.** Edit and kill the tab, change the
  file on disk, reopen: no banner, the notice appears, Dismiss closes it,
  nothing comes back on reload.
- **Ticket 03 — thinning.** No interface; covered by the controller's tests
  over fake timelines (two months at three saves a day; 200 days of heavy
  work never above 20 entries).
- **Ticket 04 — History panel and erase.** The panel lists versions newest
  first; Restore from an old version is one undoable step; works read-only;
  Cancel does nothing, Erase empties the list and drops the « backed up »
  text. After the first pass the panel was changed to float over the
  planning, close when the mouse leaves it and carry a cross; tried again.

## Known edges, accepted

- Erasing while a recovery banner is showing is possible and harmless: the
  banner still holds its entry in memory.
- The kernel's age prune (35 days) can drop the oldest weekly entry a few
  days before the thinning policy would.
- The erase button's label is long; shorten it if it stops fitting, keeping
  history, this computer and personal data across label, tooltip and popup.
- Version history for encrypted plannings is not built.
