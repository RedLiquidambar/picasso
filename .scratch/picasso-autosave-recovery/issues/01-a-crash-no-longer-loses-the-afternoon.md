# 01: A crash no longer loses the afternoon

**What to build:** work on a planning is kept in this browser a couple of
seconds after each change, and reopening the file after a crash offers it
back. This is the tracer bullet: the kernel's autosave becomes a single
versions store (the separate recovery store and its API are removed, with the
new retention constants — 20 versions, about 35 days; the kernel is changed
directly, no compatibility layer, see the spec). A pure history controller,
with storage and clock injected, keeps a live head rewritten after a debounce
of about two seconds while the document is dirty, freezes it into an ordinary
version on Save or after ten minutes of editing, records a version on every
successful Save (not a cancelled one), stores each entry's own content hash
and the hash of the file content it started from (both with `modified`
ignored), and never records identical content twice in a row. Nothing is
written while the document is clean.

At boot, when the newest entry started from exactly the file just opened and
differs from it, a non-modal banner at the top of the board says when the
work was made and offers Restore or Discard. It also shows in read-only mode.
Editing is blocked until a choice is made. Restore loads the entry as one
undoable step on top of the current document, leaves the store dirty and
switches a read-only document to edit mode. Discard records the file's
current content as the newest version, so the banner does not return and the
rejected work stays reachable. The page-hidden and page-leaving events flush
the head at once. The bar's unsaved indicator adds "backed up in this
browser" only when the write really stored; with no usable storage it says
nothing extra.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The kernel has one versions store, no recovery store or API, and the
      new constants; the app builds and typechecks against it
- [ ] Controller tests, on a fake clock and fake storage, cover: edits then
      reopen offers the banner; save then reopen offers nothing; undo back to
      the saved state offers nothing; a clean document writes nothing;
      page-hidden flushes at once; a cancelled save records nothing; identical
      content is not recorded twice; the head freezes at ten minutes and on
      Save; Discard then reopen offers nothing and the rejected work is an
      entry; a failing storage leaves the backed-up claim off
- [ ] Restore is a single undoable step (store test): Ctrl+Z returns to what
      was on screen before, and a read-only document ends up in edit mode
- [ ] In a browser (`npm run dev`): edit, kill the tab, reopen — the banner
      appears, editing is blocked until Restore or Discard, Restore brings the
      work back unsaved, Ctrl+Z undoes it; Save then reopen shows no banner;
      the "backed up" text appears and disappears as specified
- [ ] `npm run typecheck`, `npm test` and `npm run build` pass
