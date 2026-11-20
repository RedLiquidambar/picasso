# 05: Entering Édition, and editing a copy

**Status:** done (dialogs checked in Firefox headless; interactions to try by hand)

**Blocked by:** 01, 03, 04

**What to build:** the ceremony around the mode, and nothing of the mode
itself.

**A file always opens in Lecture** (notes 281). `openingMode`'s precedence rule
goes: it no longer matters what this machine last left this document in. The
per-document memory stops being a mode and becomes a **timestamp** — when this
computer last edited this `docId`.

**A double-click on the planning enters Édition** (notes 283) and does nothing
else: it selects nothing and opens nothing. A double-click on empty grid works
the same way, which is why the rule has one shape. The slider does the same
thing deliberately.

**The gate** (notes 284). Entering Édition asks when this computer has never
edited this document, or has not for **21 days**:

- « Modifier ce fichier » — proceed.
- « Modifier une copie » — ask for a **title** at once (prefilled « … (copie) »),
  change it immediately, and **arm the next save**: a picker, a new `docId`,
  an empty history (notes 285, 286). Nothing is written now; naming a file
  before you know whether you will keep the edit is the wrong order. While
  armed, the saved state says « copie — non enregistrée ».
- « Annuler » — stay in Lecture.

The gate is a pure function of (timestamp, now, 21 days), drivable by a `Map`
and an injected clock.

**Do not touch `tests/mode.test.ts`.** It holds one invariant — Édition's
layout is a superset of Lecture's — and this ticket changes when Édition is
*entered*, never what it adds. Editing that test means something has gone
wrong.

**Browser pass**: the three buttons; a double-click on a box, on empty grid and
on the band; a copy armed, then saved, then saved again (the second save must
not re-ask); the 21-day boundary with a clock moved by hand.

## Done when

- [ ] a file opens in Lecture **whatever** the stored memory says
- [ ] a double-click enters Édition and selects nothing and opens nothing — on a box, on empty grid, and on the band
- [ ] the gate fires when this computer never edited the document, and at 21 days; it does **not** fire at 20
- [ ] the three buttons behave: proceed / copy / stay in Lecture
- [ ] « Modifier une copie » asks a title at once, applies it immediately, and arms the next save
- [ ] the armed save picks a file, mints a **new `docId`** and starts an empty history; the save after it does not re-ask
- [ ] while armed, the saved state reads « copie — non enregistrée »
- [ ] the gate is pure, driven by a plain `Map` and an injected clock
- [ ] **`tests/mode.test.ts` is unchanged**
- [ ] **browser pass**: the three buttons, the three double-click targets, the 21-day boundary with the clock moved by hand
- [ ] four typecheck projects, `npm test`, `npm run build` green
