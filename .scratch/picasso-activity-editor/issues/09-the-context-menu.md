# 09: The context menu

**Status:** ready-for-agent

**Blocked by:** 01, 02, 07, 08

**What to build:** a right-click on the board opens Picasso's own menu —
the first pointer route to anything in this editor, and the only
discoverable path to the whole-day extend, which has been reachable since the
last slice only by finding a side handle and noticing the cursor change
(notes 83).

**One generic component** taking a list of items and an anchor (notes 54), fed
by a pure projection of the document — the way the legend is projected — so
that the header and time-axis menus of a later slice (notes 37) need no change
here. The component knows nothing about the grid.

The items (notes 163, amending 55): `Éditer…` · `Catégorie ▸` `Responsable ▸`
`Équipe ▸` · — · `Couper` `Copier` `Coller` · — · `Étendre à toute la
journée` / `Contracter dans la piste` · `Supprimer` · — · `Nouvelle activité
ici` · `Aide` (inert, until the shortcut sheet exists). There is **no "edit
name"** item: one `Éditer…`, which opens the card. **All three** reference
fields get a submenu for direct change, not Category alone — same component,
same list-building code, and direct-change-without-a-dialog is what a submenu
is for. The whole-day item is **two-way** and names what it will do.

- **Colour swatches on the Category submenu only** (notes 193). A Responsible
  and a Team have no colour; drawing them an empty swatch invents a property
  they do not have.
- **`Nouvelle activité ici` means the point clicked** (notes 58, 194) — on a
  box as well as on empty grid, so the column is read **under** the pointer,
  through the box when there is one. It was using the selected activity's end,
  which is `N`'s rule (notes 49) and the wrong one here: two different
  creation rules, and the menu had the pointer's job done by the keyboard's.
- **Right-click inside a selection keeps it; outside it selects that activity
  first** (notes 57) — the convention every file manager uses. Items that
  cannot apply to many are hidden or disabled.
- **Right-click on an empty slot works** (notes 56) and offers the short menu.
- **Submenus** open on hover after ~120 ms, on click, or on `→`; `←` and
  `Escape` close one level. The delay exists only on the way *in* — it is what
  stops the flicker as a pointer crosses rows downward (notes 166, 189).
- **No keyboard opening** of the menu (notes 164): every item is already on a
  key, so a second route would be a second way to do what the keyboard does.
- **Show mode keeps the native browser menu** (notes 165), narrowing notes 54
  to edit mode: Picasso has nothing to offer a reader, and suppressing the
  native menu would rob them of copy, print and open-in-new-tab.
- The menu is positioned in viewport coordinates, outside the board's
  repainting, and **closes on scroll** rather than following.

**Two traps the prototype hit, in this order** (notes 186, 199). The
outside-click listener must run in **capture**: accepting a row removes it
from the DOM, after which `card.contains(target)` answers false and the click
reads as a click away — which closed the card whenever a suggestion was
clicked. And it must **ignore the right button**, because `pointerdown` fires
before `contextmenu` and a right-click inside a multi-selection otherwise
collapses it before the rule above can keep it.

- [ ] The item list above, built from a pure projection tested directly
- [ ] The three submenus change the field directly, on one activity and on a
      selection, one undo entry each
- [ ] Swatches on Category only
- [ ] `Éditer…` opens the card; on N>1 it opens the one card of ticket 06
- [ ] `Nouvelle activité ici` lands at the clicked minute, from a box and from
      empty grid, at any scroll position, and opens its card
- [ ] Right-click inside a selection keeps it; outside selects that one
- [ ] `Étendre` / `Contracter` flips with the target and does what it says
- [ ] Hover delay, `→` `←` `↑↓` `Enter` `Escape`, close on scroll
- [ ] Show mode gives the native menu; edit mode gives Picasso's
- [ ] A right-click inside a multi-selection does not collapse it

**Browser pass: important — third after 02 and 04.** Everything visual here is
untestable: the hover delay, the flip at the screen's edges, whether a
thirteen-row menu is too long when opened low on the board (notes 188).
`prototype/index.html#demo-menu` is the reference.
