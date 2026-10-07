# 05: The filename belongs to the user, not to the title

**What to build:** A picasso keeps the name its author gave it. Saving must
never rename a file after the planning's title — a camp titled « Camp d'été
2026 » living in `Picasso 2026.picasso.html` stays `Picasso 2026.picasso.html`,
because the file's name is the author's business and the title is the
document's.

This is a **kernel change**, in a shared zone (CLAUDE.md, docs/PARALLEL-WORK.md):
`kernel/src/save.ts` is imported by anything else built on this base, and Bento
behaves the same way today. Treat it as fixing an inconsistency the kernel
already documents against itself, not as adding a Picasso preference.

**Why it is an inconsistency rather than a preference:** the picker path
ALREADY does the right thing. `pickHandle` prefers `openedFileName()` over
`suggestedFileName(doc)`, and its comment states this ticket's case exactly —
*"a planning titled 'Camp d'été' living in WE-juin.picasso.html would be
offered to save as Camp_d_t.picasso.html, so an ordinary ⌘S would silently
propose a SECOND file beside the real one."* The download path (`saveFile`'s
last line) never got that fix and still derives the name from the title every
time. Firefox and Safari users only have that path.

**Blocked by:** nothing. 04 (the file saves itself) is done; this corrects how
the name is chosen.

**Status:** ready-for-agent

- [ ] Saving a document that already has a known filename reuses that name,
      on EVERY path — in-place rewrite, picker, and download alike
- [ ] The title is used only when there is no filename to be had: a planning
      that has never been saved and was not opened from a `.picasso.html`
      file. That is the one case where something must be invented
- [ ] Renaming the planning's title never changes the file's name, and never
      proposes a second file beside it
- [ ] The invented name keeps letters as written: « Camp d'été 2026 » must not
      become `Camp_d_t_2026`. The sanitiser is ASCII-only today
      (`/[^\w\d-]+/g`), which mangles most French titles — Unicode-aware
      classes fix it (see docs/DECISIONS.md, 2026-09-10)
- [ ] `.picasso.html` is still always the extension, whatever the name
- [ ] Deliberate exports keep naming themselves: a suffixed copy (share,
      backup) is a NEW file by intent and must not inherit the open one's
      name — `pickHandle` already distinguishes these by `suffix`
- [ ] Nothing that Bento-era files depend on changes shape: this touches which
      NAME is proposed, never the document block, the extension, or the
      picker ids
- [ ] Verified in a browser both ways: Vivaldi/Chrome (in-place, and the
      picker on a first save) and Firefox (download), each with an accented
      title in a differently-named file

## Notes

Julien, 2026-09-12: *"I would like the file name to be manually set by the
user only. Most of the time, it just stays 'Picasso 20XX'."*

One thing this ticket does NOT decide, because no code can: on Firefox the
browser saves to Downloads without asking unless the reader has enabled
*"Always ask you where to save files"*. Where a name must be invented, that
setting is the only place the author gets to choose it.
