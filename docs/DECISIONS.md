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

### 2026-09-06 — Numérotation AC/VC/SC : calculée à la volée, jamais stockée

**Décision :** pour les Catégories dites « numérotées » (AC, VC, SC — celles
dont les Activités renvoient à une fiche de description dans un autre
document), le préfixe affiché (« AC 2.1 ») est **recalculé à chaque
affichage** à partir du rang du Jour et de la position de l'Activité parmi
celles de la même Catégorie ce Jour-là (triées par heure de début) — jamais
figé ni stocké dans le document.

**Pourquoi :** l'option inverse (numéro attribué une fois à la création,
stocké, jamais recalculé) semblait a priori plus sûre puisque ce numéro sert
de clé de renvoi vers un document externe — un numéro qui change tout seul
casserait ce renvoi. Julien a tranché pour le calcul à la volée : dans son
usage réel, le planning (les horaires) est posé avant que les fiches de
description ne soient rédigées — au moment où quelqu'un écrit « AC 2.1 » sur
une fiche externe, le planning ne bouge plus. Ça évite en prime un champ à
maintenir et un cas de conflit en édition simultanée (deux personnes qui
ajoutent une Activité AC le même Jour en même temps ne peuvent pas se
retrouver avec le même numéro stocké).

**Portée :** `Category` (le champ qui marque une catégorie comme
« numérotée » et son préfixe court) et le rendu de `Activity.label` — pas de
champ numéro dans le format de document. Voir [CONTEXT.md](../CONTEXT.md)
(entrée *Category*). Si l'usage change (fiches écrites avant que le planning
soit figé), cette décision serait à revoir.

### 2026-09-09 — Noms propres à Picasso pour les identifiants internes de `kernel/`

**Décision :** le renommage `bento-*` → `picasso-*` annoncé dans CLAUDE.md est
fait, avec ces noms (choisis mécaniquement : `bento` → `picasso`, aucun
renommage créatif) :

- bloc document : `<script type="application/picasso+json" id="picasso-doc">` ;
  suffixe de fichier `.picasso.html` (tous trois déjà prescrits par
  PLATFORM.md §2) ; id du splash `picasso-splash` ; payload CSS
  `#picasso-rt-css` ; attributs runtime `data-picasso-transient` et
  `data-picasso-preview` ;
- enveloppe chiffrée : `format: 'picasso/enc'` ;
- clés `localStorage` : `picasso-lang`, `picasso-theme`, `picasso-offline`,
  `picasso-auto-check`, `picasso-update-url`, `picasso-sync-url`,
  `picasso-author`, `picasso-member-<docId>` ;
- IndexedDB : `<appId>-autosave` (inchangé, dérivé de l'appId),
  `picasso-blobcache` ;
- canal inter-onglets : `picasso-sync-<docId>` ; préfixe des logs
  `[picasso-sync]` ;
- surface `window` : `__picassoRuntime`, `__picassoHost`, et la future
  convention `window.picasso` pour la surface de script (PLATFORM.md §7) ;
- ids de picker de sauvegarde : `picasso-doc`, `picasso-copy`,
  `picasso-backup`, `picasso-share`.

Dans la foulée : la migration `bento-autosave` (base IndexedDB partagée
héritée des débuts de Bento) est **supprimée**, pas renommée — elle ne
migrait que des instantanés écrits par des applis Bento déjà distribuées,
population qui n'existe pas pour Picasso. La neutralité binaire du
changement dans `sync/crdt.ts` (alias de type + commentaires uniquement) a
été vérifiée mécaniquement : JS émis identique avant/après.

**Pourquoi :** aucun fichier Picasso n'a encore été sauvegardé nulle part,
donc c'est le seul moment où ces noms peuvent changer sans rien casser —
chacun d'eux devient une surface de compatibilité figée dès le premier
fichier distribué (PLATFORM.md §2). Renommer mécaniquement `bento` →
`picasso` garde le diff lisible et la correspondance avec l'historique Bento
évidente.

**Portée :** tout `kernel/src/`. Deux choses restent volontairement en
l'état : `DEFAULT_SYNC_HOST` (`wss://sync.bento.page`) et les noms de
déploiement du relais — déjà actés comme « à changer au déploiement »
(entrée du 2026-08-23) ; et la clé publique de signature des mises à jour
dans `update.ts`, qui est encore celle de Bento — **une paire de clés
Picasso devra être générée avant la première release** (voir RELEASING.md),
sinon un fichier Picasso accepterait un manifeste signé par Bento.

### 2026-09-09 — Le modèle Picasso satisfait `KernelDoc` sans l'importer

**Décision :** `picasso/src/model.ts` redéclare les deux champs de
l'enveloppe kernel (`docId`, `title`) dans son propre type `PlanningDoc` au
lieu d'importer `KernelDoc` depuis `kernel/src/doc.ts`. La compatibilité est
structurelle, pas nominale.

**Pourquoi :** le modèle est le module que tout consommateur (rendu,
éditeur, export PDF, tests node) doit pouvoir charger sans tirer les types
DOM du kernel ni sa convention d'import `.ts` (qui suppose vite/bundler ou
le type stripping de node ≥ 22 — la machine de dev est en node 20). C'est
le même mécanisme que le kernel utilise déjà dans l'autre sens : il déclare
structurellement ce qu'il attend d'un store d'app (`HostStore` dans
`sync/session.ts`) plutôt que d'importer l'app. Deux champs stables (§3 de
PLATFORM.md les fige) rendent le risque de divergence négligeable.

**Portée :** `picasso/src/model.ts` (et son `tsconfig.json`, qui exclut les
libs DOM pour que la règle « zéro dépendance au DOM » soit vérifiée par le
typecheck, pas seulement affirmée). Si `KernelDoc` gagne un champ un jour,
c'est une décision de plateforme (PLATFORM.md §9) qui devra se refléter ici
à la main.
