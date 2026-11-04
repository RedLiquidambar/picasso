# 08: Record the decisions

**Status:** done, except ticket 07's browser pass (below)

**Blocked by:** 01, 02, 03, 04, 05, 06, 07

**What to build:** nothing a leader can see — the slice's documentation debt,
and the last of the three slices, so it also closes the scoping session of
2026-10-24.

`docs/DECISIONS.md` gains this slice's entries, in French, append-only, each
in its **Décision / Pourquoi / Portée** shape. The ones a later session could
contradict without noticing:

- a value is edited **inline**, its list positioned on the page because the
  band would clip it, Tab walking along the row, one undo entry per cell
  (247, 265);
- a **date cell is derived and not editable**; its right-click offers the
  format (255);
- a field's **type can change and the values go**, with a count; its **scope
  never changes** (252);
- the band's rows are a **subgrid**, and the band stays **`nowrap`** — with
  the note that a remark of 2026-10-26 was misrecorded as a decision to make
  header fields wrap, and is not one (248);
- the **Tracks dialog** is modal, writes at once, repaints on close, and is one
  undo entry through slice 1's menu session (261, 264, 269);
- hiding belongs to the **Day**, the submenu **stays open** following 217, and
  the **hatched marker ships** (256, 259, 258);
- the **phantom Day** lives in a field of its own, never enters `columns`, and
  is skipped by the measurement — with the reason, because this is the one
  cross-slice hazard (257);
- Days are added and removed **at the ends only**, and adding one at the
  beginning **moves the start date** (257, 250);
- the two **deliberate divergences**: removing a field asks a plain question
  where removing a Day names a count (262 against 251), and the band stays
  `nowrap` where the activity box wraps and clamps (248 against slice 1's
  shipped ladder);
- **two menus**, the corner's for fields and the band's for structure, the
  latter carrying the Day items that Julien's final list omitted (266, 267).

Then: `docs/format.md` if anything about the format's shape changed (the
field mechanism itself did not — only what can reach it); `docs/architecture.md`
where the band, the menus and the editing surfaces are described;
`CLAUDE.md`'s status section, with this slice shipped and **the three slices
of the scoping session all closed** — which means the next-steps paragraph
needs rewriting around what actually remains: the ruban, the three dedicated
editors, the activity library, the shortcut sheet, planning fields,
cross-document paste, then Phone mode, PDF export and collaboration.

This tree's `notes.md` header turns from « designed, not built » into the
shipped / deviated / deferred form the other trees use.

CONTEXT.md gains nothing: Day, Track, Activity, Header field, Day leader,
Responsible and Team did not change meaning, and « row », « cell », « corner »
and « dialog » are UI.

- [x] The DECISIONS.md entries written in French, in the house shape
- [x] Both deliberate divergences recorded as divergences, with their reasons
- [x] The phantom Day's cross-slice hazard written down where someone
      touching the metrics will find it
- [x] The 2026-10-26 misrecording noted, so the correction is not lost
- [x] `docs/architecture.md` matches what was built
- [x] `CLAUDE.md` names this slice shipped, the scoping session closed, and
      what genuinely remains
- [x] `notes.md` records what shipped against the log, what deviated while
      building, and what stays deferred
- [ ] Every ticket in this tree has its browser-pass box ticked, or says
      plainly what is still unverified — **07's browser pass is still to do** (a
      phantom on screen at each end: drag, resize, create, lasso at 100% and
      300%, add and delete at both ends, both themes); the others were tried by
      Julien and amended, as their Comments say

## Comments

Written 2026-11-04 as `docs/DECISIONS.md`'s entry « L'en-tête », with an
« Écarts » section for what Julien's hand-trials changed (the Tracks dialog's
OK/Cancel and its question at Remove, the removed « on every day », the
last-Track padlock, the single-Track rule reversal, the phantom's final look).
`docs/format.md` is unchanged on purpose: no stored shape moved. The three
dead-end remarks of the code review that were fixed with it: `commitChange`
(was `changeField`, a tri-state), a cancelled visit restoring redo and the saved
state, no undo inside a menu/dialog session, shared dialog scaffolding.
