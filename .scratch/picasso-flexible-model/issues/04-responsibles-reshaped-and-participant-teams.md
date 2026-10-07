# 04: Responsibles reshaped, and participant Teams

**What to build:** Two lists of names, each earning its own shape.

A Responsible gets an abbreviation of the leader's choosing rather than an
initial — half the entries in the real files are not initials ("EThème",
"CdJ") — plus an optional camp role, which is information the printed
picasso carries. An entry may list **members**, and that is what makes it a
team of leaders: "Équipe Thème" is assigned to an activity exactly like a
person, and renaming it once shows through everywhere.

Participant Teams are a separate, deliberately tiny collection: a name and
nothing else. They are who *does* an activity rather than who leads it — the
Lynx take Sunday's dishes, the Grizzlies Monday's — so an Activity can be
handed to one. Removing a Team unassigns it from every Activity rather than
refusing, the same cascade already chosen for Responsibles.

**Blocked by:** 03.

**Status:** done

- [x] A Responsible carries an abbreviation, a name, and optionally a role.
- [x] A Responsible may carry members naming other Responsibles, which is what
      makes it a team of leaders; such an entry is assignable to an Activity
      like any other.
- [x] Renaming a Responsible — abbreviation, name or role — shows through
      every Activity and every reference, because only the id is ever stored.
- [x] Removing a Responsible still unassigns it everywhere, including from the
      members of any team of leaders that listed it.
- [x] A Team is a name; Teams are added, renamed and removed.
- [x] An Activity is assigned a Team and cleared of it.
- [x] Removing a Team unassigns it from every Activity.
- [x] Validation reports a dangling team reference, a dangling member, and a
      Responsible listing itself as a member.
- [x] Verified in a real browser, not only in tests.
