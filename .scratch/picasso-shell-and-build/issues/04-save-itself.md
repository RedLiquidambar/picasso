# 04: The file saves itself

**What to build:** The closing half of the loop — the modernized TiddlyWiki
trick that is the heart of the single-file promise. Saving takes the
pristine shell captured at boot, replaces the document block's content with
the current planning as escaped JSON, and writes the result: the same file
rewritten in place through the File System Access API where it exists, a
download otherwise. All of it through the kernel's existing save module,
via a thin app-side façade — none of this machinery is reimplemented here.

**Blocked by:** 03 (boot) — there is nothing to save until a planning is
loaded and mounted.

**Status:** resolved

- [x] The save control writes the current planning back into the file
- [x] On a browser with the File System Access API, saving rewrites the
      SAME file on disk — no `picasso (3).html` pile. Verified by Julien in
      Vivaldi (Chromium) on 2026-09-12: pick once, then ⌘S rewrites that
      file silently
- [x] Without that API, saving downloads a copy named after the planning
      title, rather than failing — but the kernel's filename sanitiser is
      ASCII-only, so « Camp d'été 2026 » lands as `Camp_d_t_2026`. Reported,
      not patched (kernel is a shared zone): docs/DECISIONS.md
- [x] The keyboard save shortcut saves the planning instead of letting the
      browser save the page
- [x] The saved file reopens with exactly the planning that was saved,
      including labels containing `<`, quotes and accents
- [x] Only the planning JSON differs between two saves: no editing state,
      no runtime-injected DOM, no theme or language preference reaches the
      file
- [x] The planning's `modified` timestamp is refreshed on save; nothing
      else about the document is touched by the shell
- [x] The shell gate (ticket 02) still passes on the rebuilt file
- [x] Verified in a real browser, both paths: the download path end to end
      here (see below), the in-place rewrite by Julien in Vivaldi

## Comments

Done 2026-09-10. `src/save.ts` is a façade, not an implementation: the
kernel already clones the pristine shell, swaps the document block and
writes it. The app decides only the two things the kernel leaves open —
when the document is stamped `modified` (on save, via the model's pure
`touchModified`, tested at the model seam), and what a cancelled picker
means: the ORIGINAL document is returned, because claiming a modification
time for a write that never happened would carry the lie into the next save.

The button says what this browser can actually do — "Enregistrer" where the
File System Access API exists, "Télécharger une copie" where it doesn't.
That is the kernel's own reasoning in `canWriteInPlace`, and it matters:
promising a save and quietly producing a copy in Downloads is how someone
loses an afternoon believing it was written back. ⌘S/Ctrl+S is intercepted
only when a planning is mounted — on a file that failed to open there is
nothing safe to write, so the browser keeps the key and the reader can
still save the page to inspect it.

**Verified end to end through the kernel's real writer**, which is what
ticket 02's gate explicitly could NOT do (it splices with its own copy of
the escaping rule). A scratch build was instrumented to fire one save,
opened headless in Firefox with a download directory, and the file it
actually wrote was inspected:

- the planning round-trips byte-identical apart from `modified`, which
  advanced — title included, and that title carries `</script>`, `</style>`,
  a backslash, quotes, accents and an emoji
- the only meaningful markup difference is the `<title>`, which the kernel
  derives from the planning and escapes; the rest is DOM re-serialisation
  whitespace (`<html lang="fr">\n<head>` joins up)
- `<div id="app"></div>` comes back EMPTY: the mounted panel never reached
  the file, because `capturePristine()` runs before anything is mounted
- no `data-theme` on `<html>` either — the clone predates `startTheme()`,
  so a reader's theme preference cannot leak into a document
- reopening the saved file shows the same planning, with the hostile title
  rendered as text rather than markup

**The gate needed a real fix, found by this ticket.** Pulling the kernel
into the bundle made `tests/shell.test.ts` fail — and it was the test that
was wrong. esbuild CONSTANT-FOLDS the kernel's `'<scr' + 'ipt'` trick back
into a literal `"<script"`, so counting tokens across the whole file
conflates markup with inert strings inside raw text. The check is now
positional: cut each raw-text element at its first close token and the
leftover markup must be exactly the template's. Verified to still bite by
injecting raw close tokens into both the bundle and the stylesheet.

Reviewed on both axes; the spec reviewer reproduced the save independently
by dispatching the app's own Ctrl+S from a spliced-in script, without
touching `src/` at all — a better technique than the instrumented build used
here, and worth reusing.

Fixed from the review:

- **`SaveOutcome` was a hand-copied union plus a cast.** It is now derived
  (`Awaited<ReturnType<typeof saveFile>>`), so it cannot drift from the
  kernel. With the cast, a new kernel outcome would have compiled fine and
  reported a SUCCESSFUL save as « Impossible d'enregistrer » — the lie
  running in the dangerous direction for a product whose whole thesis is
  never promising a save it did not make.
- **⌘⇧S / Ctrl+Shift+S was hijacked**, along with Save As and Firefox's
  screenshot tool. Only the bare chord is ours now; held keys (`repeat`)
  are ignored too.
- **`current` and `saveNow` were two bindings for one fact.** "There is a
  planning" and "saving is possible" are the same thing; they are now one
  `mounted` object, so the invariant is checkable instead of trusted.
- **The in-flight guard read `button.disabled`**, which would have silently
  gated the keyboard path the day the button is disabled for any other
  reason. It has its own flag now.
- **"Copie téléchargée" claimed more than anyone can know** — see the
  DECISIONS entry.

Also verified after the fixes, with a French browser profile
(`intl.accept_languages`), which no earlier check had used: the whole panel
including the new save strings renders in French, and Ctrl+S writes the file.
