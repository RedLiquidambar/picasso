# 07: « Mettre à jour… » — la vérification, les notices, et la mise à jour appliquée

**What to build:** the file learns to grow up. `kernel/src/update.ts` already
implements all of it — fetch a signed manifest, verify an ECDSA signature against
the key embedded in the shell, refuse anything not strictly newer or not signed for
Picasso, pin the new shell's hash, re-splice this document into it, write in place
with a rollback copy beside — and **none of it is wired to anything.** This ticket
wires it and gives it its three surfaces.

**The command** goes in the **Aide** group, not Fichier: every Fichier command acts
on the planning, this one acts on the program, and Aide is where someone goes to ask
what version they are running. Aide ends at four: **Aide**, *Mettre à jour…*,
*Raccourcis*, *À propos*.

**The check** happens at launch (the kernel's default, switchable in À propos) and on
demand. A check is a bare GET: no identifier, no telemetry. A launch check that
fails is **silent**; a check the leader asked for says it failed.

**The notice**, when something newer exists: « Picasso 1.1.0 est disponible », with
**Mettre à jour**, **Plus tard** and **Nouveautés** (which opens the changelog page
in a new tab, no opener, no referrer). « Plus tard » is remembered **per version** —
the notice must not greet a leader every morning of the camp. No release prose
travels in the manifest; the page carries it.

**The update applied.** In place whenever the file can be written without asking: a
rollback copy `<nom>.v<version>-backup.picasso.html` beside the file first — on the
shared drive, visible to everyone — then the file itself rewritten, then a reload
into the new app with the same planning, the same `docId`, the same history and the
same 21-day memory. With no handle, a picker that **keeps** the handle, so the next
update needs none. The button says which of the two it will do; the dialog names the
backup file, and says that **unsaved work will be written to the file** — the update
*is* a write, and asking for a separate save first would be ceremony.

**The second notice**, and the reason the launch check is worth its network call: a
build opening a planning whose format version exceeds its own says so, **without
fading, with a cross** — « ce picasso a été écrit par une version plus récente de
Picasso. Il s'ouvre et rien n'est perdu, mais cette version n'affiche peut-être pas
tout. » — with « Mettre à jour » as the action. The model already opens such a file
and preserves what it does not understand; what the old build cannot do is *draw* it,
and a leader printing from it would get an incomplete picasso with no hint why.

**Blocked by:** 06 (the version and the channel's address).

**Status:** ready-for-agent

- [ ] *Mettre à jour…* is in the Aide group, which shows exactly four commands
- [ ] A check runs at launch when the checkbox allows it, and never when it does not
- [ ] A failed launch check is silent; a failed on-demand check says so
- [ ] A manifest that is not strictly newer, not signed for Picasso, badly signed, or whose shell's hash does not match is refused, and the refusal says which
- [ ] When something newer exists, the notice offers Mettre à jour, Plus tard and Nouveautés
- [ ] « Nouveautés » opens the changelog page in a new tab with no opener and no referrer
- [ ] « Plus tard » silences that version and no other
- [ ] With a writable file, the update writes the rollback copy beside it, rewrites the file, and reloads into the new version
- [ ] With no handle, a picker is offered, its result is kept, and a later update needs no picker
- [ ] The button's label says which of the two will happen; the dialog names the backup file
- [ ] Unsaved work is written as part of the update, and the dialog says so before it happens
- [ ] After an update the planning, the `docId`, the history and the 21-day memory are intact
- [ ] Opening a planning whose format version is higher than this build's raises a notice that does not fade, with a cross and a « Mettre à jour » action; nothing in the planning is altered
- [ ] Tried in a browser against a locally served manifest (the dev override), in both the in-place and the picker paths
