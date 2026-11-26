# 01: The Annotation in the model, format 3 and on the board

**What to build:** the Annotation exists as an object of the document and shows on the board. An old file opens, its « Texte » activities become annotations, and an annotation can be selected by a click. Spec: `../spec.md` (stories 1–4, 22–24, 40–41, 58–60, 64, 66–67).

- A new `annotations` list beside `activities`: id, Day, optional Track (absent = whole Day), start, end, text, alignment (absent = left). No Category, Responsible or Team. Format version 3; `upgradePlanning` converts every Activity whose Category is the old « Texte » (transparent) into an Annotation (label becomes the text) and removes that Category; it also runs on history restore.
- Validation, `format.md`'s generated example and `PLATFORM.md` follow; the sample camp uses annotations instead of the « Texte » Category.
- `layoutBoard` emits annotation boxes (with a kind) after the activities, **excluded from the lane computation**: an Activity under an Annotation keeps its width.
- The painter draws them with no box and no background, text wrapped to the width, top-aligned, aligned per the annotation, on top of the activities; theme ink on screen. They follow the zoom and show in Lecture.
- A click anywhere in an annotation's rectangle selects it (it wins over the activity beneath); the selection frame is drawn slightly narrower where it covers an activity.
- Autosave and history carry annotations.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] A version-2 file with « Texte » activities opens, upgrades to version 3, and the Category is gone; other activities are unchanged; a version-3 file round-trips
- [ ] An Activity overlapped by an Annotation keeps the exact geometry it has without it (test on layout data)
- [ ] Annotations are drawn above activities, unboxed, aligned left/centre/right, at 100% and 300% (checked in a browser)
- [ ] A click selects an annotation; the frame is narrower over an activity
- [ ] Typecheck, tests and build pass
