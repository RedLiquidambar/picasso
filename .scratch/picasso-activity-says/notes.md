# What an activity says — the design log

Status: **built and recorded** (2026-10-26). The grilling session of
2026-10-24 settled it in four rounds; every decision below was put to Julien
and answered. The four tickets in `issues/` are merged and tried by hand. The
decisions are written where the next session will read them: `docs/DECISIONS.md`
(2026-10-26), `docs/format.md`, `docs/architecture.md` §5, `CLAUDE.md`.
`CONTEXT.md` gains nothing on purpose.

**Shipped against this log** (read it with these in mind): 204 and 213
**superseded after the build, on two throwaway prototypes** — the box's two
blocks are always side by side in halves (Teams left, Responsibles right-
aligned), the Teams 0.7em lower all-or-nothing, each block wrapping then
ending in « … » through a ladder of `em` rungs; 212 (no count, no measuring)
and the `em` unit hold. 211 reverses part of 192 as designed, and a list row
left emptied is not removed (Delete's job). Entry lines are « calm » (no line
at rest), the `↗` sits by every label, a click on the card's background
closes the list, typing on a list row does not touch it (so Escape cannot
flatten a mixed selection), `upgradePlanning` also runs on history restore, and
a light/dark button joined the bar at Julien's request. 218's
`MenuHandle.update` and the store's `beginMenu`/`endMenu` are as written; the
press vocabulary grew a `row` on `focus` and a `field`/`row` on `remove`.

**Deferred**: the grid's shape and the time axis (201a, 212's column-width
escape hatch), the header (206), the three dedicated editors (203, 209, 215,
216), the shortcut sheet (208's arrows and `remove`); `menu-ui.ts` and the
DOM adapter still have no test seam. Numbers continue the project's one sequence: 1–80 are
`.scratch/picasso-editing-foundation/notes.md`, 81–139
`.scratch/picasso-create-resize-select/notes.md`, 140–200
`.scratch/picasso-activity-editor/notes.md`, and 201–221 are this tree's.

This is the first of three slices that came out of one scoping conversation.
The other two are **the grid's shape and the time axis** (per-Track column
width, row height, line density, zoom, the time-axis context menu) and **the
header** (field add/remove/rename/retype, filling values, Track and Day
structure). The order is deliberate and is itself decision 201a below.

No prototype. Nothing here is a *feel* question of the kind the gesture
slices had — the interactions are all compositions of things the card and the
menu already do, and the one genuinely new visual rule (204) is a CSS
mechanism whose behaviour is defined rather than judged.

## Scope and order

201a. **Three slices, in this order: what an activity says, then the grid's
    shape, then the header.** This one goes first because it changes what a
    box CONTAINS. The grid slice exists to let a leader tune column width and
    row height until the board reads well; tuning them against box content
    that is about to grow a second row would be tuning twice. The header slice
    goes last because its model is already complete (`fields.ts` has the whole
    mechanism, types included) so it is almost pure adapter work, and because
    it wants the reference-search widget this slice reshapes.

201b. **The grid slice is NOT split from the controls that drive it.** A slice
    that changes widths with nothing to set them cannot be tried in a browser,
    and the browser is this project's verification. Recorded here because it
    was the tempting split and it was rejected.

## The format

201. **A flat list, no lead.** `responsibleIds?: string[]` — optional, absent
    meaning none, never empty, no duplicates, no privileged first element.
    Considered and rejected: keeping `responsibleId` as a *principal* beside a
    list of others. In the Excel picassos a cell holds initials side by side
    with nothing marking one of them, and a camp that really distinguishes
    « responsable » from « aide » has `Responsible.role` for it. The cost of
    being wrong is high — a lead cannot be retrofitted without re-reading
    every file and every box — which is exactly why it was asked first.

202. **Ordered as typed, displayed as stored.** Not sorted on write, not
    sorted on display, not reordered when a fourth name joins three. « JG, MT »
    may mean something to the leader who typed it in that order, and nothing
    should reshuffle under their hand. Two activities holding the same two
    people in different orders therefore look different; that is honest, not a
    bug. It also makes the menu's toggle a plain append.

203. **`Responsible.members` survives, and the log says what each is for.** A
    Responsible carrying `members` is a *named, printable* team of leaders
    (« Équipe Thème ») — it appears once in the responsibles block with its
    members expanded one level, and once per box as a single abbreviation. An
    activity's `responsibleIds` is an *ad-hoc* pairing nobody wants to name.
    Deprecating `members` would print three initials on every box the Équipe
    Thème runs and lose the grouping in the block; forbidding the two from
    mixing on one activity would be a rule with no victim. Without this
    decision written down, `members` reads as dead weight to whoever comes
    next.

207. **A Team is multiple too.** `teamId?: string` becomes
    `teamIds?: string[]`. « Les Écureuils et les Lynx font la vaisselle » is a
    real sentence in a real camp, and the whole mechanism — list in the
    format, rows in the card, toggle in the menu, join in the box — gets built
    once in this slice either way. Making Team single now would mean a later
    slice reopening all five of those places for a change already designed.

206. **Header fields stay single-valued.** A `responsible`-typed Day field
    (the Day leader) keeps one id, and so does a Track field. A Day has one Day
    leader by definition; a camp needing two declares a second field. Decided
    here rather than left open because the header is slice three's whole
    subject, and handing it a half-made decision about the value shape it is
    about to build an editor for is how a slice inherits someone else's
    argument.

## What a box says

204. **Two blocks, and the box's HEIGHT chooses their arrangement.** The
    responsibles and the Teams are two elements under the title: stacked
    vertically when the box is tall, sharing the width in equal halves when it
    is not. The mechanism is a CSS container query on the box's content
    element — `container-type: size`, which that element already qualifies for
    (a definite height from the box, a definite width from the grid) and whose
    implied paint containment is already what it is there for (notes 78).

    The threshold is written in `em`, which inside a container query resolves
    against the *container's own* font-size. That is what makes it
    font-relative rather than pixel-relative, and it is not a detail: the grid
    slice's zoom will scale a box's height WITHOUT scaling the font, so a
    pixel threshold would drift out of true the first time anyone zooms. A
    browser's own ctrl+wheel zoom scales both and the ratio is unchanged, so
    one rule covers both kinds of zoom.

212. **No count, no `+N`, no measurement.** Rejected after being recommended:
    a `+2` badge needs arithmetic, arithmetic needs the line height known in
    JS, and that makes the stylesheet and the painter two sources of one
    truth — beside a container query that would be deciding the same thing
    independently. Instead each block ellipsizes, and in the shared-width
    arrangement the two split the width equally (`flex: 1 1 0`, not
    `1 1 auto`: equal halves, never proportional to content). **The escape
    hatch for a camp with long Team lists is the per-Track column width of
    the next slice** — which is part of why that slice exists.

213. **One line per block, names joined by a comma.** Not one name per line on
    a tall box: a box's height would then change how much room the TITLE has,
    and the title is the one thing that must always be legible. `JG, MT, CL`,
    and the `·` that joined Responsible and Team disappears entirely — with
    two separate elements there is nothing left to join.

219. **The abbreviation fallback stays in `layoutBoard`; only the join is the
    painter's.** A `BoardBox` carries both lists already resolved to display
    strings — the abbreviation, falling back to the name for a Responsible a
    card minted without one. Moving that resolution into the painter would put
    it where there is deliberately no test seam. The painter does nothing but
    `.join(', ')`.

216. **The responsibles block still lists everyone, used or not — on
    purpose.** `blocks.ts` filters the legend to Categories actually used but
    maps the responsibles block over every Responsible, and this slice makes
    minting more frequent (every card and every menu toggle can create one).
    Filtering was recommended and refused: the block in a real picasso lists
    the camp's staff, some of whom run nothing on the grid. Typos printing
    alongside them is the accepted cost until the dedicated Responsible editor
    gives a way to delete one.

## The card

205. **Responsible and Team become vertical row lists.** Beside the field's
    label, aligned to its top, one row per chosen entry showing the **full
    name**, and a blank row at the end that becomes a text field when it is
    reached. That blank row searches exactly as the field does today: the list
    opens on typing, and a Responsible or a Team matching nothing is minted on
    Enter (notes 161, 192 as shipped). Category stays a single-value row and
    therefore looks unlike the other two, which is correct: it *is* unlike
    them.

208. **Tab is between fields, the arrows are within them.** Tab enters
    Responsible at its first row and the next Tab leaves for Team; it never
    steps row by row. ↑/↓ walk the rows and wrap, the blank row included —
    when the suggestion list is CLOSED. With the list open they walk the list,
    as they do today. One consequence accepted out loud: on a field with four
    responsibles, Tab visits none but the first, and the arrows are the only
    way to the rest. That is the normal shape of a token field.

221. **The row cursor needs almost no new press vocabulary.** `move` serves
    double duty on the rule above — list open, it moves in the list; list
    closed, it moves between rows — and the only addition is a `remove` press,
    which Delete and the ✕ both produce. `EditorSession` grows a per-field
    list of chosen ids and a row index so the adapter can paint it. Everything
    stays drivable through `editorPress`, which is what keeps the store the
    seam for the whole card.

209. **Already-chosen entries are filtered out of the list, and an exact
    duplicate refuses.** They are visible in the rows above; offering them
    again is noise. The case that filtering creates has to be answered
    explicitly: type the exact name of someone already on the list and the
    list is empty, which for a Responsible currently produces the « créer … »
    row — minting a SECOND Marion. So that case refuses instead: the shake and
    the alarm ring of notes 191/198, writing nothing. A duplicate name in the
    responsibles list is the one outcome here that silently corrupts a
    document.

211. **No « aucune … » row for these two fields; Category keeps it.** Deleting
    the rows is how a list empties, and a « aucune » entry in a list whose job
    is now « which one to ADD » is a category error. This reverses part of
    notes 192 for Responsible and Team only.

210. **Over several activities: `—` when the sets differ, and a commit
    replaces the whole list.** The existing rule, generalised from
    value-equality to set-equality; an untouched field still writes nothing.
    Showing the intersection or the union with per-row partial marks was
    considered and rejected — both need a three-state notion the card has
    never had, and the menu already covers what they are for.

    **The principle, which is the reason this is not a limitation: the card
    says what an activity IS; the menu adds and removes.** That is what lets
    every field in the card stay a statement of a whole value while a mixed
    selection remains workable.

214. **A click on a row opens that row's list, to replace that person.** The
    rule set one commit earlier — a click opens a field's list while Tab does
    not — and a row is a field. A click on the blank row opens the full list,
    as clicking an empty field does today.

215. **A ✕ on every row, always visible.** Recommended on hover and on the
    focused row only; Julien chose always. Delete is the keyboard's way and
    the ✕ is the pointer's, because « take Marion off this activity » is the
    one operation lists make newly necessary and decision 102 does not allow
    it to be keyboard-only. The `↗` moves up beside the field's label, once
    per field: it opens the Responsible editor, not « edit this one ».

## The menu

205b. **The Responsible and Team submenus toggle.** A replace would make the
    menu lie once lists exist — clicking « Théo » on an activity that already
    has Marion would silently drop her. Each entry's mark becomes three-state
    (all of the selected have it / some do / none do), and « No responsible »
    clears the list.

217. **A single-valued submenu closes on a pick; a multi-valued one stays
    open.** The distinction is already visible to the user as one tick versus
    several — the radio/checkbox convention — and choosing a Category genuinely
    IS finished after one click, where leaving the menu open afterwards would
    read as « I didn't take that ». The mark's shape carries it. Every action
    on the root menu is single-shot and closes, as today.

218. **One undo entry per open-menu session.** Toggling four leaders is four
    store calls and must cost one `Ctrl+Z`. The card already established that a
    panel opened, worked in, and closed is one undoable act (notes 151, 152);
    a menu kept open precisely so several ticks can be made is the same shape.
    `store.ts` grows a menu session beside the editor session and reuses its
    machinery. The alternative — one entry per toggle — would be the only
    place in the app where one visible operation costs four undos.

    This changes the component's contract: today it closes and *then* fires
    the pick (« The action chosen. The menu has closed by then. »). A kept-open
    menu needs `MenuHandle.update(items)` so the shell can hand it fresh items
    after each toggle, and the component must preserve which submenu is open
    and which row is active across that update. **The stay-open flag is set by
    `menu.ts`'s DATA, never derived in the component**, so `menu-ui.ts` stays
    ignorant of the domain (notes 54).

## The boundary

220. **The legacy fold is a pure `upgradePlanning` in the model, called by the
    loader.** One place where a `responsibleId` or a `teamId` from an older
    file becomes a one-element list, testable at the model's own seam, rather
    than a branch in every reader. Inside the app the old fields do not exist
    at all: they are gone from the types, so the compiler finds every call
    site, and there is no compatibility layer to delete later.

    This is the format's additive rule (PLATFORM.md §3) honoured where it
    actually applies — at the file boundary. It is NOT the autosave exception
    of 2026-10-18: `doc.version` moves, and a file written by an older build
    still opens.

## Decided now, built later

| Later slice | Carries |
|---|---|
| The grid's shape and the time axis | 201a, 201b, 204's zoom consequence, 212's escape hatch |
| The header | 206, and the reference-search widget this slice reshapes |
| The three dedicated editors | 203's naming problem, 209's refusal, 215's `↗`, 216's typos |
| The shortcut sheet | 208's arrows and `remove` join the one bindings table |
