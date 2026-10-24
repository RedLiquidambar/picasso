# 08: The clipboard, inside the document

**Status:** ready-for-agent

**Blocked by:** None (can start immediately)

**What to build:** cut, copy and paste for activities, within one planning.
A leader copies Tuesday's morning and pastes it onto Thursday, and it arrives
as a morning rather than as a stack.

**The payload is a document fragment from day one** (notes 61), so the
cross-file slice later is a transport change and not a rewrite. Placement is
notes 63's: after the selected activity, same Track, at its end; a right-click
paste uses the clicked slot (that wiring arrives with 09); with nothing
selected and no click, `Ctrl+V` does nothing.

**A block keeps its shape.** The earliest-and-leftmost member lands at the
paste point and the others keep their **relative offsets** across Tracks and
Days — which is the same rule the block move already uses. A block spanning
two Days keeps its Day offsets, **clamped at the last Day and never creating
one**. A common activity stays a common activity.

**A paste selects what it pasted** and opens no card, so `Ctrl+V` `Ctrl+V`
walks down a Track and `Enter` edits what just landed. **Cut removes
immediately** (notes 62) — undo is the safety, as it is for delete, and a
"pending cut" that evaporates if you never paste is a state nobody tracks.

Cross-document paste stays out (notes 168), and with it the rule for
resolving a Category the target file does not have: the Library will ask the
same question and the two should be answered together.

- [ ] `Ctrl+C`, `Ctrl+X`, `Ctrl+V` in edit mode only
- [ ] Copy then paste places after the selection, on its Track, at its end
- [ ] A block pastes with its relative offsets intact across Tracks and Days
- [ ] A paste that would pass the last Day is clamped there and creates none
- [ ] A common activity pastes as a common activity
- [ ] Pasted activities get fresh ids, carry their fields, and are selected
- [ ] No card opens on a paste
- [ ] Cut removes at once; one undo restores the activities and the selection
- [ ] Paste with nothing selected and nothing clicked does nothing
- [ ] Pasting twice in a row walks down the Track

**Browser pass: light, but do it.** The rules are testable through the store;
what is not is whether a pasted block lands where the eye expected. Copy a
morning of three overlapping activities and paste it two Days along.
