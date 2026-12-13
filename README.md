# Picasso — l'éditeur de planning de camp qui tient dans un fichier

**Un picasso**, dans le vocabulaire scout, c'est le planning d'une activité ou
d'un camp : une grille horaire où chaque activité occupe une plage de temps.
Aujourd'hui il se fait sur Excel — pratique pour personne, pénible pour tout
le monde. Picasso reprend l'idée pour en faire un vrai outil dédié, tout en
gardant la promesse qui a fait le succès d'Excel pour cet usage : ça tient
dans **un seul fichier**, ça marche **sans rien installer**, et on peut se
l'envoyer par mail.

## Statut du projet

**Ce dépôt est actuellement une fondation, pas encore une application.** Il
a été extrait du projet [Bento](https://github.com/nyblnet/bento) (un
éditeur de présentations à fichier unique) en gardant tout ce qui est
transposable à un éditeur de planning — le mécanisme de sauvegarde, la
mise à jour signée, la collaboration en direct — et en retirant tout ce qui
était spécifique aux slides (rendu, animations, présentation, graphiques).

Ce qui existe déjà :

- [`kernel/`](kernel/) — le socle technique réutilisable (sauvegarde,
  autosave, mise à jour signée, thème, i18n, moteur de synchronisation CRDT).
  Voir [kernel/README.md](kernel/README.md).
- [`server/sync-worker/`](server/sync-worker/) — le relais chiffré optionnel
  pour l'édition simultanée à distance.
- `docs/` — l'architecture cible et les invariants à respecter, adaptés du
  projet Bento. Certains documents (`format.md`, `agents.md`) sont des
  **brouillons** : ils esquissent le modèle de document avant que le code
  n'existe.

Ce qui n'existe pas encore : l'application elle-même (`picasso/`) — le
modèle de données du planning, le rendu de la grille, l'éditeur glisser-
déposer, le mode téléphone, l'export PDF. C'est la prochaine étape.

Voir [CLAUDE.md](CLAUDE.md) pour le détail de ce qui a été gardé, retiré, et
pourquoi — c'est le document de référence pour reprendre le travail.

## La vision

Un fichier `.picasso.html` unique qui est à la fois le document, la
visionneuse et l'éditeur :

- **Un fichier, pour toujours.** Le planning, la bibliothèque d'activités et
  l'éditeur complet voyagent ensemble. Pas de compte, pas de cloud, pas de
  serveur requis pour ouvrir, éditer ou imprimer.
- **Données lisibles.** Le planning est stocké en JSON en clair dans le
  fichier — facile à relire, à extraire, à générer par un script ou une IA.
- **Le fichier se sauvegarde lui-même** (File System Access API, avec repli
  en téléchargement) et se met à jour tout seul via un canal signé.
- **Local d'abord.** Tout fonctionne hors ligne. La synchronisation en
  direct est une option, jamais une dépendance.

## Ce que l'éditeur doit permettre

- Un **éditeur de programme** : grille horaire, activités qui couvrent des
  plages de temps, glisser-déposer pour placer et déplacer, redimensionnement
  en tirant sur les bords haut/bas.
- Une **petite bibliothèque d'activités standards** (types d'activités
  scoutes réutilisables d'un planning à l'autre).
- Un **mode téléphone** pour consulter le planning pendant l'activité, avec
  une édition volontairement limitée (pas question de redimensionner une
  activité du bout du pouce en pleine forêt).
- Un **export PDF / impression** fidèle, pour le planning affiché au camp.
- **L'édition simultanée**, avec un relais chiffré de bout en bout optionnel
  pour synchroniser plusieurs appareils — y compris sans connexion internet
  sur le terrain (voir [docs/collab-design.md](docs/collab-design.md)).

## D'où ça vient

Le point de départ technique est [Bento](https://github.com/nyblnet/bento)
(MIT, © 2026 The Bento authors) — voir
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) pour l'attribution exacte du
code repris. Bento a défriché, pour un éditeur de slides, exactement les
problèmes qu'un éditeur de planning doit aussi résoudre : comment un fichier
HTML peut se sauvegarder lui-même, se mettre à jour tout seul, et permettre
une édition à plusieurs sans serveur de confiance. `kernel/` porte cette
partie-là, indépendante du contenu édité — elle ne sait rien des plannings,
des activités ou des grilles horaires.

## Pour continuer le travail

Lire, dans l'ordre :

1. [CLAUDE.md](CLAUDE.md) — l'état du projet, ce qui a été gardé/retiré, et
   les prochaines étapes.
2. [docs/PLATFORM.md](docs/PLATFORM.md) — les invariants du format : les
   casser ne casse pas la construction, ça abîme les fichiers déjà sur le
   disque de quelqu'un.
3. [docs/architecture.md](docs/architecture.md) — comment un fichier
   `.picasso.html` est construit, ce que possède chaque module, et le canal de
   publication.
4. [docs/format.md](docs/format.md) — le modèle de document tel que le code le
   produit, avec un exemple qu'un test garde honnête.
5. [.scratch/README.md](.scratch/README.md) — le brouillon de travail de chaque
   tranche : la spec, le journal des décisions, les tickets et ce que leur
   auteur a trouvé en les faisant. Ce n'est pas de la documentation, et
   `docs/DECISIONS.md` fait foi quand les deux divergent — mais c'est là qu'on
   trouve *pourquoi*.

## Licence

MIT — voir [LICENSE](LICENSE). Le code repris de Bento reste sous sa licence
et son copyright d'origine ; voir
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
