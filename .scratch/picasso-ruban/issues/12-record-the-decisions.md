# 12: Record the decisions

**Status:** done except the whole-slice browser pass (Julien)

**Blocked by:** everything

**What to write**, and where:

- **`docs/DECISIONS.md`** — the 2026-11-13 entry. Its « Écarts » section
  carries the two reversals: the **empty-bloc rule on screen** (notes 298,
  against the 2026-09-26 reasoning that an empty legend explains nothing) and
  the **blocs' default places** (notes 300). A third decision was proposed for
  reversal and **survived** — `place` implying the orientation (notes 296) —
  and that is worth recording too, so the next slice does not reopen it. Also:
  the opening-mode rule (notes 281), which reverses half of a decision
  `mode.ts` calls « a safety property, not a comfort », with the Excel argument
  written down; and the decision **not** to abolish the mode, with the cost
  that was measured (64 references, `mode.ts`, `tests/mode.test.ts`).
- **`CONTEXT.md`** — **panel** and **bloc**, with the warning that the two were
  used the other way round during the design session.
- **`docs/architecture.md`** — `chrome/`, finally extracted (§ beside the
  board's adapter); the command table as a projection, beside « Le menu, comme
  la légende », which it now generalises; the message area; the four new pure
  seams and what each one answers.
- **`docs/format.md`** — `order`, the panel sizes, `notes`, the new defaults.
  No version bump: everything is additive and optional.
- **`docs/RELEASING.md`** — one line: the ruban gains « Mettre à jour » the day
  the Picasso keypair exists (notes 323).
- **`kernel/src/net.ts`** — one line in the header comment: the À propos link
  is navigation, not a fetch, and so does not pass through this choke point. A
  future strict-offline mode needs to know it is there.
- **`CLAUDE.md`** — the slice's paragraph, in the voice of the others, and the
  « next steps » list rewritten: the three dedicated editors next, then
  past-midnight limits, the activity library, cross-document paste, and print
  when Julien calls for it.
- **`.scratch/picasso-ruban/notes.md`** — already written; check its « Decided
  now, built later » table against what actually shipped.

**And the browser pass of the whole slice**, as a list rather than a feeling:
the accordion at three widths; the gate's three buttons and the 21-day
boundary; the drag mode at 100% and 300%; every panel at its minimum; the
notes panel's round trip; the message area's two kinds; the hours refused; both
themes.

## Done when

- [ ] `docs/DECISIONS.md` carries the 2026-11-13 entry, and its « Écarts » names: the empty-bloc rule on screen (298), the blocs' default places (300), the opening-mode reversal (281), the decision **not** to abolish the mode with the cost that was measured, and `place`-implies-orientation recorded as **proposed and survived** (296)
- [ ] `CONTEXT.md` defines **panel** and **bloc**, with the note that the design session used them the other way round
- [ ] `docs/architecture.md` covers `chrome/`, the command table beside « Le menu, comme la légende », the message area, and the four new pure seams
- [ ] `docs/format.md` covers `order`, the panel sizes, `notes` and the new defaults, and states that no version was bumped
- [ ] `docs/RELEASING.md` says the ruban gains « Mettre à jour » the day the Picasso keypair exists
- [ ] `kernel/src/net.ts`'s header says the À propos link is navigation, not a fetch
- [ ] `CLAUDE.md` has the slice's paragraph and a rewritten « next steps »
- [ ] `notes.md`'s « Decided now, built later » table has been checked against what actually shipped
- [ ] the **whole-slice browser pass** has been run and reported, item by item
- [ ] four typecheck projects, `npm test`, `npm run build` green
