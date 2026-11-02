# 04: The corner's menu, and the field dialog

**Status:** ready-for-agent

**Blocked by:** 03

**What to build:** declaring the rows in the first place. A right-click on the
corner — the row labels' column, as one target over its whole height — offers
« ajouter une ligne de jour » and « ajouter une ligne de colonne »; either
opens a small dialog for a title and a type; the new row appears with its name
in place and its first cell focused.

**The corner's menu is fields only** (notes 266): the two add items
everywhere, plus — when the click landed on a specific row's label — rename,
change the type, remove, move up, move down. It gains a `corner` target beside
the `activity`, `slot`, `axis` and `track` ones the menu already has.

**The dialog** (notes 260): a title, a `<select>` of the three types worded
for a leader — « texte libre », « un responsable », « une équipe » — Enter
creates, Escape abandons, and an **empty title is refused** with the card's
shake and alarm ring, so the app keeps one vocabulary for « I understood you
and I will not ». Three options do not earn three radio buttons, and the type
can be changed afterwards, so the choice is not final. The dialog exists to
get the two things a row cannot be created without; it is not a form.

**The scope is the menu item, not the dialog** — a field's scope can never
change afterwards, where its type can (notes 252), so the irreversible choice
is the one made by picking which item to click.

**Changing a type destroys the values, and says how many** (notes 252): « Ce
changement supprimera 12 valeurs. » **Removing a field asks a plain question
with no count** (notes 262) — a deliberate divergence from ticket 07's Day
removal, which names a count, and the log records it as such so it does not
read as drift.

**Up and down move a field within its own list** and never across scopes: the
band draws every Day row and then every Track row, so « monter » on the first
Track field does nothing. Say that in the menu by disabling the item rather
than by letting it silently fail.

- [ ] A right-click on the corner offers the two add items; on a row's label
      it also offers rename, retype, remove, up and down
- [ ] A right-click on the corner carries none of the band's structural items,
      and the band's menu carries none of the corner's
- [ ] The dialog creates a field at the scope the menu item named, with the
      chosen type, and focuses its first cell
- [ ] An empty title is refused, shaken and ringed, and creates nothing
- [ ] Enter creates; Escape abandons and leaves no field behind
- [ ] Retyping warns with the count of values it will drop, and dropping them
      is one undo entry with the retype
- [ ] Removing a field asks a plain question and takes its values with it
- [ ] Up and down are disabled at the ends of a field's own list
- [ ] Renaming a field keeps its id and so keeps every value entered under it
- [ ] **Browser pass:** the dialog over a scrolled board; the corner's menu on
      a row label and between labels; a new row appearing without the band
      jumping; both themes
- [ ] Four typecheck projects, tests, and build all green
