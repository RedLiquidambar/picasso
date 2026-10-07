# 01: Accents survive in the suggested filename

**What to build:** A leader saving « Camp d'été 2026 » gets a file named after
their camp, accents intact — not `Camp_d_t_2026.picasso.html`.

The suggested name is built by replacing everything that isn't a word
character with an underscore, and "word character" there means ASCII: every
accented letter is deleted, not transliterated. For a tool whose titles will
all be French, that is the majority of names losing letters, and the loss
compounds — « été » becomes `t`, « d'été » becomes `d_t`. Confirmed by really
saving from Firefox, and recorded as an unfixed finding on 2026-09-10.

The fix is to treat any letter or digit in any script as a keeper rather than
only ASCII ones. Everything else the function already guarantees must keep
holding: the frozen `.picasso.html` suffix, the optional purpose suffix, the
fallback name when a title yields nothing usable, and trimmed separators at
both ends.

This is a **kernel** change, in the shared zone. Per `PARALLEL-WORK.md` §1 it
is its own small change, merged on its own, never bundled with app work — and
the app should need no edit at all for it to take effect.

Deliberately not in scope: filesystem length limits on very long titles, and
the third finding from the same 2026-09-10 entry — that a download is always
reported as succeeding. No browser tells a page whether a download landed, so
that one is not a bug to fix but a limit to keep describing honestly.

**Blocked by:** None (can start immediately).

**Status:** done

- [x] A title with French accents produces a filename that keeps them —
      « Camp d'été 2026 » yields a name containing `été`.
- [x] Letters from other scripts are kept rather than stripped.
- [x] Characters that are neither letters nor digits are still replaced, so a
      title containing a slash, a colon, a quote or an emoji cannot produce a
      name that breaks a path or a picker.
- [x] Leading and trailing separators are still trimmed.
- [x] A title made only of punctuation still falls back to the default name.
- [x] The name still ends in the frozen suffix, and a purpose suffix still
      lands between the base and it.
- [ ] Verified by actually saving from a browser that goes through the download
      path, and from one that writes in place — the name must be right in both.
      **NOT DONE BY THE AGENT — needs your hands** (see comment).
- [x] No file in the app changed, and the app's typecheck and tests pass
      untouched.

## Comments

**2026-09-26 — implemented (`68f9abf`, branch `kernel/save-findings`).**

The filter now keeps letters, digits and hyphens from any script. Two
additions beyond the ticket's letter, both in service of its intent that an
accented letter must survive *however it is encoded*:

- `\p{M}` alongside `\p{L}`, because a dependent vowel sign (Devanagari
  matra, Thai vowel) is a mark and not a letter — dropping it mangles the word.
- a NFC normalisation pass first, because a title pasted from macOS arrives
  decomposed ("e" + U+0301); without it the combining mark is what survives
  while the letter it belongs to is torn off.

Verified: seven cases on the bench (accents, other scripts, NFD and NFC forms,
path-dangerous characters and emoji, the fallback, the purpose suffix) — red
first against the old code, where « Été » reduced to `t`, then green. The regex
reaches the built file intact, `u` flag and property escapes included (build
target is es2022, so nothing is downlevelled). Three typechecks, 203 app tests
and the single-file build all pass with no app file changed.

**Left for you:** the last criterion. Actually saving from a browser goes
through a native file picker or a real download, neither of which an agent can
drive. The wiring around the name is untouched by this commit — only the filter
inside the function changed — so the risk is low, but it is your check to make.
Try « Camp d'été 2026 » in Chrome (writes in place) and in Firefox (downloads a
copy); both should propose `Camp_d_été_2026.picasso.html`.

**Not fixed, deliberately:** the third finding from the same 2026-09-10 entry.
No browser tells a page whether a download landed, so "always reports success"
stays a limit to describe honestly, not a bug to fix.

**2026-09-26 — review follow-up (`00eb444`).** `/code-review` caught a real
defect in the first commit, in the part that went beyond the ticket: `\p{M}`
also keeps *default-ignorable* code points, and a variation selector (U+FE0F) is
a mark. It survived the filter while the emoji it modifies was replaced, so
« Sortie ⛺️ » produced `Sortie_` followed by an invisible character — a name
nobody can see, retype or glob for, and a tent in a scout camp title is not
exotic. Reproduced (`53 6f 72 74 69 65 5f fe0f`), covered by a new test, fixed
by excluding default-ignorables explicitly.

Also corrected: a comment elsewhere in the same module illustrated title/filename
drift with `Camp_d_t.picasso.html` — the exact output this ticket removes. The
drift it describes is real and unrelated; only the example was stale.

Eight cases now, the new one red first. Three typechecks, 203 tests, build green.
