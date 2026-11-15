# 05: « 14 activités » on the bloc, and the six dead buttons light up

**What to build:** the editors reaching the board — the number a chef de camp
checks on paper, and the six controls that have been pointing at these dialogs
while they did not exist.

**The counts.** Each entry in the **responsibles bloc** gains the count of
activities it appears on. Because that bloc is **printed content**, the count
prints with it, which is the point (notes 329) — so it is **document data**, not
a screen preference: `view.responsibleCounts`, beside `dateFormat`, travelling to
a co-leader and to the PDF. **Default off**, and switched by a **checkbox at the
foot of the Responsable editor**, there and nowhere else: Affichage already
carries seven items and this is about that bloc. Written **in full** — « 1
activité », « 14 activités », « 0 activité » — a zero shown, never blank, because
a leader on nobody's activity is exactly what you want to see while balancing a
camp, and a blank reads as a rendering fault (notes 331). **Direct references
only** (notes 330): « Équipe Thème » counts its own six, Marion counts her own
eight and not the team's — it is what the grid shows, and it is the same number
the delete warnings use, so there is one definition and not two.

**The six buttons.** The **Légende** and **Responsables** blocs each gain a small
button beside their title, drawn dead by the ruban slice and lit here (notes
309): you are looking at « Grand jue » in the legend, and the button is right
there. The **activity card's three `↗`** — beside the Category, Responsible and
Team field labels, inert since 2026-10-22 (notes 215) — open their editor, and
the card **commits and closes first** (notes 350): a session inside a session
would make « one card is one undo entry » false, and the card's own machinery
assumes nothing else is editing the document. It does **not** reopen afterwards —
the selection survives, so `Enter` brings it back if you want it.

**Blocked by:** 02, 04

**Status:** ready-for-agent

- [ ] `view.responsibleCounts` exists, is optional and additive, and defaults to **off**
- [ ] the checkbox sits at the foot of the Responsable editor and nowhere else
- [ ] the bloc writes « 1 activité », « 14 activités » and « 0 activité » in full
- [ ] a team of leaders counts only its own activities; a member counts only theirs
- [ ] the count comes from the same function the delete warnings use, and is part of the bloc the print surface will read
- [ ] the Légende bloc's title button opens the Catégories editor; the Responsables bloc's opens the Responsables editor
- [ ] each of the card's three `↗` opens the right editor
- [ ] the card **commits** what was typed and **closes** before the editor opens, as one undo entry
- [ ] the card does not reopen when the editor closes, and the selection is intact so `Enter` reopens it
- [ ] no `dead` command and no inert button for these six remains anywhere
- [ ] browser pass: the checkbox on and off, a zero entry, a long staff list, each of the six buttons including one from a card with a half-typed name, both themes
- [ ] four typecheck projects, `npm test`, `npm run build` green
