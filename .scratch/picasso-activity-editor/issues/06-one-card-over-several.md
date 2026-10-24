# 06: One card over several activities

**Status:** ready-for-agent

**Blocked by:** 04

**What to build:** `Enter` on five selected activities opens **one** card, and
what the leader changes there lands on all five. Renaming every meal of the
camp at once is the use case that asked for it.

A field whose values **differ** across the selection shows `—`, the same
resting mark the reference rows use. A field **writes only if it was
touched**, so setting the Category of five activities does not blank their
Responsibles, and an untouched `Enter` blanks nothing at all (notes 162). The
name is editable like the rest — that is the point. A name pick's Category
side-effect applies to **all** of them, which is what makes twenty meals go
meal-coloured in one stroke.

The whole card is **one undo entry** for the lot (notes 152).

- [ ] `Enter` on N>1 opens one card carrying all of them
- [ ] A field that differs shows `—`; one that agrees shows its value
- [ ] A touched field writes to every member; an untouched one writes nothing
- [ ] A mass rename carries its Category to every member
- [ ] One undo entry restores every member and the selection that was live
- [ ] Abandoning writes nothing to any of them

**Browser pass: light.** The rules are all testable through the store. What
to try by hand is the honesty of `—`: select a Category-less box and a
categorised one together and check you can tell, before touching anything,
which fields agree.
