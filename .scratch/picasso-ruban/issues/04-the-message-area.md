# 04: One place where the app speaks

**Status:** done (layout checked in Firefox headless; interactions to try by hand)

**Blocked by:** 03

**What to build:** a floating area at the top right, in two kinds (notes 294).

- **Transient** — fades after 5s, `role="status"`. A save that worked, a bloc
  shown, a copy armed.
- **Persistent** — stays until a ✕ dismisses it, `role="alert"`. A save that
  failed, a save that produced a download instead of rewriting the file, a
  refusal the leader must read.

It **replaces** the `role="status"` line in the old bar. Two things it does
*not* replace, and the distinction is the point: the activity card's
ring-and-shake, which is attached to the field that refused and which a corner
toast cannot be; and the board's out-of-bounds notice, which is part of the
document view and not chrome.

A save outcome that succeeded is transient. One that failed or downloaded is
persistent — « enregistré » may evaporate, « je n'ai pas pu écrire le
fichier » may not.

**Browser pass**: several messages at once (they stack, newest nearest the
corner); a persistent one surviving a repaint; a screen reader hearing an alert
without losing focus from the board.

## Done when

- [ ] a transient message fades at 5s and carries `role="status"`; a persistent one stays until its ✕ and carries `role="alert"`
- [ ] the old `role="status"` line is **gone** from the shell
- [ ] a save that worked is transient; one that failed or produced a download is persistent
- [ ] several messages stack, newest nearest the corner, and a persistent one survives a repaint
- [ ] the activity card's ring-and-shake and the board's out-of-bounds notice are **untouched**
- [ ] **browser pass**: both kinds, both themes, and a screen reader hearing an alert without losing focus from the board
- [ ] four typecheck projects, `npm test`, `npm run build` green
