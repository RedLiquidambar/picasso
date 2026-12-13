# Nouveau picasso, identité du document, et « Mettre à jour »

**Status:** ready-for-agent

*The eleventh slice. The log behind every decision below is `notes.md`
(decisions 384–421); where this spec and that log disagree, the log is the
record of why and this spec is what to build.*

## Problem Statement

A leader has last year's picasso on their disk and wants this year's. Today the
only thing the app offers is Save, so they do what people do: they duplicate the
file in their file manager, open it, and edit it — and the two files now claim the
same identity, because `docId` is copied with everything else. The autosave
history, the 21-day edit guard and (one slice from now) the collaboration room are
all keyed on that identity, so two files quietly share one timeline.

Meanwhile the Fichier group's inventory promises things that do not exist. « New
picasso » and « Save as… » sit in the command table and are not wired to anything.
There is no way to start a planning from scratch inside the app, and no way to
build this year's camp on last year's structure without leaving the app.

And the file cannot improve. `kernel/src/update.ts` implements signed self-update
in full — fetch a manifest, verify an ECDSA signature, pin the shell's hash,
re-splice the document into the newer shell — and it is wired to nothing: the
manifest URL is a deliberately dead `picasso.invalid`, the embedded public key is
still **Bento's**, the running version is literally `0.0.0`, and no release
pipeline exists. A leader who gets a picasso today has whatever build they were
given, forever, and when one leader on a shared drive updates and another does
not, the one running the older build prints a picasso with things silently missing
from the paper.

## Solution

Three doors in the ruban, and a file that can grow up.

**Fichier** keeps four commands: *Nouveau picasso…*, **Enregistrer**, *Éditer une
copie…*, *Historique…*. « Nouveau picasso » asks for a title, a start date and a
number of Days, offers to bring over the parts of the current planning worth
reusing — Categories, Responsibles, Teams, field definitions, Tracks, each a
checkbox, unchecked — always carries the paper, print and display settings, then
picks a file and *this window becomes the new planning*. « Éditer une copie »
duplicates everything, Activities included, mints a new identity and switches to
it: last year's camp becomes this year's in two clicks.

The guard in front of Édition stops asking « this file or a copy? » and asks the
question that actually matters: **is this the same planning, or a new one?** Three
answers — continue it, declare it a new planning *in this file* (what someone who
already duplicated the file on their disk wants), or work in a new file and leave
this one untouched.

**Aide** gains *Mettre à jour…*, because an update acts on the program and not on
the planning. A file checks for a newer version at launch, says so once per version
in the message area, and updates **in place** when it can — a rollback copy beside
the file, the file rewritten, the page reloaded into the new app with the same
planning, the same history and the same identity. A build that opens a file written
by a newer Picasso says so and does not fade away, because that leader is one
Ctrl+P from printing an incomplete picasso.

Behind it: a real release channel. GitHub Pages serves the signed manifest, the
signed shell, a changelog generated from `CHANGELOG.md`, and the help pages the
Aide button has been waiting for since the ruban slice. One script builds, hashes,
signs and assembles; a human reads the diff and pushes. And the language picker
that the i18n engine has always been able to drive finally appears, so the same
file speaks French to a French leader and English to anyone else.

## User Stories

### Starting a new planning

1. As a leader, I want « Nouveau picasso… » in the Fichier group to actually work, so that I can start a camp without finding a blank file somewhere.
2. As a leader with unsaved work, I want to be asked **Enregistrer / Continuer sans enregistrer / Annuler** before a new planning replaces what is on screen, so that an afternoon is never lost to a mis-click.
3. As a leader with nothing unsaved, I want that question skipped, so that the common case is not three clicks.
4. As a leader, I want the new-planning dialog to ask the **title**, the **start date** and the **number of Days**, so that the planning exists in its right shape from the first second.
5. As a leader, I want the title pre-filled and selected, so that typing replaces it.
6. As a leader, I want the start date to start **empty**, so that a camp whose dates are not settled is not given invented ones.
7. As a leader, I want the number of Days pre-filled with the current planning's count, so that next year's camp of the same length needs no arithmetic.
8. As a leader, I want checkboxes to bring over the **Categories**, the **Responsibles**, the **Teams**, the **field definitions** and the **Tracks** of the planning I have open, so that I do not retype a troop every year.
9. As a leader, I want those checkboxes **unchecked by default**, so that « nouveau » means new.
10. As a leader, I want the **paper, print, header/footer fields and display settings** carried over always and without asking, so that my picasso looks like my picasso.
11. As a leader, I do **not** want the Activities, the field values or the notes of the old planning, so that a new camp starts empty.
12. As a leader, I want to choose where the new file goes, so that it lands in this camp's folder and not in Downloads.
13. As a leader, I want this window to become the new planning once the file is written, so that I can start working immediately.
14. As a leader, I want the new planning to open **in Édition** with no identity question asked, so that a document this window minted thirty seconds ago is not treated as a stranger.
15. As a leader, I want the new planning to be **clean**, not dirty, because it was just written to disk.
16. As a leader on Firefox or Safari, I want to be told « nous recommandons un navigateur Chromium pour une meilleure gestion des fichiers [en savoir plus] » rather than being refused, so that I can still work.
17. As a leader, I want the aperçu to close when a planning is created, so that the sheets of the old planning are not standing over the new one.

### Building this year on last year

18. As a leader, I want « Éditer une copie… » to duplicate the whole planning — Activities included — into a new file and switch this window to it, so that last year's camp becomes this year's draft.
19. As a leader, I want the copy's dialog to offer the **title** pre-filled as « Camp 2026 (copie) », so that the two plannings are never confused in a file picker.
20. As a leader, I want the copy's **start date** pre-filled with the old one, so that clearing it is a decision and not an accident.
21. As a leader, I want a « vider les activités » checkbox, unchecked, so that the one case where « keep everything » is wrong takes one click.
22. As a leader, I want the copy to be a **different planning** — its own identity, its own history — so that the original keeps its own record.
23. As a leader, I want the copy to carry **no collaboration keys**, so that two different plannings never end up in one room.
24. As a leader, I want the original file left exactly as it was on disk, so that last year's camp is still last year's camp.
25. As a leader, I want « Enregistrer sous… » gone from the ruban, so that there is no command that makes two files claim one identity.

### The question in front of Édition

26. As a leader opening a picasso I have never edited on this computer, I want to be asked whether this is **the same planning or a new one**, so that the app knows which it is before I type.
27. As a leader, I want the same question when I have not touched this document here for three weeks, so that opening last year's camp to copy from it is never one double-click from overwriting it.
28. As a leader who edited this document here last week, I want **no question at all**, so that the guard does not become furniture.
29. As a leader, I want **« Continuer ce planning »** to keep the identity and the history, so that normal work is normal.
30. As a leader who already duplicated the file in my file manager, I want **« C'est un nouveau planning »** to re-identify *this* file in place, so that I am not made to copy a copy.
31. As a leader taking that branch, I want the button itself to tell me that **saving will replace this file**, so that the consequence is where the decision is.
32. As a leader taking that branch, I want a **title field** in the dialog, pre-filled with « (copie) », so that the planning is named at the moment I decide what it is.
33. As a leader, I want **« En faire une copie »** as the third way out, so that a file I am not sure about can be left untouched.
34. As a leader, I want **Annuler** to leave everything exactly as it was, including the mode.
35. As a leader who re-identified a file, I want the original identity's history left alone, so that the original file — wherever it is — keeps its own timeline.
36. As a leader, I want the re-identified planning to carry **no collaboration keys**, for the same reason as a copy.

### Keeping the app up to date

37. As a leader, I want « Mettre à jour… » in the **Aide** group, so that what acts on the program is not mixed with what acts on the planning.
38. As a leader, I want the file to check for a newer version **when I open it**, so that I am not running last spring's build without knowing.
39. As a leader, I want the notice to say « Picasso 1.1.0 est disponible » with **Mettre à jour**, **Plus tard** and **Nouveautés**, so that I can decide in one glance.
40. As a leader who clicked « Plus tard », I want that remembered **for that version**, so that the notice does not greet me every morning of the camp.
41. As a leader, I want « Nouveautés » to open the changelog page in a new tab, so that I can read what changed in prose rather than in a notification.
42. As a leader, I want to be able to **turn the launch check off** in À propos, so that a file that must never touch the network can be told so.
43. As a leader, I want the update to **rewrite my file in place** when it can, so that there is exactly one picasso of this camp on the shared drive.
44. As a leader, I want a **rollback copy written beside my file** before that happens, named with the version it came from, so that a bad release is one rename from undone.
45. As a leader, I want the button to say which of the two it will do — « mettre à jour ce fichier » or « télécharger la nouvelle version » — so that I am not surprised.
46. As a leader with unsaved work, I want the update dialog to tell me that my unsaved changes **will be written to the file**, so that nothing happens behind my back.
47. As a leader, I want my **planning, my history and my 21-day memory to survive** the update, so that an update is not a new document.
48. As a leader, I want the page to reload into the new app with my planning open, so that I do not have to find the file again.
49. As a leader, I want an update to be **refused** unless it is strictly newer, correctly signed for Picasso, and matches the hash the manifest pins, so that a tampered host cannot hand me a different program.
50. As a leader who clicked « Mettre à jour… » with no network, I want to be told that the check failed, while a failed check **at launch** stays silent.
51. As a leader running an older build, I want a **notice that does not fade**, with a cross, when I open a picasso written by a newer Picasso — « il s'ouvre et rien n'est perdu, mais cette version n'affiche peut-être pas tout » — with « Mettre à jour » right there, so that I never print an incomplete picasso without knowing.
52. As a leader, I want nothing in my planning to be lost or rewritten by that older build, which is what the format's additive rule already promises.

### The language of the interface

53. As a leader, I want the app in **French**, picked automatically from my browser, so that I never configure anything.
54. As anyone else, I want to be able to switch the same file to **English** from À propos, so that a picasso I was sent is readable.
55. As a leader, I want my language choice remembered **on this computer and never written into the planning**, so that the file I send keeps nobody's preferences.
56. As a future translator, I want German and Italian to be a matter of adding a catalogue, so that a translation does not need a developer.

### Help, at last

57. As a leader, I want the **Aide** button to open a real page instead of being dead, so that the ruban stops promising what it cannot give.
58. As a leader, I want the help page's **shortcut table generated from the app's own command table**, so that it cannot drift from the app I am using.
59. As a leader on Firefox, I want the `[en savoir plus]` of the browser recommendation to land on a page that explains *why*, so that the advice is not an assertion.
60. As a leader, I want one changelog, published from the one in the repository, so that what I read is what was written.

### Releasing (the maintainer's stories)

61. As the maintainer, I want a key generated on my machine, kept out of the repository and out of any CI, so that nobody else can sign a Picasso release.
62. As the maintainer, I want **Picasso's** public key embedded in the shell and pinned by a test, so that Bento's key cannot come back through a rebase.
63. As the maintainer, I want one command that builds, hashes, signs and assembles the site into the publication branch **and stops**, so that I read the diff before the world does.
64. As the maintainer, I want a test that proves a built shell survives a document round-trip, so that a release cannot ship a file that corrupts the planning it carries.
65. As the maintainer, I want the running version to come from `package.json` in exactly one place, so that a file never claims two versions.
66. As the maintainer, I want `RELEASING.md` to describe how to release rather than what to build, including **why the channel is Pages and not Releases** and the rule that the manifest URL must answer forever.
67. As the maintainer, I want the slice to end with a **real update from the published channel** — an old build on disk, the notice, the click, the new build with the planning intact — so that the first release a leader ever receives is not the first time the path is walked.

## Implementation Decisions

### The one new pure module

- **`model/seed.ts`** (new, pure, no DOM): `newPlanningFrom(doc, { title, startDate, dayCount, keep })` and the copy's counterpart. The whole « what carries over » table is **one function on plain data**: always the paper, print, header/footer field definitions, display settings (grid hours, resolution, axis width, row height, date format, background) and the blocs' places on screen and on paper; by flag the Categories, Responsibles, Teams, field definitions and Tracks; never the Activities, the field values, the notes, the history or `collab`.
- **Imported entities keep their ids.** The same Category is literally the same entity across two documents — what a future merge and a shared activity library will match on.
- **Every identity-minting path drops `collab`.** `newPlanningFrom`, the copy, and the guard's « nouveau planning » branch all return a document with no room and no keys. Only a plain Enregistrer keeps it.
- `createPlanning` stays as the blank start; `newPlanningFrom` is the one that reads an existing planning. Its comment (« a new planning is mostly made from an old one — a later slice ») is now satisfied.

### Identity and the guard

- The guard's trigger is unchanged: never edited on this machine, or 21 days since. Its **content** changes to the identity question with three branches and Annuler, and the « nouveau planning » branch carries a title field pre-filled through the existing `copyTitle`.
- « C'est un nouveau planning » mints a new `docId` **in place**: no file is picked, the document on screen takes the new identity, and the next ordinary save rewrites the file that was opened. The destructive consequence is written in that button's own description, with « remplacerez » emphasised.
- « En faire une copie » is the existing armed path: the next save forces the picker and mints the identity, as it does today.
- The old identity's history is **not** discarded on re-identification; the new identity opens an empty one. (The discard belongs only to the armed-copy path, where the edits were made under the original's id.)
- « Save as… » leaves the command table, the `CommandAction` union and the shortcut sheet.

### New planning and copy, in the shell

- Both flows share one dialog with different defaults and different checkboxes, and both run: dirty question → dialog → file picker → this window switches to the result, clean, in Édition, with the edit remembered for the gate so no identity question is asked about it.
- Pointing the session at the new file uses the existing « pick a file and keep its handle » path; on a browser with no File System Access API the file arrives as a download, the window switches anyway, and the message area carries the Chromium recommendation with a link into the help site.
- Creating or copying closes the aperçu first.

### The ruban

- **Fichier**: *Nouveau picasso…*, **Enregistrer** (big), *Éditer une copie…*, *Historique…*.
- **Aide**: **Aide** (big, live), *Mettre à jour…*, *Raccourcis*, *À propos*.
- `commands.ts` gains the two new actions and loses `save-as`; `IN_PREVIEW` keeps the Fichier commands live while the sheets are shown, since creating or copying closes the aperçu itself.
- À propos gains three things beside the version: the **language picker** (Français · English, from the engine's own choices list), the **launch-check** checkbox, and a link to the site.

### Update and the channel

- The app configures its real manifest URL on GitHub Pages, replacing `picasso.invalid`. The build defines the version from `package.json` once, so the shell and the About dialog cannot disagree.
- The signed payload is `{ app, version, sha256, url, notesUrl?, at }` — **no release prose in the manifest**. The notice links to the changelog page instead; when `notesUrl` is absent the link is derived from the manifest's own location.
- Launch check: silent on failure, one notice per newer version, « Plus tard » remembered per version in `localStorage` under the `picasso-*` convention.
- Update applies **in place** when a handle or a host write is available (rollback copy beside the file first), otherwise through a picker that keeps the handle. The dialog names the backup file. Unsaved work is written as part of the update and said so. The page reloads afterwards; the identity, history and gate memory are untouched.
- An opened document whose `version` exceeds this build's `FORMAT_VERSION` raises a **non-dismissing** notice with a cross and an action that runs the update. The model already opens such a file and preserves what it does not know; nothing about validation or upgrading changes.
- `startNetGuard()` runs at boot. No offline switch, no offline UI.

### The release pipeline

- `scripts/keygen.mjs`: one run, by the maintainer, private JWK outside the repository, public JWK printed.
- `scripts/release.mjs`: build, hash, sign the payload, assemble the publication tree (manifest, versioned shell, `changelog.html` generated from `CHANGELOG.md`, the help pages with the shortcut table generated from the command table) into a working copy of the orphan `gh-pages` branch, **then stop**.
- The shell-gate is a **test**, not a script: a document spliced into a built shell comes back identical, no literal `</script>` outside the document block, the block present at the expected id.
- `docs/RELEASING.md` is rewritten; `docs/PLATFORM.md` §6 and `docs/architecture.md` gain the channel's facts; `docs/collab-design.md` and `CLAUDE.md` record that file-to-file merging is off the roadmap and the offline machinery is dormant.
- Version policy: `0.10.0` now, a minor bump per slice, `1.0.0` the first announced release. `[Unreleased]` closes into a dated `[0.10.0]`.

## Testing Decisions

A good test here says what a **leader or a file** would observe, never how a module is arranged inside. Three places carry real risk, and each gets a black-box test in the repo's own runner (`npm test`, `tsx --test`, no new dependency, no jsdom — the project's standing arrangement):

- **`model/seed.ts`** — the carry-over table, exhaustively: each flag on and off; the paper and display settings always present; Activities, field values and notes always absent; imported entities keeping their ids; `collab` absent from every result; a new identity every time; the Day count, the title and the start date as asked; a planning with zero Days, one Track, hidden Tracks, and a document carrying unknown fields (which must survive, per the format's additive rule). Prior art: `picasso/tests/model.test.ts` and `view.test.ts`.
- **The shell round-trip** — splice a document into a built shell, read it back, assert equality; refuse a shell with a literal `</script>` outside the block or without the document block. Prior art: `picasso/tests/format-doc.test.ts` and the kernel's `save.test.ts`.
- **The manifest** — sign a payload with a throwaway keypair and verify it; a tampered payload, an equal or lower version, and a wrong `app` are each refused; the public key embedded in the shell verifies a known-good signature (the pin that stops Bento's key returning).

Judged in a browser, as always, because they are shell work with no test seam: the three dialogs, the file picker, the window switching documents, the notices, the update's reload, the language picker, the Aide button. Plus **one end-to-end run that is part of the slice, not optional**: an older build on disk, the launch notice, « Mettre à jour », the newer build with the planning, the history and the identity intact — verified against the **published** channel rather than a local build.

## Out of Scope

- **Live collaboration** — the next slice, and the biggest thing left: the planning's `DocShape`, the `SyncHost`, presence on the board, the sharing UI, a relay to deploy, and the convergence sieve to write before any of it.
- **Merging two divergent files** — removed from the roadmap by decision 385. The kernel's offline machinery stays, dormant and unremoved.
- **German and Italian catalogues**, and the packed catalogue form — data and an optimisation, respectively, neither needing code.
- **The offline switch** and any offline UI.
- **Named snapshots inside the file** — `Historique…` and « Éditer une copie » cover both fears.
- **The real site**: presentation, demo, documentation, download and examples. This slice publishes a skeleton that makes the Aide button honest.
- **Shell compression**, a separate payload-signing script, any CI involvement in signing.
- **Phone mode**, the activity library, past-midnight limits, cross-document paste.

## Further Notes

- **The CORS fact is the load-bearing one.** GitHub Release assets redirect to a host that sends no `Access-Control-Allow-Origin`, so a file opened from `file://` cannot fetch them. Pages does send it. Anyone who later « tidies up » by moving the manifest to a Release will break every shipped file, which is why the reason goes in `RELEASING.md` and not only in this spec.
- **The manifest URL is permanent.** A file looks where its own build told it to look. Moving the site means publishing a release that points elsewhere *and* leaving the old URL answering with a redirect, forever.
- **The accepted risk, named**: « C'est un nouveau planning » plus a save replaces the file that was opened. It is safe for the case it was asked for — a file already duplicated on disk — and destructive on an original. Mitigations: the consequence sits in the button's own description, the two safe branches say what they protect, « En faire une copie » stands beside it, and nothing reaches the disk before an explicit save.
- **The inherited risk, named**: on a browser without the File System Access API, every save of the new planning produces another download. That is already true of every save on those browsers; this slice inherits it rather than creating it, and answers with a recommendation instead of a refusal.
- **Bento's public key is still in the shell today.** Nothing may be published until Picasso's own key replaces it, or a shipped file would accept a manifest signed by another project's maintainer. The pinning test exists to keep that true after the swap.
- The three steps only the maintainer can take — the repository's visibility, the publication branch and Pages, the keypair — are the slice's ticket 01 (and were `tuto-julien.md`, deleted once done). Only the final ticket depends on them.
