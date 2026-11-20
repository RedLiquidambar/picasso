# 11: The tightening

**Status:** done (browser pass pending: Julien)

**Blocked by:** 03, 07

**What to build:** not a redesign (notes 325). Keep the colour tokens; a
repaint belongs after the ruban exists, because redesigning the shell twice is
the one way to pay for it twice.

- **One type scale and one density scale**, named in the stylesheet so later
  slices cannot drift. Today's font sizes run from `0.7rem` to `1.5rem` with no
  stated system.
- **The header band's font is too large** — Julien's own observation: « the
  actual header is wide, with large police and lots of void ». It sits above
  the blocs' `0.8rem` with no reason to.
- **One icon-button component**, used by the ruban, the first row, the blocs'
  edit buttons and the dialogs, so a button is a button everywhere.
- Both themes, at 100% and 300% zoom.

This ticket is where « the design of the app globally » — the second thing
Julien asked for in the opening message — is actually delivered. It comes late
on purpose: it tightens what the earlier tickets built rather than guessing at
it.

## Done when

- [ ] one type scale and one density scale are **named in the stylesheet**, and the new chrome uses them
- [ ] the header band's font sits inside that scale instead of above the blocs' for no reason
- [ ] one icon-button component serves the ruban, row one, the blocs' edit buttons and the dialogs
- [ ] the colour tokens are **unchanged** — this is a tightening, not a repaint
- [ ] **browser pass**: both themes at 100% and 300% zoom
- [ ] four typecheck projects, `npm test`, `npm run build` green
