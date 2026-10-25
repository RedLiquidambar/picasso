# 02: The card's Responsible and Team become row lists

**Status:** ready-for-agent

**Blocked by:** 01

**What to build:** the way a leader says who runs an Activity. The card's
Responsible and Team rows become vertical lists — one row per person or Team,
full name, a ✕ on each, and a blank row at the end that searches and mints
exactly as the field does today. Both halves ship together, keyboard and
pointer, as every feature since the foundation has (notes 102).

**The keyboard** (notes 205, 208, 209, 221). Tab enters Responsible at its
first row and the next Tab leaves for Team — it never steps row by row. ↑/↓
walk the rows and wrap, the blank row included, **when the suggestion list is
closed**; with it open they walk the list, as today. Delete removes a row.
Typing on a row replaces the person on it, opening the same list. The blank
row is a search field: the list opens on typing, Tab and Enter take the first
real match, and a Responsible or a Team matching nothing is minted on Enter.

**The pointer** (notes 214, 215). A click on a row opens that row's list, to
replace that person — the rule set one commit before this slice, that a click
opens a field's list while Tab does not. A click on the blank row opens the
full list. A ✕ on every row, always visible, removes it: that is the pointer's
only route to « take Marion off this Activity », which decision 102 does not
allow to be keyboard-only. The `↗` moves up beside the field's label, once per
field — it opens the Responsible editor, not « edit this one ».

**What the list offers** (notes 209, 211). Entries already on the Activity are
filtered out — they are visible in the rows above. That creates one case which
must be answered rather than discovered: typing the exact name of someone
already there empties the list, which for a Responsible would otherwise mint a
second Marion. It **refuses** instead — the shake and the alarm ring that
already exist, writing nothing. The « aucune … » row is dropped for these two
fields (deleting the rows is how a list empties) and **kept for Category**,
which stays a single-value row and therefore looks unlike the other two.

**Over several Activities** (notes 210). `mixed` generalises from
value-equality to set-equality: `—` when the sets differ, nothing written
unless the field is touched, and a commit puts the whole list on every
selected Activity. Adding one person without touching the others is the
menu's job, not the card's — ticket 03.

One undo entry per card session, unchanged, now covering every row added and
removed.

- [ ] The session carries, per list field, the chosen ids and a row index; the
      press vocabulary gains only `remove`
- [ ] ↑/↓ walk the rows and wrap through the blank row with the list closed,
      and walk the list with it open
- [ ] Tab from a field with four rows goes to the next field, not to the next
      row; Shift+Tab likewise backwards
- [ ] Delete on a row removes it; Delete on the blank row does nothing
- [ ] Typing on a row replaces that entry and opens the list
- [ ] The blank row mints a Responsible and a Team on Enter, and a minted
      entry only reaches the document on commit
- [ ] Entries already on the Activity are absent from the list
- [ ] Typing the exact name of an entry already on the Activity refuses:
      shaken, ringed, nothing written, the list unchanged
- [ ] No « aucune … » row on Responsible or Team; Category still has one and
      still clears with it
- [ ] Over several Activities: `—` when the sets differ, no write when
      untouched, whole-list replacement when touched
- [ ] One undo entry for a session that added two and removed one; none at all
      for a session where nothing changed
- [ ] Escape closes an open list, Escape again abandons the session — and
      abandons the create it was opened by, when it was
- [ ] The card is re-placed when its height changes: adding a row must not
      push it off the bottom of the viewport. Its placement already clamps on
      both axes from its real height, but only when it opens
- [ ] **Browser pass:** rows render with full names; the ✕ removes; a click on
      a row opens its list; a click on the blank row opens the full list; the
      card grows downward with four rows and stays on screen near the board's
      bottom edge; the `↗` sits beside the label; both themes
- [ ] Four typecheck projects, tests, and build all green
