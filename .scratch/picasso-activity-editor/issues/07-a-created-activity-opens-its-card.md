# 07: A created activity opens its card

**Status:** ready-for-agent

**Blocked by:** 02

**What to build:** the end of the unnamed grey box. `N` and a drag out of
empty grid both open the new activity's card at once, so that creating and
naming are one movement — which is the flow notes 49 described and the second
slice could only half-build: *« `N`, type, Enter, `N`, type, Enter »*.

**`Escape` on a card that a create opened removes the activity**, as **one**
undo entry covering the create and the naming together (notes 151). A mis-drag
plus `Escape` leaves the board as it was instead of littering it with a grey
box. The consequence is accepted and worth knowing: a deliberately unnamed
activity is made with `Enter` on an **empty name**, which the format allows.

The snapshot the session will revert to is therefore the one taken **before**
the create, not after it — that is the whole mechanism, and restoring it is
also what removes anything else the session minted.

**A paste does not open a card** (notes 167): a pasted activity arrives with
the name it was copied for. Nor does a copy, by Ctrl-drag or by `C`+arrow.

- [ ] `N` creates and opens the card, with the new activity selected and the
      cursor on its column
- [ ] A drag out of empty grid creates and opens the card on release
- [ ] `Escape` on either removes the activity, in one undo entry with the
      create; `Ctrl+Z` after a *validated* create undoes create and name
      together too
- [ ] `Enter` on an empty name keeps the activity, unnamed and legal
- [ ] `N` twice in a row chains down the Track: create, type, `Enter`, `N`, …
- [ ] A paste and a copy open nothing

**Browser pass: important.** The thing to feel is whether the card appearing
on every create is help or interruption when drawing six boxes in a row — and
whether `Escape` removing what you just drew is reassuring or startling. Both
are judgements no test makes.
