# 04: The Responsables editor — the people, and the équipes de chefs

**What to build:** the slice's mandate, and the only way there will ever be to
make a team of leaders. Notes 216 accepted that typos print in the responsibles
bloc « until the dedicated Responsible editor gives a way to delete one ». This
is that, in one dialog with two sections.

**The people, above.** A row carries the **abbreviation**, the **name**, the
**role** that prints beside it, and how many activities the person appears on.
Renaming here is the rename *everywhere* — an activity holds the id, never the
text. **A name is required; the abbrev is optional** (notes 345): the grid shows
the abbrev and falls back to the name, so a missing abbrev is never a blank,
while an entry with only an abbrev is half-invisible on the printed staff list.
Entries **already** minted without a name — by the card, the menu or a header
cell, each treating three letters or fewer as initials — are **marked** on their
row (« nom manquant »), never blocked: the dialog has to be able to close over
the defect it exists to fix. Deleting says how many activities the person
appears on, and only that (notes 328); the model's cascade already removes them
from every activity, every team of leaders listing them and every header field
value naming them.

**Merging is why this ticket matters most.** « MG » and « Marion Gasser » are
two entries for one person *by design* — the minting rule produced both, and
notes 209 only ever refused an exact duplicate. The drag from ticket 01 merges
them: A survives, **A's empty fields are filled from B**, so the result is one
complete person with one count and one row.

**The équipes de chefs, below.** `members` is a real printed feature — « Équipe
Thème » appears once in the bloc with its members expanded one level, and once
per box as a single abbreviation — whose mutation has been built and tested since
September with no interface at all. Two sections in one dialog rather than a
fourth window (notes 336): they share the counts, the merge, the delete warning
and the member picker, and what a leader does most is look at a team and then at
the people in it. A team's row carries its name, its role, its count, and **its
members, each removable by a ✕** (notes 215). A person **joins a team by being
dragged onto it** — no dwell for this one, since across the lists there is no
competing « between » meaning, so the ring alone marks the target — and the
person **stays in the people list**: they are still someone who can lead an
activity alone. Dropping someone already in the team is a **no-op**, not a
refusal; a **team onto a team** is allowed, because the model says it is legal
and harmless, read one level deep (notes 344). There is **no crossing** between
the two sections in either direction.

**And the format gains one optional field.** `Responsible.isTeam?: boolean`,
additive, **no version bump** — and **the flag decides, not the members**, which
**reverses the 2026-09-26 rule** (« having any members is what makes this entry
a team of leaders »). That rule cannot express an empty team, and an emptied team
must stay a team. `upgradePlanning` folds it at the file boundary:
`isTeam = (members?.length ?? 0) > 0` when the flag is absent — **not** false,
which would demote every existing Équipe Thème into the people list.
`withMembers` keeps deleting an empty list so the JSON stays clean. Deliberate
consequence: deleting a person who was a team's **last member** leaves the team,
empty, in the teams section (notes 337).

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] « Responsables… » is live in the ruban's Activité group and shows two sections over one list
- [ ] a person's row carries abbrev, name, role and usage count, and renaming shows through on every box and header cell at once
- [ ] a new row requires a name to commit; the abbrev may be left empty
- [ ] an existing entry with no name is **marked** on its row and does not block the dialog from closing
- [ ] delete names the activity count and nothing else; the cascade reaches activities, teams of leaders and header values
- [ ] a merge by drag fills the survivor's empty fields from the loser and re-points every reference; merging an entry into itself is refused
- [ ] a team is created with a name, may be given a role, and shows its members each with a ✕
- [ ] dragging a person onto a team adds them as a member **with no dwell**, and they remain in the people list
- [ ] dropping an existing member on the team is a no-op; a team onto a team is allowed; **no crossing** between sections
- [ ] removing a team's last member leaves the team, empty — and so does deleting that member from the people list
- [ ] `isTeam` is optional and additive, and **no format version is bumped**
- [ ] `upgradePlanning` reads `isTeam` from `members.length > 0` when the flag is absent — a file with an Équipe Thème still opens as a team
- [ ] the model's member rules still hold: one level deep, never itself, never twice
- [ ] reorder, sort, one undo entry per visit, Cancel, one repaint at closure
- [ ] browser pass: the minting defect reproduced from the card then fixed here; a team built, emptied, and its last member deleted from the people list; both themes
- [ ] four typecheck projects, `npm test`, `npm run build` green
