# 07: Record the decisions

**What to build:** nothing a leader can see — the record, and the one document
in this repo that will actively mislead the next reader if it is left alone.

**`docs/architecture.md` §6 must be rewritten, not footnoted.** It has described
Bento's print design — a hidden same-origin iframe and a separate print
document — since this repo was forked, and decision 352 chooses neither that nor
the live DOM. A later reader who finds §6 intact will build the iframe. The
rewrite says what was built instead (the aperçu *is* the print surface, one
sheets painter fed by `layoutBoard`, printed in place), why (a preview that is
not byte-identical to the print is the failure mode of every print dialog), and
that the iframe remains the reserve plan if an engine mishandles printing the
in-page sheets.

**`docs/DECISIONS.md`** gains the slice's entry. Its « Écarts » section carries
the retirement of §6, and **one accepted risk** named as such: a paper change
removes the annexe blocs it orphans (decision 378), raised as silent data loss
and reaffirmed, with the single-undo-entry mitigation recorded as load-bearing.
It also records what was **designed and declined**: the « feuilles à assembler »
poster mode (362), fractions instead of millimetres and alignment guides instead
of the 5 mm grid (377), « N jours par page » as a control (365), and a
client-side PDF writer (382).

**`docs/format.md`** documents `paper`, the fit flags, « échelle des jours », the
band and axis repetitions, the header and footer with their slots, the annexe and
its blocs' millimetre positions — and states that **no version was bumped**,
because all of it is additive and optional. **`CONTEXT.md`** gains « feuille » /
« annexe » if the glossary lacks them, and the note that a *sheet* is paper while
a *panel* is a screen area and a *bloc* is content. **`CLAUDE.md`** gains the
slice's paragraph in the voice of the others and a rewritten « next steps »: the
activity library, past-midnight limits, cross-document paste, then phone mode,
collaboration, the template flow, and « Mettre à jour » when the Picasso keypair
exists.

**And the whole-slice print pass**, which for this slice is the only real test:
an actual printout at each paper size and orientation, the four fit states, a
4 × 2 camp assembled by hand, margins at the floor, the annexe with a paper size
changed under it, colours with « background graphics » off, a dark theme printing
light, Lecture's disabled controls, and the responsibles counts and all four
prefix/numbering combinations read on paper. **Reading the sheets on screen is
not trying it.**

**Blocked by:** 01, 02, 03, 04, 05, 06

**Status:** built — the print pass is Julien's

- [ ] `architecture.md` §6 is **rewritten** to describe what was built, with the iframe named as the reserve plan
- [ ] DECISIONS carries the slice's entry, the retirement of §6, the accepted risk and its mitigation, and the four declined designs
- [ ] format.md documents every new `view` field and states that no version moved
- [ ] CONTEXT.md distinguishes sheet, panel and bloc
- [ ] CLAUDE.md has the slice's paragraph and a rewritten « next steps »
- [ ] `.scratch/picasso-print/notes.md`'s « Decided now, built later » table matches what shipped
- [ ] the whole-slice **print** pass has been run and reported item by item
- [ ] four typecheck projects, `npm test`, `npm run build` green
