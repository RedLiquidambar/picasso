# The three dedicated editors — design log

Grilling session of 2026-11-14, with Julien. Decisions **326 to 349**,
continuing one sequence: 1–80 `.scratch/picasso-editing-foundation/`, 81–139
`.scratch/picasso-create-resize-select/`, 140–200
`.scratch/picasso-activity-editor/`, 201–221 `.scratch/picasso-activity-says/`,
222–245 `.scratch/picasso-grid-shape/`, 246–270 `.scratch/picasso-header/`,
271–325 `.scratch/picasso-ruban/`, 326–349 this tree's.

The second slice of the scoping session of 2026-11-08, after the ruban. It is
the slice notes 216 named when it accepted a cost: « typos printing alongside
them is the accepted cost **until the dedicated Responsible editor gives a way
to delete one** ». That sentence is this slice's mandate.

## State of the ground when this session started

The ruban slice shipped entire (all twelve tickets done, browser passes
pending in places), which hands this slice four things it would otherwise
build:

- **`chrome/dialogs.ts`** — the shared modal scaffolding, already used by the
  Tracks dialog, the field dialog and the Général controls.
- **`chrome/messages.ts` + `messages.ts`** — the message area, transient and
  persistent, with `TRANSIENT_MS`.
- **`commands.ts`** — the command table, which already carries
  `responsibles`, `categories` and `teams` as **`dead(...)`** entries, with
  icons. This slice flips three booleans and wires three actions.
- **`chrome/icons.ts`** — the glyph set, including `responsible`, `category`
  and `team`.

And the picture is the header slice's again: **the model is nearly complete
and the interface is nothing.** `renameResponsible`, `removeResponsible`,
`setResponsibleMembers`, `addResponsible`, `addTeam`, `renameTeam`,
`removeTeam`, `addCategory` and `updateCategory` all exist and are tested, and
the two removes already cascade through activities, through every team of
leaders that listed the person, and through every header field value naming
them. Four things are missing, all found during this session:

- **`removeCategory` does not exist.** Every other remove does.
- **No merge exists** for anything.
- **`Responsible.members`** — a named, printable team of leaders — has a
  mutation, is printed by the responsibles bloc, and has **no UI anywhere**.
- **`Category.numbering`** — four strategies, two scopes, an anchor Day — is
  read by the painter, settable by `updateCategory`, and reachable from
  **nothing**.

One more fact shaped two decisions: a box shows a Responsible's `abbrev` and
**falls back to `name`** when it is empty, and a header cell does the same. So
an entry with both empty renders as a **blank** on the grid. The minting defect
is not merely ugly; it is invisible.

## The decisions

### Shape and session

326. **Three dialogs, not one tabbed editor.** A tabbed « Listes du camp » was
     offered and refused: the three are reached from three different places —
     the card's `↗`, a bloc's title button, the ruban's Activité group — and
     each of those already knows which list was meant. A tabbed dialog opens on
     the right tab and then shows two lists nobody asked for.
327. **The session is the Tracks dialog's, exactly**: modal, writes landing
     immediately, the board's repaint deferred to closure, the whole visit
     **one** undo entry, Cancel undoing the visit, undo and redo inert while it
     is open (notes 264, 269). Three dialogs of the same animal — a list you
     visit, fiddle with, and leave — and the machinery is built and tested.
328. **Deleting names the count of activities, and only that.** The split count
     (« … membre de l'Équipe Thème et chef de jour le mercredi ») was
     recommended and trimmed by Julien to the activity count alone.
329. **A Responsible's usage count joins the bloc, behind a document flag.**
     Not screen-only and not unconditional: `view.responsibleCounts`, **default
     off**, switched by a checkbox at the **end of the Responsible editor** and
     nowhere else — Affichage already carries seven items. It prints, because
     the responsibles bloc is printed content and « qui porte combien » is
     checked on paper the week before camp.
330. **The count is direct references only.** « Équipe Thème » counts its own
     six; Marion counts her own eight, not the team's. It is what the grid
     shows — a box run by the team carries *the team's* abbreviation — and it
     is the same number the delete warning needs, so there is one definition.
     A rolled-up count is the more useful number for balancing a load and was
     noted as a later nicety: two numbers in a printed bloc need a legend.
331. **Written in full: « 1 activité », « 14 activités », and « 0 activité »**
     — a zero shown, never blank, because a leader on nobody's activity is
     exactly what you want to see, and a blank reads as a rendering fault.

### What the model gains

332. **`removeCategory` cascades**, like every other remove: each activity's
     `categoryId` is cleared (losing its colour *and* its number), every
     `LibraryEntry` naming it is deleted — its `categoryId` is required, so it
     cannot survive — and the warning carries both counts. Refusing while in
     use was offered and refused: it would make a mistyped Category permanent
     the moment it was used. A « réaffecter à » button was offered and dropped.
333. **Merge exists for Responsible and Team, and not for Category.** The
     asymmetry is grounded in how each is born: a Responsible and a Team are
     **minted by typing** — the card treats three letters or fewer as initials
     and more as a name, so « MG » and « Marion Gasser » are two entries for one
     person *by design*, and notes 209 only refuses an exact duplicate. A
     Category is created deliberately in this editor; two of them is a choice.
334. **`Responsible.isTeam?: boolean`** — and **the flag, not the members,
     decides**. This reverses the 2026-09-26 rule (« having any members is what
     makes this entry a team of leaders ») because Julien wants an **empty team
     to stay a team**, which that rule cannot express. Additive and optional,
     so **no format version bump**. `withMembers` keeps deleting an empty list,
     so the JSON stays clean.
335. **The upgrade reads `isTeam = (members?.length ?? 0) > 0` when the flag is
     absent.** Julien's first instinct — « false if missing » — would have
     demoted every existing team of leaders into the people list and printed it
     as a person; raised, and corrected in the same breath. Same one-line fold,
     opposite direction.
336. **No crossing between the two lists**, and therefore no « transformer en
     équipe ». An entry is in the list its flag says. Creating a team happens
     in the teams list; a team emptied of members **stays** in it (335).
337. **Deleting a person who was a team's last member leaves the team, empty.**
     The model's cascade already strips them; with 334 in place the team keeps
     its identity instead of silently becoming a person.

### The drag

338. **One drag, two meanings within a list.** Between two rows, a line shows
     where the grabbed entry will land: a **reorder**. Centred on a row — with
     a margin — for **0.5 s**: a **merge**. A fast drag is a reorder, and a
     release before the dwell has elapsed reorders to the nearest gap, because
     the gap line is what the hand was promised.
339. **The dwell is shown by the vocabulary the app already has**: the gap line
     disappears and the target row takes the **selection ring**. On a refused
     target it is the alarm ring and the shake — « I understood you and I will
     not » (notes 191, 198, 260).
340. **Grabbing B onto A keeps A**: every activity, every member list and every
     header cell holding B now holds A, B is deleted, and **any field of A that
     is empty is filled from B** — which is what makes merging « MG » and
     « Marion Gasser » produce one complete entry rather than one half-empty
     one.
341. **No confirmation on a merge.** Offered — a dialog naming both and the
     count — and declined. **The risk is accepted explicitly**: a merge is the
     only destructive act in the app that nothing asks about, and a half-second
     hesitation while reordering is enough to arm it. Undo is the net, and it
     is one entry.
342. **A transient message says it happened**: « Marion Gasser fusionnée dans
     MG — 14 activités réaffectées », fading after 5 s. Not a confirmation —
     the cheapest possible answer to 341, and the one thing that distinguishes
     a merge from the reorder that shares its gesture.
343. **Decision 102 is scoped to planning editing**, by Julien's ruling: inside
     these dialogs an action may be pointer-only. So **merge is drag-only** —
     the « Fusionner avec… » row action was offered as a keyboard twin and
     dropped, because two routes to an unconfirmed destructive act double the
     surface it can be reached by accident. Reorder keeps its keyboard twin
     anyway (« Monter » / « Descendre », 347).
344. **Dragging a person onto a team row adds them as a member** and leaves
     them in the people list. **No dwell** for this one — there is no competing
     « between » meaning across lists, so the ring alone marks the target.
     Dropping someone already in the team is a **no-op**, not a refusal.
     Dragging a **team onto a team** is allowed: the model says it is legal and
     harmless, read one level deep, and refusing would be a rule to invent and
     remember. Removing a member stays the member row's ✕ (notes 215).

### What each editor holds

345. **A name is required; the abbrev is optional.** The box falls back to the
     name, so a missing abbrev is never a blank, while an entry with only an
     abbrev is half-invisible on the printed staff list. Entries **already**
     minted without a name are **marked** on their row (« nom manquant »), not
     refused at closure — the dialog must be able to close over the defect it
     exists to fix.
346. **Full numbering control, the anchor Day included.** The anchor is the one
     that looks skippable and is not: a camp with a pre-camp or travel day
     needs it, and without it every number on the grid is off by one with no
     way to say so. Expressed as « compter à partir du », defaulted to the
     first Day, and the whole sub-form appears only when a strategy is on.
347. **Prefix and numbering become independent**, which **reverses
     `blocks.ts`'s rule** (`prefix: c.numbering ? c.prefix ?? null : null`):

     | | prefix « AC » | no prefix |
     |---|---|---|
     | **numbering on** | box « AC 6.2 » · legend « AC » | box « 6.2 » · legend no chip text |
     | **numbering off** | box « AC » · legend « AC » | box nothing · legend nothing |

     The cell that earns the change is *prefix, numbering off*: every box of
     the Category carries one short tag, which is a real way a camp marks a
     kind of activity — and it is what makes the legend's chip readable in the
     unnumbered case for the first time.
348. **A palette of ~12 colours plus « autre… »**, the custom swatch opening
     the native picker. **No greyscale constraint** — Julien: a picasso is
     almost always printed in colour, the PDF export always will be, and a
     greyscale check belongs to the printer's own preview. The swatch shows the
     **computed ink on the chosen colour** (`inkOn`), so a box is previewed as
     it will be; no colour is ever refused, which is what `inkOn` is for.
349. **The document's order is kept and reorderable** — `doc.responsibles` and
     `doc.categories` are printed in document order by the bloc and the legend
     — with « Monter » / « Descendre » as the fields have (notes 263) and a
     one-shot « Trier par ordre alphabétique » that **actually reorders the
     document**. A view-only sort is the one option refused outright: it would
     show a list that is not the one on the paper.
350. **The card's `↗` commits and closes the card, then opens the editor**, and
     does **not** reopen it afterwards. A session inside a session would make
     « one card is one undo entry » false; and being dropped back into a
     half-filled card after fixing a name is disorienting. The selection
     survives, so `Enter` reopens it.
351. **Three smaller ones, decided without argument**: a new Category takes the
     **next unused palette colour** rather than demanding a choice; an **exact
     duplicate name is refused** in the Team and Category editors as it is in
     the card (notes 209); and a **team of leaders may carry a `role`**, since
     it is the same field and the bloc prints it.

## Decided now, built later

| Later | Carries |
|---|---|
| Print / PDF | 329's count on paper; 347's four cells on paper |
| The activity library | 332's cascade is the only thing that touches `library` today; the library slice inherits « what happens to an entry whose Category goes » as settled |
| A rolled-up usage count | 330 — « 8 (+6) », wanting a legend of its own |
| Past-midnight limits | unchanged, still its own slice |
| Phone mode | nothing |
| Team onto team by dragging | built as the « Add a member… » picker instead (a drag in the teams list is already reorder or merge); say if the drag is wanted |
| Print of the prefix table | the legend chip carries the prefix with or without numbering; paper must honour it |
| The merge dwell | built at 0.3 s, not 0.5 s (Julien, after the first hand trial) |
