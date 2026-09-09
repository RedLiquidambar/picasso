# Journal de décisions

Journal **append-only** : on n'édite ni ne supprime une entrée passée (si
une décision est renversée, on ajoute une nouvelle entrée qui le dit et
pointe vers l'ancienne). Le lire avant un travail non trivial ; y ajouter
une entrée après avoir tranché quelque chose qu'une autre session pourrait
contredire ou refaire sans le savoir.

## Gabarit d'entrée

```
## AAAA-MM-JJ — Titre court de la décision

**Décision :** ce qui a été tranché.
**Pourquoi :** le raisonnement, les alternatives écartées.
**Portée :** ce que ça affecte (fichiers, invariants, futurs choix contraints).
```

## Entrées

### 2026-08-23 — Dépôt initialisé depuis Bento, périmètre de la première session

**Décision :** ce dépôt est parti d'un clone de
[nyblnet/bento](https://github.com/nyblnet/bento). `kernel/`
(sauvegarde/autosave/mise à jour signée/thème/i18n/synchronisation CRDT +
relais) a été gardé quasiment tel quel — code encore nommé « bento » en
interne, pas encore renommé. Tout le reste (les apps `slides/spaces/dash/
type`, les apps natives `tray/`, le site `site-src/`, le pipeline
`scripts/`) a été supprimé. Les techniques jugées transposables (édition
glisser-déposer/redimensionnement, export PDF/impression) ont été
documentées dans [architecture.md](architecture.md) plutôt que gardées en
code, faute de code Picasso à les brancher dessus.

**Pourquoi :** Julien construit un éditeur de « picasso » (planning
horaire scout) et voulait repartir de l'architecture Bento (fichier
unique, sauvegarde automatique, mise à jour signée, édition simultanée)
sans traîner le code spécifique aux slides. Cette première session a été
volontairement limitée au nettoyage + à la documentation, sans écrire de
code applicatif — décision explicite de Julien pour garder le changement
lisible.

**Portée :** `picasso/` (le modèle de document, le rendu, l'éditeur) reste
entièrement à écrire. Les identifiants internes de `kernel/`
(`#bento-doc`, les clés `localStorage` `bento-*`, l'enveloppe `bento/enc`)
n'ont pas été renommés — à faire au début du prochain chantier. Voir
[CLAUDE.md](../CLAUDE.md) pour le détail complet de ce qui a été gardé et
retiré.

### 2026-08-23 — Collaboration en direct : garder l'option relais en ligne

**Décision :** garder le moteur CRDT complet de Bento (`kernel/src/sync/`)
et le relais (`server/sync-worker/`), y compris le transport en ligne
chiffré de bout en bout — pas seulement la synchro entre onglets d'un même
appareil.

**Pourquoi :** Julien veut une édition simultanée qui fonctionne aussi
bien en réseau local sans internet (terrain de camp) qu'à distance quand
une connexion existe. Le moteur de Bento couvre déjà les deux cas
(BroadcastChannel local + relais en ligne), donc retirer le relais
n'aurait rien simplifié côté modèle de données — seulement retiré une
option de déploiement.

**Portée :** `server/sync-worker/` reste dans le dépôt. Le nom de domaine
(`sync.bento.page`) et le bucket R2 (`bento-blobs`) dans
`server/sync-worker/wrangler.toml` devront être changés au moment du
déploiement.
