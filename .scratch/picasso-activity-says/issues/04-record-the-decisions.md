# 04: Record the decisions

**Status:** done (2026-10-26)

**Blocked by:** 01, 02, 03

**What to build:** nothing a leader can see — the slice's documentation debt,
paid where the next session will read it rather than in this tree. The last
two slices both ended with this ticket and both were glad of it.

`docs/DECISIONS.md` gains this slice's entries, in French, append-only, dated
2026-10-24. They are not a summary of the log: they are the decisions a later
session could contradict without noticing. At least these —

- the flat list with no lead, and `Responsible.members` kept beside it with
  each one's purpose named (201, 203), so `members` does not read as dead
  weight;
- a Team is multiple too, and why it was not left single (207);
- the box's two blocks, the height that chooses between them, and the `em`
  threshold that makes the next slice's zoom safe (204, 213);
- no count and no `+N`, with the column width named as the escape hatch (212);
- the card's rows: Tab between fields and arrows within, the filtered list,
  the duplicate that refuses, the « aucune … » row dropped for two fields —
  **a partial reversal of notes 192**, which must be flagged as such (208,
  209, 211);
- *the card says what an Activity IS; the menu adds and removes* (210) — the
  principle, not just the rule;
- the kept-open menu, the single-valued/multi-valued split, and one undo entry
  per menu session (217, 218);
- header fields stay single-valued, on purpose (206);
- the responsibles block still lists everyone, on purpose (216).

Then the rest: `docs/format.md` for the two list fields and the version;
`docs/architecture.md` where the card's and the menu's shapes are described;
`CLAUDE.md`'s status section, with this slice added to the shipped list and
the two remaining slices named in the next-steps paragraph; and this tree's
`notes.md` header turned from « designed, not built » into the shipped /
deviated / deferred form the other trees use.

CONTEXT.md gains nothing, deliberately: « card », « row » and « menu » are UI,
not domain, and the domain words — Activity, Responsible, Team, team of
leaders — did not change meaning.

- [x] The DECISIONS.md entries written, in French, each with its **Décision /
      Pourquoi / Portée** shape, and the notes-192 reversal flagged
- [x] `docs/format.md` describes both list fields, their rules and the version
- [x] `docs/architecture.md` matches what was built
- [x] `CLAUDE.md` names this slice as shipped and the next two as next
- [x] `notes.md` records what shipped against the log, anything that deviated
      from it while building, and what stays deferred
- [x] Every ticket in this tree has its browser-pass box ticked, or says
      plainly what is still unverified
