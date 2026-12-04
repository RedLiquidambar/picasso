# 05: Le garde-fou devient une question d'identité

**What to build:** people duplicate files in their file manager — that is how a
camp's planning has always been copied — and the app has to cope with two files
claiming one identity. So the question in front of Édition stops being « this file
or a copy? » and becomes the one that matters: **is this the same planning, or a
new one?**

It fires exactly when it fires today: this machine has never edited this document,
or has not edited it for 21 days. Under three weeks, no question at all. What
changes is what it asks:

> **Ce planning a-t-il déjà été modifié ici ?**
> *Ce fichier n'a jamais été modifié sur cet ordinateur.* (or « …n'a pas été modifié ici depuis huit mois. »)
>
> **[ Continuer ce planning ]** — modifier le planning tel qu'il est, en gardant son historique.
> **[ C'est un nouveau planning ]** — ce fichier devient un planning distinct, à partir du contenu actuel. **En enregistrant, vous remplacerez ce fichier.** *(+ a title field, pre-filled with the « (copie) » suffix)*
> **[ En faire une copie ]** — garder ce fichier intact et travailler dans un nouveau fichier, que vous choisirez en enregistrant.
> **[ Annuler ]**

« Continuer » is today's « modifier ce fichier ». « En faire une copie » is today's
armed path, unchanged: the next save forces the picker and mints the identity.
« C'est un nouveau planning » is the new one: a **new `docId` in place**, no file
picked, no `collab`, the title taken from the dialog's field — and the next ordinary
save rewrites the file that was opened.

**This branch is an accepted risk, and the wording is the mitigation.** It is right
for the file that is already a disk copy, and destructive on an original: the
consequence is written in that button's own description with « remplacerez »
emphasised, the two safe branches say what they protect, « En faire une copie »
stands beside it, and nothing reaches the disk before an explicit save. The old
identity's history is **left alone** — its entries stay under the old `docId`, so
the original file, wherever it is, keeps its timeline — and the new identity opens
an empty one.

**Blocked by:** 02 (identity minting and the `collab` rule).

**Status:** ready-for-agent

- [ ] The dialog fires on exactly the same condition as today, and never under three weeks
- [ ] One dialog serves both cases, and its subtitle says which one it is (never edited here / not since a long time)
- [ ] « Continuer ce planning » keeps the identity, the history and the file, and enters Édition
- [ ] « C'est un nouveau planning » mints a new `docId` in place, takes the title from the dialog's field, drops `collab`, and enters Édition without picking a file
- [ ] After that branch, an ordinary save rewrites the file that was opened
- [ ] The destructive consequence is on that button, with « remplacerez » emphasised
- [ ] « En faire une copie » behaves as today: the file stays intact and the next save picks a new one and mints the identity
- [ ] Annuler leaves the mode, the document and the dirty state exactly as they were
- [ ] The old `docId`'s history entries are not deleted, and the new identity starts with an empty history
- [ ] The 21-day memory is recorded for the identity that ends up being edited, so the question does not come back next week
- [ ] The pure parts (the trigger, the identity minting) are covered black-box; the dialog is tried in a browser
