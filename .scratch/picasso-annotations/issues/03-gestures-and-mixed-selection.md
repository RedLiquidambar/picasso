# 03: Gestures and mixed selection

**What to build:** an annotation moves, copies, resizes and flips like an Activity, and the lasso and the clipboard handle mixed selections. Spec stories 17–24, 34 (delete), 42–47.

- Pointer drag and `D`+arrow move; Ctrl-drag and `C`+arrow copy; top and bottom edges resize; a side edge flips between its Track and the whole Day; same snapped outline, landing and clamping as Activities; never across Days.
- The lasso (Shift-drag) picks Activities and Annotations with the existing threshold and hidden-Track rule; Ctrl-click and Shift-click build mixed selections.
- Move, copy, cut, paste and delete act on both kinds; the document-internal clipboard holds both.
- The annotation's context menu gets the entries that need these verbs — Cut, Copy, Paste, Extend to the whole Day / Contract in track, and Delete (ticket 02 shipped Edit…, Alignment, « Turn into an activity » and the two « new here » entries).
- Category, Responsible and Team entries act on the Activities of the selection only and are disabled when only annotations are selected; the « Texte » alias converts the Activities of a mixed selection.

**Blocked by:** 01.

**Status:** ready-for-agent

- [ ] Store/gesture tests for each gesture on annotations and on a mixed selection, including the single undo entry and the disabled entries
- [ ] Tried by hand in a browser at 100% and 300%
- [ ] Typecheck, tests and build pass
