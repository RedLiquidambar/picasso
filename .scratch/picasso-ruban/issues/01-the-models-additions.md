# 01: The model's additions

**Status:** done

**Blocked by:** None (can start immediately)

**What to build:** nothing a leader can see. Five additions, no reshaping.

- **`view.blocks` gains `order?: number`** per bloc — additive, optional, with
  `VIEW_BLOCKS` order as the tie-break, so two blocs in one panel have a
  decided order and a file that says nothing keeps today's (notes 303).
- **`view` gains a size per panel** (haut, bas, gauche, droite): a width or a
  height, document-owned like `axisWidth`, absent meaning the stylesheet's.
  Same closed-set discipline — a range, reported by validation, never drawn
  out of bounds (notes 304).
- **`VIEW_BLOCKS` gains `'notes'`**, and `PlanningDoc` gains `notes?: string`.
  Both additive and optional: **no format version bump** (PLATFORM §2). The
  defaults change with it — `metadata` → `top`, `responsibles` → `right`,
  `legend` → `bottom`, `notes` → `{ show: false, place: 'right', printOn:
  'none' }` (notes 300).
- **`boardBlocks`'s empty rule splits** (notes 298, 299). On screen: a shown
  bloc is emitted empty or not, **except** `legend` and `responsibles`, which
  are derived — nothing you could type into them — and stay dropped while they
  have no entries. On paper: every empty bloc is dropped. One function, one
  flag; not two filters that will disagree within a year.
- **`setGridHours`** — the gap this session found. `grid.startTime` /
  `endTime` are written once by `createPlanning` and never again. The rules:
  span ≥ 60 min, span ≤ 24 h (which is what forbids 01:00 → 02:00 next day),
  both within one calendar day for now, and a **throw** when an existing
  activity would fall outside the new range, naming how many. Past-midnight is
  deliberately not here (notes 317) — see the spec's Out of Scope.

Two smaller ones that belong with these: `field-add` gains the `'planning'`
scope in the menu action union (the model already accepts it), and the
activity count for the hours' refusal is read from the model by whoever draws
the control, never recomputed in the shell.

**Tests**: `order` resolving with its tie-break; the new defaults; the split
empty rule in both directions; every boundary of `setGridHours` (59 minutes,
24 h + 1 minute, an activity outside, an activity exactly on the edge); `notes`
surviving a round trip through validation; a file carrying none of the new
fields reading exactly as it does today. Prior art: `view.test.ts`,
`shape.test.ts`, `model.test.ts`.

## Done when

- [ ] `order?` resolves with `VIEW_BLOCKS` as the tie-break, and a file carrying none of the new fields reads **exactly** as it does today
- [ ] a panel size validates against a stated range; out of range is reported, never drawn
- [ ] `notes` survives a round trip through validation; `VIEW_BLOCKS` holds `'notes'`
- [ ] defaults are À propos `top`, Responsables `right`, Légende `bottom`, Notes `{ show: false, place: 'right', printOn: 'none' }`
- [ ] `boardBlocks` on screen emits a shown **writing** bloc when empty and drops an empty Légende/Responsables; on paper drops every empty bloc — **one function, one flag**
- [ ] `setGridHours` accepts and refuses each boundary: 59 minutes, 24 h + 1 minute, an activity outside, an activity exactly on the edge — and the refusal names how many
- [ ] the `field-add` action accepts `'planning'`
- [ ] **no format version bump**, and `docs/format.md`'s generated example still passes its test
- [ ] four typecheck projects, `npm test`, `npm run build` green
