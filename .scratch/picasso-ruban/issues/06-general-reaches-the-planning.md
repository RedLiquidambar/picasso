# 06: Général — the camp's own numbers

**Status:** done (dialogs checked in Firefox headless; interactions to try by hand)

**Blocked by:** 01, 03, 04

**What to build:** four controls, one of which closes a real gap.

- **Date de début** — a dedicated date control, not a planning field (notes
  311): `dateOf(day)` derives every column from it, so it cannot be renamed or
  removed the way « lieu » can. Clearing it returns the board to « Jour N »,
  said in the control rather than behind a confirmation (notes 312).
- **Limite horaire** — the camp's hours, which have never been editable. In
  **both** Général and the **hours' context menu**, the menu being canonical as
  for every other board setting (notes 313). It refuses a narrowing that would
  put an activity outside, through the message area, and **says how many while
  you type** (notes 314). The limits are independent of the grid's resolution:
  changing `slotMinutes` does not move them, and the consequence is a **short
  last row**, drawn at its true height and carrying no label, because
  `layout.ts` labels a line only on the hour (notes 315).
- **Nombre de jours** — a named count (« 9 jours ») with + / − at each end, not
  a typed number. The minus says which Day it removes and how many activities
  go with it (notes 318). It mirrors the band's menu; the band stays canonical.
- **Champs du planning** — declare, rename, retype and remove a planning field,
  through the same dialog the header's fields use, with the `'planning'` scope
  from ticket 01. **And their values are typed in place in the « À propos »
  bloc**, with `cell.ts`'s session rules: a value replaced, nothing written
  until the session closes, one undo entry, Tab to the next (notes 310). A
  planning field's value is edited nowhere else, which is what earns it the
  exception to « the blocs are reference only ».

**Browser pass**: the hours refused and accepted; a short last row at 15 and at
30 minutes; the start date cleared and set; Tab along the À propos bloc; a
field retyped with values dropped (the count must be right).

## Done when

- [ ] the start date sets and clears in one undo entry; cleared, the board reads « Jour N », and the control says so before you commit
- [ ] « limite horaire » is reachable from **both** Général and the hours' context menu
- [ ] a narrowing that would exclude an activity is refused through the message area, and the control names the count **while you type**
- [ ] the limits survive a `slotMinutes` change unmoved; the short last row is drawn at its true height and carries **no label**
- [ ] « nombre de jours » adds and removes at each end, and the minus names the Day and how many activities go with it
- [ ] a planning field can be declared, renamed, retyped (values dropped, counted) and removed
- [ ] its value is typed in place in the À propos bloc: nothing written until the session closes, Tab to the next, one undo entry per cell
- [ ] **browser pass**: hours refused and accepted; a short last row at 15 and 30 minutes; Tab along À propos; a retype with the right count
- [ ] four typecheck projects, `npm test`, `npm run build` green
