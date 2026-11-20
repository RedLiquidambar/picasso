# 05: The blocs on paper

**What to build:** the legend beside the printed grid — and the first time two
things built *for* the paper actually reach it.

A bloc's place on paper is **a panel around the grid plus `printOn`**: top,
bottom, left or right, on every sheet or on the first only. It is **independent
of its place on screen**, which the ruban slice settled: a leader's working view
and their printout are two different documents. `printOn` has carried
`first-page` / `every-page` / `none` since 2026-09-26 with no surface to land
on; this is that surface.

Never a **sheet index**: a bloc pinned to « sheet 3 » is invalid the moment the
scale changes and there are only two sheets. The escape hatch for « spread them
out » is the annexe, ticket 06.

**The unused area** in the side panel lists the blocs with `printOn: 'none'` —
**paper only**: a bloc hidden on screen but printed does *not* appear there,
because screen and paper are independent axes. Dragging works both ways: off the
paper into the tray removes a bloc, and out of the tray onto a grid sheet's edge
gives it that panel with `printOn: 'first-page'`, the safer default. « Retirer du
papier » in the right-click menu is **the same store action** as dragging to the
tray.

And the strict rule for paper holds: **an empty bloc is dropped** from a sheet,
even though the screen shows a writing bloc when empty. A blank box on a printed
picasso reads as a mistake.

**This ticket is where two earlier slices get checked.** The responsibles bloc's
activity counts (« 14 activités », behind its document flag) and the **four cells
of the prefix/numbering table** were both built by the editors slice for the
paper and have never been printed. Both belong in this ticket's browser pass,
because this is the first time either can be read where it was meant to be read.

**Blocked by:** 04

**Status:** built — the browser pass is Julien's

- [ ] a bloc prints in a panel around the grid, on every sheet or on the first only
- [ ] its paper placement is independent of its screen placement, in both directions
- [ ] no placement anywhere refers to a sheet number
- [ ] the unused area lists exactly the blocs with `printOn: 'none'`, and ignores screen visibility
- [ ] dragging a bloc off the paper puts it in the tray; dragging it out onto a sheet's edge gives it that panel with `printOn: 'first-page'`
- [ ] « retirer du papier » and a drag to the tray are one store action
- [ ] an empty bloc is dropped from the paper even when the screen would show it
- [ ] a repeated bloc's width is accounted for by the fill, so sheets carrying it hold fewer Days
- [ ] browser pass: **printed**, with the legend on every sheet and the staff list on the first; the responsibles counts on paper; all four prefix/numbering combinations on paper
- [ ] four typecheck projects, `npm test`, `npm run build` green
