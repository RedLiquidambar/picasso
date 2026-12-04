# 02: `newPlanningFrom` — le modèle du « nouveau » et de la « copie »

**What to build:** the one pure seam of this slice. A leader starting next year's
camp keeps the troop, the paper and the look, and starts with an empty board; a
leader copying last year's camp keeps everything. Both are the same question —
*what carries over* — so both are one function on plain data, in the document
model, with no DOM and no shell.

It takes the planning currently open, a title, an optional start date, a number of
Days, and a set of flags for the parts a leader chose to bring; it returns a new
planning. The carry-over table is the contract:

| Always | By flag | Never |
|---|---|---|
| paper, print settings, header and footer field definitions | Categories (prefixes and numbering included) | Activities |
| display: grid hours, time resolution, axis width, row height, date format, background | Responsibles | field values (Day, Track, planning) |
| the blocs' places on screen and on paper | Teams | notes |
| | field definitions (Day, Track, planning) | history, and `collab` |
| | Tracks — names, widths, hidden state | |

Two rules that no browser pass would ever catch, and that the tests must pin: an
imported Category, Responsible, Team or field definition **keeps its id** (the same
entity in both documents, which a future merge and a shared activity library will
match on), and the result **never carries `collab`** — two plannings in one
collaboration room is a mess that would only surface months from now.

The copy's counterpart keeps everything, Activities included, and still mints a new
identity and drops `collab`; « vider les activités » is the one flag that takes
them away.

**Blocked by:** None (can start immediately).

**Status:** done

- [x] A new planning built from an open one carries the paper, the print settings and the header/footer field definitions without being asked
- [x] It carries the display settings — grid hours, time resolution, axis width, row height, date format, background — and the blocs' places on screen and on paper
- [x] Each of the five flags — Categories, Responsibles, Teams, field definitions, Tracks — brings its part when set and nothing when clear
- [x] Activities, field values and notes are never carried over by the « nouveau » path
- [x] The copy carries everything including Activities, and « vider les activités » removes only them
- [x] Every result has a fresh `docId`, different from the source's and from any other result
- [x] No result carries `collab`, whatever the source held
- [x] Imported Categories, Responsibles, Teams and field definitions keep the ids they had in the source
- [x] The title, the start date and the Day count are exactly what was asked, and an absent start date stays absent
- [x] A source with zero Days, with one Track, with hidden Tracks, or carrying fields this build has never heard of is handled — and the unknown fields survive, per the format's additive rule
- [x] The source planning is not mutated
- [x] Black-box tests in the project's runner cover all of the above; `npm run typecheck`, `npm test` and `npm run build` pass

## Comments

Built as `picasso/src/model/seed.ts`, two functions, exported through the model
barrel beside the mutations:

- `newPlanningFrom(source, { title, startDate?, dayCount, keep? })`
- `copyPlanningFrom(source, { title, startDate?, clearActivities? })`

`keep` is `{ categories?, responsibles?, teams?, fields?, tracks? }`, every flag
absent-means-off, so `newPlanningFrom(doc, { title, dayCount })` is already the
unchecked dialog. `startDate` is `string | null | undefined` in both, and
**absent and null both mean « no start date »**: the result's date is always what
was asked and never what the source held, so the copy dialog (pre-filled with the
old date, decision 404) must pass `doc.startDate` explicitly — which is also what
makes clearing it a decision rather than an accident. Both refuse a day count or a
start date a planning cannot have, with `createPlanning`'s own wording.

What the ticket left open, and what I decided:

- **The whole `view` block is carried verbatim**, not field by field. It holds the
  paper, the print settings (running header and footer slots, the annexe's
  millimetres, the paper panels), the date format, the sizes, the background, the
  counts and every bloc's place on screen and on paper — the always-column, in one
  object with no entity ids in it. Carrying it whole is also what makes a *newer*
  Picasso's view setting survive. `theme` and `grid` travel the same way.
- **An imported Category loses `numbering.anchorDayId`.** No Day travels, so the
  anchor would dangle and `validatePlanning` would (rightly) report it; the count
  goes back to starting at the first Day. Pinned by a test.
- **Hidden Tracks are matched BY POSITION.** « État masqué » is per Day, and the
  Days never travel, so Day *i* of the new planning hides what Day *i* of the old
  one hid, for as many Days as both have — next year's camp of the same length
  (the pre-filled day count, story 7) keeps its folded-away column, a shorter one
  keeps the prefix, a longer one hides nothing on the extra Days. Only with the
  Tracks flag on, so no id can dangle.
- **Unknown top-level keys survive both paths** (the additive rule, PLATFORM.md
  §3), and the result's `version` is `max(source.version, FORMAT_VERSION)` so that
  a document holding a newer format's fields is not labelled as this build's and
  upgraded twice. The risk is named in the module: a newer Picasso that keeps
  board content under a key of its own would see it carried into a « nouveau
  picasso ». Dropping what we cannot read is the worse mistake — it loses data
  silently.
- **`library` is not carried** by the new path (it stays empty): it is in no
  column of the table, its entries reference a Category, and nothing fills it yet.
  **The activity-library slice should decide whether it gets a checkbox of its
  own** — that is the one thing here a later slice may want to reopen.
- **« Vider les activités » empties Annotations too.** The flag is named for the
  Activities but it means « empty the board »: an annotation left over would
  comment a camp that is no longer there. One flag, both lists; cheap to reverse
  in ticket 04 if Julien reads the label the other way.
- Not purely a copy: `modified` is stamped from the clock and `docId` from
  `crypto.randomUUID()`, exactly as `createPlanning` does — `newPlanningFrom`
  builds on `createPlanning`, which is what satisfies its « a new planning is
  mostly made from an old one » comment.

For the later tickets:

- **Ticket 05's « C'est un nouveau planning » branch is `copyPlanningFrom`**:
  `copyPlanningFrom(doc, { title, startDate: doc.startDate })` keeps everything,
  mints the identity and drops `collab`, which is exactly that branch. No second
  function is needed.
- Nothing outside my scope was touched: no `main.ts`, no `commands.ts`, no dialog,
  no doc, no kernel. The shell wiring, the dirty question, the file picker and the
  « (copie) » title are tickets 03–05.

Verified in the worktree `.worktrees/seed`: `npm run typecheck` (four projects)
clean, `npm test` 1041/1041 (25 new), `npm run build` fine. Each rule was also
sabotaged in turn to watch the right test go red (collab kept, anchor kept, field
values kept, unknown keys dropped, nothing cloned, hidden state dropped, version
pinned to this build) — every one of them is held by a test.
