# 06: Category numbering strategies

**What to build:** Numbering that matches how the camp actually counts, rather
than one hardcoded rule.

A Category carries a short display prefix and, optionally, a numbering
strategy: count per Day (so AC/SC/VC read "AC 6.2"), count per Day in letters,
count across the whole camp in letters, or count across the whole camp in
numbers (which is how a CDF is numbered). A Category with no strategy shows
its activities' names exactly as typed. There is no number stored on an
Activity anywhere: a number Picasso cannot compute is typed into the
activity's own name, which is also why changing an activity's Category can
never lose text.

A Category says which Day its count starts from, so pre-camp days don't shift
every number in the camp, and it says whether the count restarts per Track, so
two patrols can each have their own "AC 6.1". A common activity is counted
against the first **visible** Track of its Day, so its number agrees with the
column it is drawn over. An activity placed before its Category's starting Day
is user error and shows a visibly wrong number rather than a blank.

The prefix becomes editable text separate from the Category's id, because
today a numbered Category's id *is* its prefix — renaming it would mean
rewriting every activity that belongs to it.

**Blocked by:** 03.

**Status:** done

- [x] A Category carries a name, a colour, an editable prefix and an optional
      numbering strategy.
- [x] Renaming a prefix changes no activity's membership.
- [x] Each strategy computes the right text: per-Day numbers, per-Day letters,
      camp-wide letters, camp-wide numbers.
- [x] A Category with no strategy yields no number, and its activities show
      exactly the name typed.
- [x] Counting starts from the Category's declared starting Day, and falls
      back to the planning's first Day when none is declared.
- [x] Two Categories with different starting Days both count correctly.
- [x] A per-Track Category restarts its count on each Track; a per-Day one
      does not.
- [x] A common activity is counted against the first visible Track of its Day.
- [x] An activity before its Category's starting Day shows a negative number
      or a reversed letter, never a blank.
- [x] Numbers are recomputed from the document every time and stored nowhere,
      so reordering a Day cannot leave a stale number.
- [x] Changing an activity's Category loses no text.
- [x] Validation reports a dangling starting-Day reference and a strategy or
      scope outside its closed set.
- [x] Verified in a real browser, not only in tests.
