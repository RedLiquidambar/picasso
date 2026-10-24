# 11: Record the decisions

**Status:** ready-for-agent

**Blocked by:** 01, 02, 03, 04, 05, 06, 07, 08, 09, 10

**What to build:** the documentation this slice owes, written where the next
session will read it rather than in a tree it may never open.

**`docs/DECISIONS.md`** gains the 2026-10-18 and 2026-10-22 entries. The five
**reversals** must be named as reversals, because a later session reading only
the foundation's log would build the opposite of what shipped:

- Team **joins** the Tab cycle (145 reverses 50) — a row you can see and
  cannot reach is a trap.
- The suggestion list opens **on typing**, not on focus (178 reverses 157) —
  browsing a dozen rows with `↑↓` before typing anything was judged awful in
  the hand.
- `Enter` is **two-stage**: it chooses, then it validates (180 amends 148).
- There is **no title row**; the coloured header carries the name (181 and 190
  reverse 147) — *« je sais où je clique »*.
- The native browser menu is suppressed **in edit mode only** (165 narrows
  54) — a reader still needs copy, print and open-in-new-tab.

Worth recording beside them, because they are the rules a later slice is most
likely to contradict: *nothing is ever accepted on its own* except a unique
match and `→` (150, 179, 192); a refusal shows and writes nothing (191, 198);
one undo entry per card session, the create folded into it (151, 152); a
Category is never created on the fly (161); `Nouvelle activité ici` is the
pointer's rule and `N` is the keyboard's, and they are not the same (58, 194).

**`docs/architecture.md` §5** gains the card beside the gesture — the session
machine, the store's single press entry point, the adapter that translates
keys to intentions and decides nothing — and the menu's projection beside the
legend's.

**`CONTEXT.md` gains nothing.** No new domain word: the card edits an
Activity's Category, Responsible and Team, all of which the glossary already
defines. Resist adding "card" or "editor" to it — they are UI, not domain.

**`.scratch/picasso-activity-editor/notes.md`** gets its closing status, and
the prototype stays where it is: its 62 checks are the only form in which
these assertions could be made before the implementation existed, and its
`#demo` hooks are the reference for what each state should look like.

The deferred list is restated for whoever picks up next: the **Library** and
its own Categories (141), the **three dedicated editors** the `↗` buttons
point at (156, now a named follow-up since 161 mints Responsibles with no
name), the **shortcut sheet** (the menu's `Aide` is inert), **cross-document
paste** (168), and the **header and time-axis menus** (37).

- [ ] `docs/DECISIONS.md` carries both dates, with the five reversals named as
      reversals
- [ ] `docs/architecture.md` §5 describes the card and the menu as built, not
      as designed
- [ ] `CONTEXT.md` unchanged, deliberately
- [ ] `notes.md` closed with its final status, prototype kept
- [ ] The deferred list is written somewhere a next session will find it
- [ ] `npm run typecheck`, `npm test` and `npm run build` pass

**Browser pass: none.** This ticket writes no code. It is also the ticket that
must not be skipped: the last two slices each paid their documentation debt in
their own last ticket, and the reason this one is heavier is that it carries
five reversals rather than a list of additions.
