# 07: Record the decisions

**Status:** done (2026-10-30)

**Blocked by:** 01, 02, 03, 04, 05, 06

**What to build:** nothing a leader can see — the slice's documentation debt,
paid where the next session will read it rather than in this tree.

**The two reversals come first, and must be unmistakable.** DECISIONS.md
2026-10-07 carries two entries this slice supersedes, and a reader who finds
them without finding the supersession will rebuild what we removed:

- « Le pas d'aimantation est celui du planning ; la densité des lignes est un
  autre réglage » — **undone** (notes 228). One parameter, not two: the row
  span is the snap step. Say why — the split was protecting the ability to
  place at the quarter-hour while drawing half-hours, and that turned out not
  to be wanted. Say what is preserved: no activity time is ever rewritten.
- The same entry's placement of the display settings in `localStorage` —
  **undone** (notes 223). The sizes are document data; only the zoom is the
  reader's. Say why the old reason is better served: that decision predates
  zoom existing as a separate control, and print fidelity is protected by the
  sizes travelling in the file.

Then the rest, each as a decision a later session could contradict without
noticing: the character-width unit (222) and the axis's own width (235); the
width set by drag *and* by number (224) and the guide line forced by the
no-repaint finding (232); the subject's centre deciding a move (225, 229) and
the clone-versus-outline split (230); the flip threshold going absolute and
the principle it joins (226); the grid getting shorter (231); the painter
emitting rows, what falls out of it, and the two-unit cost with the test that
pins them (240); *measure, do not compute* (236); zoom as one font-size
multiplier and why slice 1's rung ladder makes it load-bearing (241); points
in the interface (242); the global zoom key (233) and the strip outside the
frame (238); the top-left anchor (243); the menu surviving with two items
(239) and its target's new kinds (245); and the finding that the landing
needed no change at all (244).

Then: `docs/format.md` for the three sizes and the step's second meaning;
`docs/architecture.md` where the gesture and the board's geometry are
described, including that the metrics are now measured in both axes;
`CLAUDE.md`'s status section, with this slice added as shipped and **the
header** named as what remains; and this tree's `notes.md` header turned from
« designed, not built » into the shipped / deviated / deferred form the other
trees use.

CONTEXT.md gains nothing: Day, Track, Activity and the rest did not change
meaning. A column's *width* is not domain vocabulary.

- [ ] The DECISIONS.md entries written in French, each with its **Décision /
      Pourquoi / Portée** shape
- [ ] Both 2026-10-07 reversals stated as supersessions, with their reasons
      and with what is preserved
- [ ] `docs/format.md` describes the three sizes, their units and the step's
      second meaning
- [ ] `docs/architecture.md` matches what was built
- [ ] `CLAUDE.md` names this slice shipped and the header slice as next
- [ ] `notes.md` records what shipped against the log, anything that deviated
      while building, and what stays deferred
- [ ] Every ticket in this tree has its browser-pass box ticked, or says
      plainly what is still unverified
