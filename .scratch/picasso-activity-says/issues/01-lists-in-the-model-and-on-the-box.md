# 01: The model holds lists, and a box says several names

**Status:** done (2026-10-26)

**Blocked by:** None (can start immediately)

**What to build:** an Activity that holds several Responsibles and several
Teams, and a board that shows them. By the end of this ticket a leader opens
the sample camp and sees « SM, BT » over « Écureuils, Lynx » on a tall box,
and the same two blocks side by side on a short one — with no way yet to
change them, which arrives in ticket 02.

The format change and the display go together because neither is verifiable
alone: the format has nothing to show for itself, and the display has nothing
to show.

**The format** (notes 201, 202, 207, 220). `responsibleIds?: string[]` and
`teamIds?: string[]` replace the two singular fields — ordered as typed,
absent rather than empty, never listing an id twice, with no privileged first
element. The old fields go from the types entirely, so the compiler finds
every call site; there is no compatibility layer inside the app. `doc.version`
moves. A pure `upgradePlanning` in the model folds a legacy single id into a
one-element list and the loader calls it: one place, at the file boundary,
which is where PLATFORM.md §3's additive rule actually applies. This is not
the autosave exception of 2026-10-18 — a file written by an older build still
opens.

Validation follows the precedent `Responsible.members` and
`Day.hiddenTrackIds` already set, and the two removals extend the cascade they
already perform rather than gaining a new one. The two setters widen to take a
list of ids, keeping the singular-name / plural-argument convention (notes
86); the two toggles the menu will need are built here too, so ticket 03 adds
no model code.

**The box** (notes 204, 212, 213, 219). The board's layout resolves each list
to an array of display strings — the abbreviation, falling back to the name
for a Responsible minted without one — and the painter does nothing but join
with `", "`. Two blocks under the title, Responsibles then Teams, each on one
line and each ellipsized. The arrangement comes from a container query on the
box's content element with a threshold in `em`, so it follows the font rather
than the pixels: stacked when the box is tall, two equal halves when it is
not. No count, no `+N`, no measurement, and the `·` that joined the two
disappears — two elements have nothing to join.

The `em` threshold is not a stylistic choice: the next slice's zoom scales a
box's height without scaling its font, and a pixel threshold would drift the
first time anyone zooms.

- [x] The two list fields in the document types, with the comment rules
      (absent not empty, ordered, deduplicated) written where the next reader
      will see them
- [x] `doc.version` bumped; the documented format example regenerated and the
      test that keeps it honest passing
- [x] `upgradePlanning` over: a legacy single id, a legacy `null`, both fields
      at once, a document already in the new shape (unchanged), and a document
      holding neither
- [x] The loader calls it, and a file saved by an older build opens with its
      Responsible and Team intact
- [x] Validation rejects a non-array, an unknown id, a duplicate id and an
      empty array, each at its own path, and accepts an absent field
- [x] `removeResponsible` and `removeTeam` filter every Activity's list, leave
      an Activity that named nobody else with the field absent, and still
      clear header field values and `members` as they do today
- [x] The two setters take a list of ids over a list of Activities; the two
      toggles add-if-absent and remove-if-present over a list of Activities,
      and are no-ops on an unknown Activity id
- [x] The clipboard carries both lists, dropping only ids the target document
      no longer knows
- [x] `BoardBox` carries two arrays of display strings; a Responsible with no
      abbreviation shows its name; a Team shows its name; a common activity and
      an Activity on a hidden Track behave as before
- [x] The show/edit add-only invariant test still passes — no field of the
      layout moved, widened or re-laned
- [x] The sample camp in `dev/` has an Activity with two Responsibles and two
      Teams, every name invented
- [x] **Browser pass:** tried by Julien (2026-10-26). The arrangement it asked
      for was **re-decided** afterwards — see DECISIONS.md « Écarts »: the
      blocks are always side by side, wrapping, the Teams 0.7em lower
- [x] Four typecheck projects, tests, and build all green
