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

**Status:** ready-for-agent

- [ ] `docs/DECISIONS.md` carries the slice's entry with an « Écarts » section naming all five reversals
- [ ] The accepted risk of the guard's middle branch is written there as an accepted risk, with its mitigations
- [ ] `docs/PLATFORM.md` §6 describes the update channel as built, with the CORS reason and the permanent-URL rule
- [ ] `docs/PLATFORM.md` §3 names both legitimate ways a new `docId` is minted
- [ ] `docs/architecture.md` covers the release scripts, the channel, and the language picker
- [ ] `CONTEXT.md` defines identité du document, canal de publication and copie, with the synonyms to avoid
- [ ] `CLAUDE.md` has the slice's paragraph and an updated « next steps »
- [ ] Every ticket of this slice has its acceptance boxes ticked, or an explicit note saying what was left and why
