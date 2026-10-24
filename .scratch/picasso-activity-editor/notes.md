Status: **built and recorded** (2026-10-24). The throwaway prototype went
through two passes by hand and Julien declared it had shown what he wanted
(2026-10-22); 62 synthetic checks green, and it stays in `prototype/` as the
only form in which these assertions could be made before the implementation
existed (its `#demo` hooks are the reference for each state). The eleven
tickets in `issues/` are merged. The decisions are written where the next
session will read them: `docs/DECISIONS.md` (2026-10-22, « La fiche
d'activité » — five reversals and six deviations — and 2026-10-24, the
menu), `docs/architecture.md` §5, `CLAUDE.md`. `CONTEXT.md` gains nothing on
purpose: « card » and « editor » are UI, not domain.

**Shipped against this log** (so read it with these in mind): 192 reversed —
Tab and Enter take the *first* real match, and a Responsible or Team matching
nothing is created on Enter; a Responsible typed in the card is initials if
three letters or fewer, else a name (the board falls back to the name); the
list is mouse-pickable; 196 settled as (c), whole board in reading order, with
Shift+Enter backwards (197), the arrows' walk left alone; ticket 06 needed no
source change.

**Deferred** (restated for whoever picks up next): the Library and its own
Categories (141); the three dedicated editors the `↗` buttons point at (156);
the shortcut sheet (`Aide` is inert); cross-document paste (168); the header
and time-axis menus (37).

**Read 178–195 before 147–157: they reverse five of them.**

# The activity editor, the context menu, the clipboard — decisions

Running record of the /grill-me session of 2026-10-18, which precedes the
third editing slice. Not a spec: a log, so a later session doesn't
re-litigate what is already settled. Numbering continues the second slice's,
which ended at 139 — a reference like (50) below points at
`.scratch/picasso-editing-foundation/notes.md`, and one like (95) at
`.scratch/picasso-create-resize-select/notes.md`, not here.

Read the editing foundation's notes first. This slice cashes its "Decided
now, built later" rows *Inline editing* (50, 51), *Clipboard* (55, 60, 61,
62, 63), *Context menu* (54–59) and *Copy* (48) — and it amends four of
them, which is the part a later session must not miss: 50 (Team joins the
cycle), 53 (unchanged, but it is what forbids Tab-walking the board), 55
(one `Edit` item, three submenus, "Contract in track"), and 54 (the native
menu is suppressed in edit mode only).

## State of the ground when this session started

- The second slice shipped (branch `editor/create-resize-select`,
  2026-10-18): create, delete, resize, the whole-day extend, multi-selection,
  the lasso, the block move and the Ctrl-drag copy. Its principle carries
  into this one: **a press commits nothing the hand has not confirmed by
  travelling** — and its analogue here is 150, *nothing is ever
  auto-accepted*.
- **`mutations.ts` has no label setter.** `setActivityCategory`,
  `setActivityResponsible` and `setActivityTeam` exist; `setActivityLabel`
  and the batch forms the multi-edit needs are the only new model code this
  slice requires. No format change (see 141).
- **A box is small.** `PX_PER_MINUTE = 1.2` and `--board-col-width: 7rem`
  make a 30-minute activity ~112×36px. That single fact rules out editing
  three fields inside the box, and is why 144 is a card rather than an
  in-place form.
- **A box paints `number + label` and a `responsible · team` line.** A
  Category is *only* a colour on the board — there is no Category text in a
  box to edit in place.
- **The keymap is bare letters on `window`** (`main.ts:903`: `N`, `D`, `E`,
  `C`). A text field has to suspend that handler wholesale (154), and the
  same fact kills the fastest-imaginable naming gesture (see 144's rejected
  alternatives).
- **`validate.ts` accepts any `version >= 1`** and the format is additive
  (`PLATFORM.md` §3) — so the Library's eventual model change needs no
  version bump when it comes.
- **`N` sows unnamed boxes** (82, 89) and has since the second slice. This
  slice is what ends that.

## Settled

### Scope

140. **The slice is: the activity editor, the context menu, the in-document
     clipboard, `C`+arrow copy.** Out, by name: the Library (141), the
     dedicated Responsible / Category / Team editors (156 places their
     buttons, inert), the shortcut sheet (the menu's `Help` item does nothing
     for now), cross-document paste (168), version history (142).
141. **The Library is deferred whole**, and the model's current
     `LibraryEntry` does *not* mean what Julien means by a Library. The code
     has a Bento-shaped preset: `{ label, categoryId, defaultDurationMinutes }`
     whose `categoryId` **must** resolve against `doc.categories`
     (`validate.ts:380`). What is wanted is a **bank of typical activities
     shipped with a planning** — usable on an empty one, carrying **its own
     Categories**, which must stay out of the planning's Category list and
     out of the legend until an entry pulls one in. That is a format change
     (a sibling `libraryCategories` list, the relaxed check, a name-matched
     import), and it is not needed for a first version. **Consequence here:
     the name autocomplete reads only `doc.activities`' labels, never
     `doc.library`** — reading an always-empty list would be dead code the
     Library slice would rewrite anyway. And `defaultDurationMinutes` goes
     with it: **no pick ever changes a duration** (159).
142. **Autosave / crash recovery (65) runs in parallel, in another session**,
     started 2026-10-18. It is app wiring only — `kernel/src/autosave.ts`
     already exports `putRecovery`/`getRecovery`/`clearRecovery`/`addVersion`/
     `listVersions`/`pruneOld` and nothing in `picasso/` calls any of them —
     so it needs no change in the kernel zone `PARALLEL-WORK.md` §1 says
     never to parallelise. The boundary: **it owns `recovery.ts`, `boot.ts`
     and the shell banner; this slice owns `main.ts`'s keymap, the board
     adapter, and the new card and menu modules.** Neither touches
     `store.ts`, `drag.ts`, `board/*` or `mutations.ts`. A version-history UI
     is not in its scope, or the two slices meet in the same panel.
143. **No `chrome/` prefactor** (39's extraction was proposed and declined):
     the parallel branch was already running, so moving code out of
     `main.ts` would have manufactured the conflict the prefactor was meant
     to avoid. The card and the menu arrive as **new modules**, touching
     `main.ts` in a handful of lines — one import, one mount, the keymap
     guard.
143b. **One branch**, model mutation first, then the card, then the menu,
     then the clipboard, then `C`+arrow — for 98's reason, unchanged.

### The card

144. **An anchored card: not a modal, not an enlarged activity.** One row per
     field, a read-only title row, ~17rem fixed width whatever the box's size,
     animated out of the selected box's **centre**. Three alternatives were
     rejected on facts rather than taste: **true in-place** (a 30-minute box
     is ~112×36px, and a whole-day band is a Day wide — one case can't hold
     the fields, the other is absurd); **a centred modal** (the eye leaves
     the board, and the focus trip is what "smooth and fast" was asking
     against); **type-to-name on the board**, the fastest gesture imaginable,
     which **cannot exist** because a bare letter starting a rename would
     kill `N`/`D`/`E`/`C` (40, 41).
145. **Four fields, all four in the Tab cycle: name → responsible → category
     → team.** This **reverses 50**, which kept Team out of the cycle and on
     the right-click only. The reason it reverses: once a card shows the row,
     a row you can see and cannot reach with Tab is a trap, and 55's "edit
     team" item would otherwise need a second piece of UI for one field.
146. **No times in the card.** The grid owns time; parsing, validating and
     clamping a typed "12:05" is a different interaction and would double
     the slice. Reopen only if the 15-minute snap turns out to be fought.
147. **A read-only title row** — `Mardi · 2B · 09:00–10:30`. The card covers
     the box it is editing, and 148's chaining walks you onto boxes you have
     not looked at: without the title row you would be typing into an
     activity you cannot see.
148. **Enter opens. Tab / Shift+Tab accept the highlighted suggestion and
     move one field. Enter accepts, validates and closes. Ctrl+Enter
     validates and opens the next activity's card, Ctrl+Shift+Enter the
     previous.** Tab from the last field **wraps to the first and never
     leaves the card**, which is what keeps 53's "the grid is ONE tab stop"
     true. Tab-walking the *board* was considered and rejected for exactly
     that reason: it would take Tab away from its job of escaping the grid.
149. **↑↓ move in the suggestion list — and that IS 50's "change a choice
     field"**, because for the three reference rows the suggestions *are* the
     values. One meaning for the key, not two.
150. **Nothing is ever auto-accepted.** A suggestion applies only while it is
     highlighted. Type `Grand jeu` by hand, never touch ↑, and the Category
     does not change — otherwise typing a name that happens to match would
     silently recolour a box someone had deliberately coloured. This is the
     slice's form of *the hand decides, not the press*.
151. **Escape is two-stage**: with a suggestion list open it closes the list;
     otherwise it reverts the whole session and closes (50's total safe out).
     **On a card opened by a create, that Escape also removes the activity**,
     as one undo entry covering the create and the naming — so `N` then
     Escape, or a mis-drag then Escape, leaves the board as it was instead of
     littering it with an unnamed grey box. A deliberately unnamed activity
     is then made with **Enter on an empty name**, which the format allows
     (`validate.ts` types `label` as a plain string).
152. **One undo entry per card session**, written when it closes, and nothing
     written when nothing changed. Per-field commits would cost three Ctrl+Z
     to undo one card.
153. **Click outside commits.** A hand that clicks elsewhere has moved on,
     and silently discarding what was typed is the worse failure; Escape is
     the explicit way out. **A click on another box commits, selects it, and
     does NOT open its card** — one stray click must not re-target a card you
     thought you were still in.
154. **The board's keymap is suspended while the card is open.** Only Enter,
     Escape, Tab and ↑↓ belong to the card; every letter types.
155. **The name field shows the computed number as static grey text before
     the caret**, not selectable, not deletable, **recomputed live when the
     Category row changes**. A numbered Category's prefix is computed and
     never stored (2026-09-06), the box paints `number + label`, and a field
     showing only the label is what makes someone type `SC 2.1 Feu` and get
     it twice on the board.
156. **Each reference row carries an inert `↗`** to its own future dedicated
     editor — three buttons, not one shared, so each row already points at
     its own destination. (A gear and a pencil were both rejected as
     over-used.) Placed now, wired later — which makes those three editors a
     **named follow-up**, not an optional extra, especially since 161 mints
     Responsibles with no name.

### The suggestion list

157. **It opens on focus with the full list**, nothing highlighted, and
     filters as you type. It **floats over the rows below** rather than
     pushing them down — so the card's height never moves while you search —
     is **sized to its content**, **capped at a maximum height**, and scrolls
     past that. **Alphabetical.**
158. **A name suggestion is keyed on the (label, Category) PAIR**, each row
     carrying its colour chip:

     ```
     Repas             ■ Repas
     Rangement du camp ■ Services
     Rangement du camp ■ Technique scoute
     ```

     The alternative — one row per label, Category taken from the most
     frequent use — is a hidden heuristic choosing a colour. Two rows for one
     label is not a defect of the list: it is how an inconsistency in the
     planning becomes visible, and picking either row fixes that box.
159. **A name pick always overwrites the Category**, and **never touches the
     duration**. Overwriting is Julien's call (the alternative, "fill only an
     empty Category", makes a mass rename of twenty meals leave twenty
     colours alone). The duration rule is 141's consequence: the box's height
     is always the hand's.
160. **Matching**: case- and accent-insensitive, and a candidate matches on
     any of — a prefix of the Category's `prefix` or the Responsible's
     `abbrev`; a prefix of **any word** of the name; the **acronym** of the
     name's words; a **substring**. For "Sport de Camp": `Sport` ✓ `SC` ✓
     `sdc` ✓ `port` ✓ `Sorti` ✗. No fuzzy matching — on a dozen leaders it is
     unpredictability with no payoff. A **team of leaders matches on its own
     abbrev and name only, never on its members'**: the model reads `members`
     one level deep (`types.ts`) and so does the search.
161. **Creation on the fly for Responsible and Team only, never for
     Category.** A Responsible is minted as `{ abbrev: <typed>, name: '' }`
     and a Team as `{ name: <typed> }` — both valid documents. A Category
     carries a colour, a prefix and a numbering strategy that a one-line
     field cannot ask for, and "twenty Categories for five used" is the thing
     to avoid; the Category editor and the Library will offer them properly.

### Multi-selection

162. **Enter on N>1 opens the same card, with all four rows live — the name
     included.** Renaming every meal of the camp at once is the use case.
     A row whose values differ **shows `—`**, the same resting mark as the
     reference rows, and **a row writes only if it was touched** (so an
     untouched Enter blanks nothing). A name pick's Category side-effect
     applies to all of them, which is the point. One undo entry for the lot.

### The context menu

163. **54's generic component, grid-only, pointer-only**, with this list —
     which **amends 55**: `Edit` · `Category ▸` `Responsible ▸` `Team ▸` · —
     · `Cut` `Copy` `Paste` · — · `Extend to whole day` / `Contract in track`
     · `Delete` · — · `New activity here` · `Help` (inert). Three amendments
     to 55: there is **no "edit name"** item, only `Edit`, which opens the
     card; **all three reference fields get a submenu** for direct change,
     not Category alone — same component, same list-building code, and
     direct-change-without-a-dialog is what a submenu is for; and the
     whole-day item is two-way, **"Contract in track"** rather than "return
     to the Track". Multi-selection behaviour is 57's, unchanged.
164. **No keyboard opening of the menu** — no `Menu` key, no Shift+F10. Every
     function in the menu is already on a key, so a keyboard route to it
     would be a second way to do what the keyboard already does.
165. **Show mode gets the NATIVE browser menu.** This narrows 54's "the
     native menu is suppressed on the board" to **edit mode only**: in show
     mode Picasso has nothing to offer, and suppressing the native menu would
     rob a reader of copy, print and open-in-new-tab.
166. **Submenus open on hover after ~120ms, or on click, or on `→`** once the
     menu is open; `←` or Escape closes back to the parent. No delay at all
     makes the menu flicker as the pointer crosses rows on its way down. The
     menu **closes on scroll** rather than following — one that slides with
     the board during an autoscroll is worse than one that vanishes. Position
     and flipping are the card's rules (144).

### The clipboard

167. **In-document only, fragment payload** (60, 61), and 63's placement. For
     a **block**: the earliest-and-leftmost activity lands at the paste
     point and the others **keep their relative offsets** across Tracks and
     Days — a copied morning pastes as a morning, not as a stack — clamped at
     the last Day, **never creating one**; a band stays a band. A paste
     **selects what it pasted** (so Ctrl+V Ctrl+V walks a Track and Enter
     edits what just landed) but **does not open the card**: a pasted
     activity arrives named. Cut removes immediately (62).
168. **Cross-document paste stays out**, and with it 61's "match a Category
     by name, else create it". That rule is the Library's question too (141),
     and the two should be answered together rather than twice.

### Copy

169. **`C`+arrow ships**, with **48's semantics**: one copy per held `C`,
     which then keeps *moving* — holding `C` and pressing → four times means
     "put a copy four steps right", not "sow four copies"; releasing `C` ends
     the session, so pressing it again makes a new copy. Each arrow press is
     its own undo entry, as `D`+arrow already is. On a multi-selection it
     copies the block, like Ctrl-drag. This is what 81 deferred, and the
     reason it was deferred stands: the `held` Set in `main.ts:858` is
     stateless and knows nothing of a session that has already produced its
     copy.

### Process

170. **A throwaway prototype first**, 66's precedent: hard-coded invented
     data, no import from `picasso/src/`, in
     `.scratch/picasso-activity-editor/prototype/`. It covers only what
     cannot be judged by reading — see the next section. **The context menu
     gets no prototype**: it is a conventional widget and submenu behaviour
     is not a matter of taste.
171. **No sample-camp change.** The library seed went with 141, and
     `sample-camp.ts` already carries three Categories and enough activities
     for the (label, Category) pairs of 158 to be real in `npm run dev`.

## What the prototype must answer

Only things a browser can tell us and reading cannot:

- **The card's anatomy** (144, 147, 157) — is ~17rem right, does the title
  row earn its line, does one row per field read as a form rather than as a
  swollen box.
- **The grow-from-centre animation** — does it help place the card, or
  disorient; is a plain fade better.
- **The flip at the board's edges** — does a card on the last Day or at the
  bottom of the grid feel broken, and what margin to flip at.
- **The floating list** (157) — the right maximum height, whether covering
  the rows below is comfortable, whether alphabetical-only beats
  relevance-then-alphabetical once a query is typed.
- **The whole key set** (148–151) — whether Tab-accept is natural, whether
  Ctrl+Enter chaining down a Track is actually fast, whether the two-stage
  Escape is understood without being told, and whether 150's
  nothing-auto-accepted is a safeguard or an annoyance in the hand.

## Findings — the prototype (2026-10-18)

`prototype/index.html`, opened straight in a browser (no server, no build).
`#selftest` runs **61** synthetic checks and prints them in full, in place of
the board; `#demo` opens a card with its list deployed, `#demo-bord` opens
one on an evening activity that is scrolled out of sight, `#demo-menu` opens
the context menu with the Category submenu out, and `#demo-refus` shows a
refused Category — they exist so the thing can be judged from a screenshot,
and they cut the animation, since a capture cannot see a transition.

What is in it: the card and its four rows, the search lists on all four
fields, the whole key set of 148–151, creation on the fly, the multi-edit,
`N`, delete, Ctrl+Z, and the knobs (width, appearance, anchor, list height,
sort, edge margin, title row). What is **not**: the context menu, the
clipboard, `C`+arrow — 170.

172. **The list's cap must be the room on screen, not only a row count.**
     157 says "a maximum height", which reads as a number of rows — and a
     twelve-item list opened on a 20:00 activity ran straight off the bottom
     of the board, because the *card* had been clamped into view but the list
     had not. The rule the spec must carry: take the side with more room,
     then cap at the smaller of the two ceilings (the row count and the room
     actually available), with a floor of about two rows below which a list
     stops being one.
173. **When the list flips above the field it covers the title row** (147) —
     and it does so precisely in the case where the card has been pulled far
     from its activity, which is when the title row is the only thing tying
     the two together. Open for Julien: accept it, or keep the list always
     below the field and cap it harder.
174. **A clamped card can end up far from the activity it edits.** An evening
     activity scrolled out of sight puts its card in the middle of the
     afternoon. The clamp is still right — an off-screen card is worse than a
     displaced one — but it is what makes 147 load-bearing rather than
     decorative.
175. **An animation must never be what makes the control visible.** The
     grow-from-centre starts at `scale(.2); opacity:0` and blooms on the next
     frame; a `requestAnimationFrame` that does not fire leaves the card
     invisible while the readout says it is open — which is exactly what the
     first headless capture showed. The prototype carries a 300 ms fallback;
     the implementation must carry the same, or not animate.
176. **The headless pass is green**: 22 checks in Firefox cover Enter
     opening, the title row, the list opening on focus with **nothing**
     highlighted, ↓ highlighting, Tab accepting and advancing, a (label,
     Category) pair carrying its Category, Tab wrapping from the last field
     to the first, **one** undo entry per session, the label actually
     written, `N` creating and opening, the two-stage Escape removing the
     creation, the six matching cases of 160 (`Sport` `SdC` `sdc` `port` ✓,
     `Sorti` ✗, `equipe` → "Équipe Thème"), creation on the fly offered for
     Responsible and Team and **never** for Category, and the multi-edit's
     `—` placeholders with nothing written until a row is touched.
177. **What a screenshot cannot settle, and Julien's pass must**: whether
     17 rem is right; whether the grow-from-centre places the card or
     disorients; whether covering the three reference rows while searching a
     name is comfortable (it is what 157 asks for, and it does hide the
     Category you are about to overwrite); whether Tab-accept is natural;
     whether Ctrl+Enter down a Track is actually fast; whether the two-stage
     Escape is understood without being told; and whether 150's
     nothing-auto-accepted reads as a safeguard or as an extra keystroke.

## Amended after Julien's first browser pass (2026-10-18)

The card and its keys were tried by hand. Four of the settled decisions did
not survive contact, and the reasons are worth more than the decisions were.

178. **The suggestion list opens only while typing** — this **reverses 157**
     ("opens on focus with the full list, nothing highlighted"). Julien's
     verdict on the thing in the hand: *« il est affreux d'utiliser ^^ »*.
     Browsing a dozen rows with ↑↓ before having typed anything is not a
     shortcut, it is a menu you did not ask for; and it put a list over the
     three rows you were about to read every single time a field took focus.
     Emptying the field closes the list again. ↑↓ now do **nothing** when no
     list is open.
179. **→ completes** with the highlighted row, or with the **first** one when
     nothing is highlighted, and closes the list. This is the one key that
     accepts without ceremony, and the only place where something applies
     without having been highlighted first — a deliberate exception to 150,
     because → is unambiguous: there is exactly one row it can mean.
180. **Enter is two-stage, like Escape**: with the list open it **chooses**
     and closes the list; with the list closed it **validates** and closes
     the card. This **amends 148 and 150**, where one Enter did both. Enter
     on nothing highlighted closes the list and writes nothing (150 holds).
     `Ctrl+Enter` stays one-shot: it accepts, validates and chains.
181. **No title row** — this **reverses 147**. *« Je sais où je clique. »* In
     its place, a thin **header strip carrying the Category's colour**, which
     changes under the hand when the Category row changes. The colour is the
     identity, and it costs no line of text. (147's worry — a chained card on
     a box you have not looked at — is now carried by the colour alone; watch
     for it on the next pass.)
182. **A ✕ in the header closes the card by validating** — the mouse's
     equivalent of Enter, and consistent with 153's click-outside. **Open for
     the next pass**: a ✕ reads as "dismiss" to some hands, and if it should
     cancel instead, then Escape and ✕ agree and the mouse has no way to
     commit but clicking away.
183. **A closing animation**, the mirror of the opening one. Implementation
     note: a card that is closing is no longer the card but is still on
     screen, so the painter has to keep it alive for the length of the
     animation (the prototype calls them *ghosts*).
184. **The name row is taller and larger than the reference rows.** It is the
     field one opens the card for; the other three are settings.
185. **Settled by the pass**: 17 rem wide, grow-from-centre, 12 px edge
     margin, 8 rows of list. 157's "capped at a maximum height" keeps 172's
     correction — the room on screen caps it too.
186. **A click on a suggestion must not read as a click outside** — it did,
     and it closed the card. The cause is worth carrying into the
     implementation: accepting a row **removes the list from the DOM**, after
     which `card.contains(event.target)` answers *false*, and the
     outside-click listener then treats the click as a click away. The
     outside-click listener must run in **capture**, before any handler can
     detach what was clicked. The same listener must **ignore right-button
     presses** and leave them to `contextmenu`, or a right-click inside a
     multi-selection collapses it before 57 can keep it.
187. **The context menu is in the prototype**, with only the **editing**
     items wired: `Éditer…`, the three direct-change submenus, `Supprimer`,
     `Nouvelle activité ici`. Cut / Copy / Paste / Extend / Help are drawn
     **greyed**, so the menu's shape can be judged without pretending they
     work.

### Findings from building that round

188. **The menu is long**: thirteen entries, ~300 px, and it clamps against
     the bottom of the window when opened low on the board. Worth asking on
     the next pass whether Cut / Copy / Paste and Help earn their rows, or
     whether the clipboard belongs only on the keyboard.
189. **The submenu needs no delay on the way *out*, only on the way in.** The
     120 ms of 166 is what stops the flicker when the pointer crosses rows
     downward; closing is immediate when the pointer reaches another row with
     a submenu, or the walk between a parent row and its submenu feels gummy.

## Amended after Julien's second browser pass (2026-10-18)

190. **The coloured header carries the name.** This **amends 181**, which put
     the Category's colour in a strip of its own: *« le bandeau coloré peut
     être le nom de l'activité, pas un vide additionnel au-dessus »*. One
     row now holds the computed number, the name field and the ✕, on the
     Category's colour, with the ink chosen for contrast — so the card is a
     coloured title and three settings, and it is a row shorter.
191. **A search with no result says so, and the first Enter refuses.**
     *« Quand j'entre un mauvais nom de catégorie, rien ne me le montre. »*
     Two halves. The list **stays open on zero results** and says *aucun
     résultat* — a list that vanishes is indistinguishable from a list that
     never opened. And **Enter on a reference field whose text matches
     nothing refuses**: the field shakes and takes an alarm ring, nothing is
     written, nothing is corrected for you, and the list stays. **The name
     field is exempt** — free text matching nothing is the normal way to name
     a new activity.
192. **A unique match is taken without being highlighted.** When the search
     leaves exactly **one real entry**, Tab and Enter accept it. This is a
     deliberate narrowing of 150: one candidate is not ambiguous. Three
     exclusions: **never on the name** (free text must stay free — typing
     `Grande veill` must not adopt "Grande veillée" and its Category behind
     your back); a **« créer … » row does not count** as a matching entry;
     and the **« aucune catégorie » row only appears on an empty search**,
     because it was matching `AC` by its own words and stealing the
     uniqueness the rule needs.
193. **Only the Category submenu carries colour chips.** A Responsible and a
     Team have no colour; drawing them an empty swatch invents a property
     they do not have.
194. **« Nouvelle activité ici » means the point you clicked** — on a box as
     well as on empty grid, which is 58 as written. It was placing the
     activity after the *selected* one, which is 49's rule for the
     **keyboard** (`N`), not the pointer's. Two different creation rules, and
     the menu had the wrong one. The column is now read **under** the
     pointer, through the box if there is one.
195. **Double-click opens the card.** It was the original ask and it was
     simply missing from the prototype.

### Carried forward — not fixed in the prototype, must not be lost

196. **Chaining's reach is undecided, and the current reach is too short.**
     `Ctrl+Enter` only finds a next activity **on the same Day and the same
     Track**, so it dead-ends at the bottom of a Track instead of carrying on
     — which is most of what makes it worth having. The question the
     implementation must answer: *what is "the next activity"?* (a) the same
     Track, stopping at its end; (b) the Day, Track by Track; (c) the whole
     board in reading order — Day, then Track, then time. **Recommend (c)**,
     and whatever is chosen, **the arrows' walk order should agree with it**,
     or the keyboard has two different ideas of "next".
197. **`Shift+Enter` does nothing**, and Julien reached for it. Today the
     backwards chain is `Ctrl+Shift+Enter`. Either bind `Shift+Enter` to the
     backwards chain as well, or decide that `Shift+Enter` is a newline in a
     name field one day and keep it free. **To settle in the spec.**
198. **`Tab` refuses too** (settled 2026-10-22). It reverted the field
     silently and moved on; it now refuses exactly as Enter does and stays
     put. Leaving a field by abandoning in silence what you had just typed
     into it is losing a keystroke without saying so — and `Escape` remains
     the deliberate way out, so a refusal is never a trap.

### Findings from building that round

199. **The outside-click listener must run in capture AND ignore the right
     button** — the second half was found when a right-click inside a
     multi-selection collapsed it before 57 could keep it, because
     `pointerdown` fires before `contextmenu`.
200. **A right-click repaints, which detaches the column that was clicked.**
     Harmless in the product, but any later code holding that node is holding
     a corpse: a detached node no longer propagates events. The same trap
     awaits the implementation wherever a node is kept across a repaint —
     which is also why a closing card needs 183's ghost list.

## Frontier: empty (2026-10-18)

29 questions over five rounds; every branch visited and confirmed by Julien.
Three earlier answers were explicitly amended when the Library was deferred
(the library-aware name field withdrawn, `defaultDurationMinutes` dropped,
the format change cancelled) rather than left as silent assumptions.
