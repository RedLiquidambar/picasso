# 03: The scale — two icons, four states

**What to build:** the control that decides how big the picasso is on the paper,
in the vocabulary a leader already knows from Excel.

Two **fit icons** join the ruban's Impression group beside the big button, with
orientation: « toutes les heures sur une feuille » and « tous les jours sur une
feuille ». Between them they make four states:

| | days fit one sheet | days free |
|---|---|---|
| **hours fit one sheet** | scale is the smaller of the two fits | scale from the sheet's **height** |
| **hours free** | scale from the sheet's **width** | **« échelle des jours »**, set by hand |

« Hours » is the camp's hours — the limite horaire, the same on every Day.
« Days » is every Day of the camp.

**In the three fit states the days per sheet are derived, not chosen.** The
paginator **fills** each sheet with as many Days as the remaining width takes, so
sheet 1 may hold three and sheet 2 four. That is not a rounding artefact: **Days
are not equal width** — a Day hiding Tracks is narrower than one showing four —
and a repeated bloc eats width on the sheets it appears on. Offering « N jours
par page » as a control would put two numbers in competition with one scale, and
one of them would lose silently.

So « échelle des jours » is a **cause in one state and an effect in three**, and
it must *look* different in the two cases — greyed, showing the derived
percentage — or a leader will type into it and watch it snap back.

The result goes in the **bottom strip**, beside the screen zoom: « 4 feuilles :
3, 3, 4, 2 jours · échelle 71 % ». That is the one thing the sheets cannot show
at a glance, and the bottom right is already where this app says « my screen,
not my document ». Below **50 %** — where the board's 9.6 pt base becomes
4.8 pt — the aperçu **warns**; it does not refuse.

**Blocked by:** 02

**Status:** built — the browser pass is Julien's

- [ ] the two fit icons and orientation sit in the ruban's Impression group beside the big button
- [ ] each of the four states derives the right multiplier and the right sheet count
- [ ] in a fit state the days per sheet are **filled**, and sheets may hold different numbers of Days
- [ ] a Day hiding Tracks is narrower, and the fill accounts for it; so does a bloc repeated on a sheet
- [ ] « échelle des jours » is editable in one state and greyed, showing the derived value, in the other three
- [ ] the bottom strip shows the sheet count, the days per sheet and the scale, beside the screen zoom
- [ ] a scale below 50 % warns and still prints
- [ ] the screen zoom changes nothing about what prints
- [ ] browser pass: all four states on a twelve-day camp, printed at least once from each
- [ ] four typecheck projects, `npm test`, `npm run build` green
