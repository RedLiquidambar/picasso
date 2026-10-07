# 05: Header fields — Day, Track and planning

**What to build:** The mechanism that lets a leader record what the app never
anticipated, because "I don't know all the ways to make a picasso".

The planning holds three lists of fields: fields describing a Day, fields
describing a Track, and fields describing the planning itself. Each field has
a name the leader chooses, a type from a closed set the Board knows how to
draw, and its own values — so adding "Chef de jour" is adding one field, and
whether it belongs to a Day or to a Track is answered by which list it is in.
That is what settles the two configurations seen in the real files: one Day
leader for the whole day, or one per timeline, declared either way per
planning.

A field's values are keyed by the Day — and, for a Track field, by the Day and
the Track — in a map, so two values for the same Day cannot both exist with no
rule about which wins. A field carries a stable id, so renaming it is a rename
and not a delete followed by a create. A field holding a Responsible points at
the curated list rather than repeating a name, so the person named as Day
leader is the same person leading activities. Most values are empty on most
Days, and that is the normal case.

Deleting a field takes its values with it. Removing a Day or a Track takes
that Day's or Track's values out of every field, so the document stays valid
by construction.

**Blocked by:** 04.

**Status:** done

- [x] A field is added to the Day list, the Track list or the planning list,
      with a name and a type.
- [x] Types are a closed set — plain text, a Responsible, a Team — and a value
      of the wrong kind for its field's type is reported.
- [x] A Day field holds a value per Day; a Track field holds a value per Day
      and Track; a planning field holds one value.
- [x] Values are keyed, so the same Day cannot carry two values for one field.
- [x] Renaming a field keeps every value already entered under it.
- [x] Deleting a field removes its values.
- [x] Removing a Day or a Track removes its values from every field.
- [x] A field value naming a Responsible or a Team resolves; a dangling one is
      reported with the path to it.
- [x] A value keyed by a Day or Track that doesn't exist is reported.
- [x] Validation still preserves unknown fields at every level.
- [x] Verified in a real browser, not only in tests.
