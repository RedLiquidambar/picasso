# 04: Keyboard and grouped editing

**What to build:** arrows reach annotations, cards chain, and several annotations are edited together. Spec stories 32, 36–39, 48–53.

- Annotations join the column path of the arrows with Activities: start, then duration, then id; Activities before Annotations at an equal start; a whole-Day annotation sits in the Day column.
- In the annotation card `Ctrl+Enter` validates and opens the next item on the whole board in reading order, `Ctrl+Shift+Enter` the previous one; chaining can land on an Activity (its card opens) and the other way round. The activity card loses its `Shift+Enter` shortcut (`Ctrl+Enter` next, `Ctrl+Shift+Enter` previous remain).
- `Enter` on a selection of annotations only opens the annotation card over all of them: only touched properties are written, the text field stays editable (it writes the same text everywhere if touched), alignment buttons are lit only when all agree, one undo entry, no chain. `Enter` on a mixed selection opens the Activity card for its Activities.

**Blocked by:** 02, 03.

**Status:** ready-for-agent

- [ ] Tests: arrow order with ties, chaining across kinds, the removed shortcut, multi-card writes only touched properties
- [ ] Tried by hand in a browser
- [ ] Typecheck, tests and build pass
