# 04: The controls — the side panel, the menus, the furniture

**What to build:** every remaining print setting, in the one place where the
sheets are visible while they change.

**« Mise en page… » is deleted from the ruban.** It and « Aperçu et
impression… » are the same thing — every one of these controls wants the sheets
on screen while it moves, which is the argument that removes it. One door.

**A right-side panel in the aperçu**, in order: **Papier** (size, orientation) ·
**Échelle** (the two fit icons, then « échelle des jours ») · **Marges** (four
fields in mm) · **En-tête et pied de page** · **Annexe** (ticket 06) · and an
**area of unused blocs** (ticket 05). Repetitions are deliberately *not* here:
they are right-click.

**Margins** are four numbers with a **soft floor at 5 mm**: a browser cannot
print into the printer's non-printable area — `margin: 0` clips, silently, and
the minimum varies by printer and cannot be queried — so below 5 mm the aperçu
warns rather than refusing, because a plotter genuinely can do better.

**A header and a footer**, each with its own switch, both on by default, and each
with three slots read left to right. Header: **the camp's title**, free text,
free text. Footer: **the date of printing**, nothing, **« feuille x / y »**. The
two display buttons also appear in the ruban. And one line in the panel says what
we cannot control: the **browser prints its own header too**, carrying the file's
path, unless the reader turns it off in the print dialog.

**Five context menus from one `menuFor(target)`** — the shape the board and the
header band already use:

- **anywhere on a sheet**: orientation, paper size;
- **on the grid**: plus « échelle des jours » and the two fits;
- **on a bloc**: `printOn`'s three values (« sur chaque feuille » / « sur la
  première feuille seulement » / « retirer du papier ») as a radio, so the menu
  closes on a pick;
- **on the header band**: its two repetitions; **on the time axis**: its three.

And the mode's manners: **one undo entry per act** — change the paper, drag a
bloc, type a margin, each its own entry, following the ruban slice's disposition
mode rather than the dialogs, because a mode with no Cancel cannot collapse a
visit into one entry without making an accidental paper switch cost everything
before it. **In Lecture the sheets show and print and every control is
disabled**, with the padlock's reason in the tooltip: those settings travel in
the file precisely so a co-leader prints the picasso as designed.

**Blocked by:** 03

**Status:** built — the browser pass is Julien's

- [ ] « Mise en page… » is gone from the ruban and « Aperçu et impression… » is the only door
- [ ] the side panel holds Papier, Échelle, Marges, En-tête/pied de page, Annexe and the unused area, in that order
- [ ] four margin fields in mm, warning below 5 mm without refusing
- [ ] a header and a footer, each switchable, on by default, with the slots left to right as specified
- [ ] the header's and footer's display buttons are also in the ruban
- [ ] the panel says the browser's own header can be turned off in its dialog
- [ ] five context menus come from one `menuFor(target)`, with the bloc's three values as a radio that closes on a pick
- [ ] one undo entry per act, and no Cancel
- [ ] in Lecture every control is disabled with a reason, and the sheets still print
- [ ] browser pass: each menu on each target, margins at the floor, both furniture bands on and off, Lecture's disabled panel, both themes
- [ ] four typecheck projects, `npm test`, `npm run build` green
