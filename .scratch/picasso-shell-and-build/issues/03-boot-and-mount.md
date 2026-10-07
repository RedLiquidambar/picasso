# 03: Boot — read the planning, or start an empty one

**What to build:** The open half of the loop. The file captures its pristine
shell before touching the DOM, reads its embedded document, parses and
validates it with the model's `validatePlanning`, declares the app's
identity to the kernel, applies the theme, and mounts a deliberately
minimal panel: the planning's title, its day / track / activity counts, and
a save control (wired in ticket 04). The panel is a placeholder by
contract — the grid renderer is a separate spec, and this ticket must not
become it.

Capturing the pristine shell *first* is what later lets the editor mutate
the DOM freely without any of that reaching the saved file.

**Blocked by:** 01 (the single-file build).

**Status:** resolved

- [x] Opening a file whose document block holds a planning shows that
      planning's title and its day / track / activity counts
- [x] Opening a fresh shell (empty or absent block) yields a new empty
      planning and mounts normally — not an error
- [x] A planning that fails `validatePlanning` stops the boot with a
      readable report of what failed, naming the offending paths, instead of
      mounting over broken data
- [x] The window title names the planning
- [x] App identity is declared to the kernel once, before any kernel module
      is used; the manifest URL is a placeholder and the update check is
      NOT wired (the kernel's signing key is still Bento's — see
      docs/DECISIONS.md)
- [x] The file follows the system light/dark preference, through the
      kernel's theme module
- [~] Interface text goes through the kernel's `t()` from the first string
      (via a `src/i18n.ts` facade, as that module requires) and a French
      catalog exists — but the language FOLLOWS THE BROWSER, so an
      English-locale reader gets English. See the open question below
- [x] The panel reads through the model and holds no editing state
- [x] Verified in a real browser from `file://`, not only in tests

## Comments

Done 2026-09-10. Split in two on purpose, and the seam was confirmed with
Julien before writing a line (the spec had named the shell gate as its only
new seam):

- `src/boot.ts` — `planningFrom(text, untitled)`, pure and DOM-free, in the
  same project as the model so the compiler keeps it that way. This is the
  half where being wrong corrupts a planning rather than merely looking
  wrong, so it is tested directly: `tests/boot.test.ts`, 7 tests.
- `src/main.ts` — kernel wiring and the placeholder panel, verified in a
  browser.

Boot order is load-bearing: `configureApp` first (`appConfig()` throws if a
kernel module runs before it), then `capturePristine()` BEFORE anything is
mounted — which is what keeps every panel below out of a saved file, making
the `data-picasso-transient` attribute a belt rather than the mechanism.
The update check is deliberately not wired and the manifest URL is a
`.invalid` placeholder: the kernel's signing key is still Bento's.

Validation failure mounts a report instead of the planning, listing every
path, plus one sentence saying the file on disk is untouched — the reflex
on seeing an error is to save, which is exactly what would destroy the
evidence.

**The browser check caught a bug the tests could not.** A fresh shell
opened saying "Untitled planning" in English while everything around it
was French. A title is document DATA: it is shown as written and never run
through `t()`, since translating a leader's own title would rewrite their
words — so a new planning has to be BORN with a translated title. The
default is now resolved by the caller, where the locale is known, and
`planningFrom` takes it as an argument. That also keeps it pure: the
kernel's `t()` reads `navigator`, which the DOM-free project must not.

One criterion carried over from ticket 02 is now honestly met: "an empty
or absent block reads as an empty planning" — asserted here, at the boot
seam, where it actually happens.

Reviewed on both axes. Fixed from the review:

- **The i18n facade.** `kernel/src/i18n.ts` says in its own header that apps
  import their own facade and never it directly, because the facade is what
  guarantees catalogs are registered before the first `t()`. It was being
  imported directly. Now `src/i18n.ts` registers on import and re-exports
  `t`. Adding it also proved the DOM-free project's `exclude` design works:
  the new file failed the strict typecheck loudly until it was declared
  shell code.
- **`startTheme()` was decorative.** It sets `data-theme` on the root —
  "what the stylesheets key off", per `kernel/src/theme.ts` — and the
  stylesheet keyed only off `prefers-color-scheme`. So a stored explicit
  choice did nothing. The palette is now three-state (system default,
  plus `[data-theme]` winning in both directions). Verified with a dark
  system preference: `startTheme()` resolves auto → dark and the colours
  follow.
- `#app` missing now throws instead of booting to a blank page — the silent
  path was worst for exactly the damaged files the error report exists for.
- The window title uses `appConfig().appName` rather than a second hardcoded
  copy of the format, and the failure path sets a title too.
- `.picasso-error` was applied but styled nowhere, so a broken file looked
  identical to a good one. It now reads as an error.
- One assertion in `boot.test.ts` compared `planningFrom`'s problems to
  `validatePlanning`'s — f(x) == f(x), since the former returns the latter.
  Replaced with one that checks the message names the offending value.

**Two things left open, deliberately, rather than decided quietly:**

1. **What language should the interface be?** The ticket says "French"; the
   kernel resolves the locale from the browser and this implementation
   follows it. So a French reader gets French and an English reader gets
   English — self-consistent either way (a new planning is born titled in
   whatever language the reader sees), but not "French unconditionally".
   Forcing French is one line; it is Julien's call, not mine.
2. **The validation report is half English.** The paths are technical by
   nature (`activities[0].end`), but the messages come from `model.ts`,
   which composes them at runtime by interpolating values — so no catalog
   can translate them. Making them translatable means giving
   `ValidationProblem` a code plus parameters, which is a change to the
   model's public API from ticket 08 and belongs in its own ticket, not
   smuggled into this one. It is the screen a leader most needs to
   understand, so it is worth doing.
