# 11: Le dossier — ce que la tranche laisse derrière elle

**What to build:** the record, written last, when the hand-trials have already said
which decisions did not survive contact. Four documents are the project's memory and
each of them is now out of date in a way that would cost a future session real time.

**`docs/DECISIONS.md`** gains this slice's entry, headed — as the last three slices
are — by an **« Écarts »** section naming what was reversed and what was accepted:
« Enregistrer sous… » removed rather than wired; the guard's middle option replaced
by an identity question (reversing ruban notes 280–286); « Mettre à jour » in **Aide**
and not Fichier (reversing ruban note 323); the launch check kept against the
« rien ne part sur le réseau sans action explicite » reading; asynchronous
synchronisation dropped from the roadmap while its code stays; and **the accepted
risk**, in its own paragraph: « C'est un nouveau planning » plus a save replaces the
file that was opened, with the wording on the button as the whole mitigation.

**`docs/PLATFORM.md`** — §6 is the update section, and it is now describable as built
rather than promised: the channel is Pages (with the CORS reason), the manifest URL
is permanent, the payload's shape, in-place update with a rollback copy beside the
file. §3's `docId` rule gains the two legitimate ways it is now minted — duplicating
as a new planning, and declaring an opened file to be a new planning.

**`docs/architecture.md`** — the release channel and the scripts take their place
beside the rest of the runtime's modules, and the i18n paragraph says a picker now
exists.

**`CONTEXT.md`** — the glossary gains the words this slice made load-bearing:
**identité du document** (`docId` — what the history, the guard and the
collaboration room are keyed on), **canal de publication**, **copie** (a file
duplicated outside the app, which shares an identity until the guard re-mints it).

**`CLAUDE.md`** — the eleventh slice's paragraph, in the voice of the others, and the
« next steps » list updated: synchronisation next (live, on one file), then the
activity library, past-midnight limits, cross-document paste.

**Blocked by:** 10 (and in practice every ticket of the slice — the Écarts can only
be written once the hand-trials have happened).

**Status:** done

- [x] `docs/DECISIONS.md` carries the slice's entry with an « Écarts » section naming all five reversals
- [x] The accepted risk of the guard's middle branch is written there as an accepted risk, with its mitigations
- [x] `docs/PLATFORM.md` §6 describes the update channel as built, with the CORS reason and the permanent-URL rule
- [x] `docs/PLATFORM.md` §3 names both legitimate ways a new `docId` is minted
- [x] `docs/architecture.md` covers the release scripts, the channel, and the language picker
- [x] `CONTEXT.md` defines identité du document, canal de publication and copie, with the synonyms to avoid
- [x] `CLAUDE.md` has the slice's paragraph and an updated « next steps »
- [x] Every ticket of this slice has its acceptance boxes ticked, or an explicit note saying what was left and why

## Comments

Written last, as the ticket says, and it changed what got written: four of the
things recorded here are amendments from Julien's hand-trials, not decisions the
spec made.

**`docs/DECISIONS.md`** — the 2026-12-13 entry. « Écarts » first, with the five
reversals the ticket named, plus two it could not: the **curve change** (422) and
the **four amendments** from the browser passes (the guard redesigned on
Julien's own wording, the Chromium recommendation moved to the entry into
Édition, the Édition slider that now says why it will not move, the armed copy
that refuses an update instead of being warned about it). Then the accepted risk
in a section of its own, with the four mitigations and the one thing that does
not exist: no automatic backup of the file before that first replacing save.

**`docs/PLATFORM.md`** — §3 now names the **two** acts that mint a `docId` and
says in as many words that **no save mints one**, which is the sentence
« Enregistrer sous… » died for; it also records that no minted identity inherits
`collab`, and that the postponed version, the theme and the zoom are this
machine's and not the document's. §6 was rewritten from four bullets of promise
into what a file already on a disk takes for granted: the envelope's shape, the
exact-bytes rule, the hash pin, Pages-not-Releases with the CORS reason, the
permanent address, the in-place write with its rollback copy beside the file,
the unsaved work going in with it, the armed copy's refusal, and the key that is
never rotated. §8 (i18n) says a catalogue and a picker exist.

**`docs/architecture.md`** — five modules joined §4's list (`new-planning.ts`,
`model/seed.ts`, `update.ts`, and what `gate.ts` and `messages.ts` now do), and
§8 became « Mise à jour signée, **et le canal** »: what the kernel does, what the
app's pure half decides and why each of its answers is testable, then the
factory's four entries and the two facts that are expensive to rediscover.

**`CONTEXT.md`** — three entries: **identité du document** (one `docId` = one
planning = one file, the two acts that mint, the keys never inherited),
**copie** (the slice's whole subject: a copy made by the app is a new planning, a
copy made in a file manager is the same planning twice), **canal de
publication**. Each with its « avoid » list — notably *backup* and *version*,
which already mean two other precise things here.

**`CLAUDE.md`** — the twelfth slice's paragraph in the voice of the others; the
opening paragraph says a file always opens read-only, asks the identity question
and updates itself; « next steps » now opens with **live collaboration** (the
same file, live) and points at `collab-design.md`'s « Avant de brancher »; the
`kernel/src/update.ts` row and the « kernel leftovers » section were corrected —
the Bento-key warning that stood since the fork is struck through and replaced
by what is true now.

### Not in the ticket, but part of the record

Two items of **ticket 10** had never been done, because that ticket was Julien's
walk and he did the walk: the **key pin** (`picasso/tests/release-key.test.ts`,
4 tests, fixture = the published manifest) and the **two roadmap corrections**
(file-to-file merging off the roadmap, the offline machinery dormant and
unremoved — `docs/collab-design.md`'s goals and non-goals, and `CLAUDE.md`).
Both are done; ticket 10's own Comments carry the detail.

### What the whole slice leaves open, in one place

- Three hazards named in their tickets and not fixed: a card or cell mid-typing
  is committed before the unsaved question (cancel leaves the undo entry); the
  old view's `visibilitychange` / `pagehide` listeners are not unregistered when
  the window switches planning; the launch check re-runs on each planning switch.
- The live-head window between re-identifying a file and its first save
  (ticket 05).
- `tuto-julien.md` is deleted (2026-12-13), its three acts being done; what
  outlives it is in `docs/RELEASING.md`.
- A process slip worth remembering: ticket 07's kernel change (`notesUrl`) rode
  in on an application branch, which `docs/PARALLEL-WORK.md` §1 forbids. The
  curve change did not repeat it (`kernel/release-curve`).
