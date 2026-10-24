# 04: The three reference rows, and refusing what names nothing

**Status:** ready-for-agent

**Blocked by:** 01, 03

**What to build:** the card's other three fields — Responsible, Category,
Team — searched the way 03 searches names, plus the behaviour that tells a
leader when what they typed means nothing.

**The four-field cycle.** `Tab` and `Shift+Tab` move name → responsible →
category → team, and **`Tab` from the last field wraps to the first** — the
card never hands focus back to the browser, which is what keeps the
foundation's "the grid is ONE tab stop" true (notes 148, 53). This reverses
notes 50, which kept Team out of the cycle: once the card shows a row, a row
you can see and cannot reach is a trap (notes 145).

**Matching** (notes 160), case- and accent-insensitive: rank 0 a prefix of the
Category's `prefix` or the Responsible's `abbrev`; rank 1 a prefix of any
**word** of the name; rank 2 the **acronym** of the name's words; rank 3 a
**substring**. Sort by rank then alphabetically, which degenerates to plain
alphabetical on an empty query. For "Sport de Camp": `Sport` ✓ `SdC` ✓ `sdc` ✓
`port` ✓ `Sorti` ✗. No fuzzy matching — on a dozen leaders it is
unpredictability with no payoff. A **team of leaders matches on its own
abbrev and name only**, never on its members': the model reads `members` one
level deep and so does the search.

**A unique match takes itself** (notes 192). When the search leaves exactly
**one real entry**, `Tab` and `Enter` accept it without it having been
highlighted — one candidate is not ambiguous. Three exclusions: never on the
name field; a « créer … » row does not count as a matching entry; and **the
« aucune … » row appears only on an empty query**, because it was matching
`AC` through its own words and stealing the uniqueness this rule needs.

**Creating on the fly** (notes 161), for Responsible and Team **only**. A
typed name matching nothing offers « créer … », minting
`{ abbrev: <typed>, name: '' }` or `{ name: <typed> }` — both valid documents.
**Never for a Category**: a Category carries a colour, a prefix and a
numbering strategy that a one-line field cannot ask for, and twenty Categories
for five used is the thing to avoid. A session that is then abandoned must
remove what it minted — a revert that only puts fields back leaves the entity
behind, which is what the prototype found.

**Refusing** (notes 191, 198). A search with no result **says so** — the list
stays open showing *aucun résultat*, because a list that vanishes is
indistinguishable from a list that never opened, and that was the complaint:
*« quand j'entre un mauvais nom de catégorie, rien ne me le montre »*. And
`Enter` **and** `Tab` on a reference field whose query yields nothing
**refuse**: the field shakes and takes an alarm ring, nothing is written,
nothing is moved, the text and the list stay exactly as they are, and the next
keystroke clears it. **The name field never refuses** — free text matching
nothing is how a new activity gets named. `Escape` is unaffected and remains
the deliberate way out, so a refusal is never a trap.

Each reference row carries an inert `↗` to its own future editor (notes 156) —
three buttons, not one shared, each pointing at its own destination. The
header's colour and the computed prefix follow the Category row live.

- [ ] Tab and Shift+Tab cycle all four fields and wrap; focus never leaves
      the card
- [ ] The six matching cases above, through the list, plus `equipe` finding
      « Équipe Thème » and a team of leaders not matching its members
- [ ] A single remaining entry taken by `Tab` and by `Enter`; the same case on
      the **name** field leaving the typed text alone; a « créer … » row not
      counting as that entry
- [ ] « aucune … » present on an empty query, absent on a non-empty one
- [ ] Creating a Responsible and a Team on the fly; **never** a Category
- [ ] Abandoning the session removes a Responsible or Team minted during it
- [ ] An empty search shows *aucun résultat*; `Enter` and `Tab` refuse,
      write nothing, move nothing, and leave field, text and list as they were
- [ ] The next keystroke clears the refusal; the name field never refuses
- [ ] The header's colour and the computed number follow the Category row

**Browser pass: the most important of the slice, with 02.** This is where the
*feel* lives and where a test can only prove the rules. Fill a Track: open a
card, type three letters of a Category, `Tab`, three letters of a leader,
`Enter`, `Enter`. Then get it wrong on purpose and see the refusal.
`prototype/index.html#demo-refus` is the reference for the refused state.
