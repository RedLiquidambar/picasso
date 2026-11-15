# 06: Record the decisions

**What to build:** nothing a leader can see — the record that keeps the next
resumption of work from re-deciding what this slice settled.

**`docs/DECISIONS.md`** gains this slice's entry, whose « Écarts » section
carries **three reversals**, each with its reasoning: **`isTeam`** overturns
« having any members is what makes this entry a team of leaders » (2026-09-26),
because that rule cannot express an empty team; **the prefix rule** overturns
`blocks.ts`'s suppression (the four-cell table); and **decision 102** — « no
operation is pointer-only » — is **scoped**, not broken, by Julien's ruling that
it governs planning editing and not these dialogs. The third is the one a later
reader will mistake for drift unless the scope is written down. And **one
accepted risk**, named as such: a merge does not confirm (notes 341). It is the
only destructive act in the app that nothing asks about, armed by resting half a
second while reordering. The transient message is the whole mitigation, which
makes it **load-bearing** — if a later slice drops it as noise, the risk changes
character.

**`docs/format.md`** documents `isTeam` and `view.responsibleCounts`, and says
that **no version was bumped** because both are additive and optional.
**`CONTEXT.md`** gains « équipe de chefs » as a term if it is not there already,
with the warning that it is a Responsible carrying `isTeam`, never a participant
Team. **`docs/architecture.md`** describes the drag's arithmetic as this slice's
one new pure seam, beside the ruban's bloc landing and `board/landing.ts`: three
gestures' worth of meaning in one pure function, and why the dwell lives there
rather than in a timer. **`CLAUDE.md`** gains the slice's paragraph in the voice
of the others, and a rewritten « next steps »: the activity library,
past-midnight limits, cross-document paste, print when Julien calls for it, then
phone mode and collaboration.

**Blocked by:** 01, 02, 03, 04, 05

**Status:** ready-for-agent

- [ ] DECISIONS carries the three reversals **and** the accepted risk, each with its reasoning
- [ ] format.md documents `isTeam` and `view.responsibleCounts` and states that no version moved
- [ ] CONTEXT.md distinguishes « équipe de chefs » from a participant Team
- [ ] architecture.md describes the drag's arithmetic as a seam
- [ ] CLAUDE.md has the slice's paragraph and a rewritten « next steps »
- [ ] `.scratch/picasso-editors/notes.md`'s « Decided now, built later » table matches what shipped
- [ ] the whole-slice browser pass has been run and reported item by item: each dialog from each entry point; a merge and its message; a reorder at speed; the dwell's ring; a refused drop's shake; the palette and custom picker; the numbering sub-form; a nameless entry's mark; the counts on the bloc; both themes at 100% and 300%
- [ ] four typecheck projects, `npm test`, `npm run build` green
