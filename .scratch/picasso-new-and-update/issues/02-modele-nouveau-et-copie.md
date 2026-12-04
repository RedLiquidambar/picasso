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

**Status:** ready-for-agent

- [ ] A new planning built from an open one carries the paper, the print settings and the header/footer field definitions without being asked
- [ ] It carries the display settings — grid hours, time resolution, axis width, row height, date format, background — and the blocs' places on screen and on paper
- [ ] Each of the five flags — Categories, Responsibles, Teams, field definitions, Tracks — brings its part when set and nothing when clear
- [ ] Activities, field values and notes are never carried over by the « nouveau » path
- [ ] The copy carries everything including Activities, and « vider les activités » removes only them
- [ ] Every result has a fresh `docId`, different from the source's and from any other result
- [ ] No result carries `collab`, whatever the source held
- [ ] Imported Categories, Responsibles, Teams and field definitions keep the ids they had in the source
- [ ] The title, the start date and the Day count are exactly what was asked, and an absent start date stays absent
- [ ] A source with zero Days, with one Track, with hidden Tracks, or carrying fields this build has never heard of is handled — and the unknown fields survive, per the format's additive rule
- [ ] The source planning is not mutated
- [ ] Black-box tests in the project's runner cover all of the above; `npm run typecheck`, `npm test` and `npm run build` pass
