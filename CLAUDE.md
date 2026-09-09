# Picasso — état du projet et guide de travail

Ce fichier est le point d'entrée pour reprendre le travail sur ce dépôt,
pour toi (Claude Code) comme pour Julien. Lis-le avant toute modification
non triviale.

## Ce que ce dépôt est, aujourd'hui

Picasso est un éditeur de planning de camp scout — un « picasso », la
grille horaire d'activités qui se fait normalement sur Excel — sous la
forme d'un fichier HTML unique auto-porteur, dans l'esprit du projet
[Bento](https://github.com/nyblnet/bento) dont ce dépôt est issu.

**Ce dépôt ne contient pas encore d'application.** Il contient :

- `kernel/` — le socle technique app-agnostique repris de Bento quasiment
  tel quel (voir plus bas *Ce qui a été gardé*). Code TypeScript, aucune
  dépendance, pas d'étape de build.
- `server/sync-worker/` — le relais Cloudflare Worker pour la
  collaboration en direct chiffrée de bout en bout.
- `docs/` — l'architecture cible, les invariants à respecter, et des
  brouillons du modèle de document. Certains documents décrivent du code
  qui n'existe pas encore (`format.md`, `agents.md`) — c'est assumé et
  signalé dans chacun.

**La prochaine étape** est de créer `picasso/` : le modèle de document
(grille horaire, activités, bibliothèque), le rendu, l'éditeur glisser-
déposer, le mode téléphone, l'export PDF. Rien de tout ça n'a été écrit
dans cette session — volontairement, à la demande de Julien, pour garder
cette passe strictement au nettoyage et à la documentation.

## Ce qui a été gardé de Bento, et pourquoi

Bento résout, pour un éditeur de slides, exactement les problèmes qu'un
éditeur de planning doit aussi résoudre : un fichier qui se sauvegarde
lui-même, qui se met à jour tout seul, qui permet une édition à plusieurs
sans serveur de confiance. Ces mécanismes ne savent rien du *contenu* édité
— ils ont donc été gardés tels quels dans `kernel/`, et tout ce qui
concernait le contenu (modèle de slides, rendu, panneaux d'édition,
animations, graphiques, présentation) a été retiré.

| Gardé | Rôle |
|---|---|
| `kernel/src/save.ts` | Le tour de TiddlyWiki modernisé : le fichier se réécrit lui-même avec le document mis à jour (File System Access API, repli en téléchargement). C'est le cœur de la promesse « un seul fichier ». |
| `kernel/src/autosave.ts` | Sauvegarde automatique + historique de versions en IndexedDB. |
| `kernel/src/update.ts` | Mise à jour signée (ECDSA P-256) : le fichier va chercher une nouvelle version de lui-même sur demande, jamais automatiquement à l'insu de l'utilisateur. |
| `kernel/src/doc.ts` | L'enveloppe minimale (`docId`, `title`) que tout document doit porter. |
| `kernel/src/app.ts` | Identité par application (`configureApp`) — utile si Picasso a un jour plusieurs modes/variantes packagées séparément. |
| `kernel/src/theme.ts` | Thème clair/sombre — préférence du lecteur, jamais une donnée du document. |
| `kernel/src/i18n.ts` | Moteur `t()` minimal, clé = chaîne anglaise, dégradation silencieuse. |
| `kernel/src/storage.ts`, `net.ts` | Accès `localStorage` et réseau qui ne peuvent pas planter l'appli, et point de passage unique pour tout accès réseau (utile pour un futur mode hors-ligne strict). |
| `kernel/src/sync/*` | Le moteur CRDT `bento-sync` (LWW par propriété + index fractionnaire), le pont avec le store, et le transport relais chiffré. Voir [docs/collab-design.md](docs/collab-design.md). |
| `server/sync-worker/` | Le relais aveugle (ne voit que du texte chiffré) pour la synchro en direct au-delà d'un même appareil. |

### Ce qui a été retiré, et pourquoi

- **`slides/`, `spaces/`, `dash/`, `type/`** — les applications Bento
  elles-mêmes (modèle de document, rendu, éditeur, panneaux). Spécifiques
  à leur contenu (slides, notes, tableurs, texte), rien n'est transposable
  tel quel — seules les *techniques* ont été extraites en doc (voir
  [docs/architecture.md](docs/architecture.md)).
- **`tray/`, `site-src/`, `plugins/`, `.claude-plugin/`** — applications
  natives (iOS/Android/extension navigateur), site web marketing, skill
  Claude Code packagée pour Bento. Hors sujet pour un outil local.
- **`server/guestbook-daemon/`** — fonctionnalité du site web de Bento.
- **`scripts/`** — tout le pipeline de build/release/i18n/galerie était
  câblé sur la structure multi-apps de Bento (`slides`, `spaces`, `dash`,
  `type`, le site `bento.page`, le livre d'or, l'extension navigateur). Rien
  n'était réutilisable tel quel sans réécriture substantielle. Les
  *techniques* (conformité de la découpe du bloc document, manifeste signé,
  compression du shell) sont documentées dans
  [docs/architecture.md](docs/architecture.md) et
  [docs/RELEASING.md](docs/RELEASING.md) pour être ré-implémentées quand
  `picasso/` existera.
- **`kernel/src/anim.ts`, `charts.ts`** — moteur d'animation et moteur de
  graphiques. Un planning n'anime pas des transitions morph et n'affiche
  pas de graphiques ; poids mort.
- **`kernel/src/returngate.ts`** — logique spécifique à la démo web
  hébergée de Bento (« vous avez déjà sauvegardé depuis ce site, installez
  l'extension/l'appli mobile »). Picasso n'a pas (encore) cette histoire de
  distribution web publique.
- **`docs/relay-design.md`, `docs/blob-offload.md`** — designs *proposés,
  jamais construits* chez Bento (un relais générique de type « vault »,
  l'offload de gros médias hors du CRDT). Hors sujet pour un planning, dont
  les données sont minuscules comparées à des decks avec vidéos.
- **`docs/i18n-packs.md`** — infrastructure de packs de langues signés et
  distribués séparément. Beaucoup trop pour un besoin probablement
  mono/bilingue ; le moteur `i18n.ts` de base (catalogue embarqué) suffit
  largement pour démarrer.
- **`docs/dash-collab.md`, `docs/spaces-agents.md`, `docs/DECISIONS.md`
  (contenu)** — spécifiques aux autres apps Bento, ou décisions produit de
  Bento sans rapport avec Picasso. `DECISIONS.md` a été vidé et gardé comme
  gabarit vierge (journal à compléter au fil de ce projet).

### Ce qui reste à faire avant de coder `picasso/`

- **Renommer les identifiants internes de `kernel/`** : `#bento-doc` →
  `#picasso-doc`, les clés `localStorage` `bento-*` → `picasso-*`,
  l'enveloppe `bento/enc` → un nom propre à Picasso, etc. Ça n'a
  **délibérément pas été fait** cette session (portée = nettoyage/doc, pas
  de code nouveau) — c'est la première chose à faire en ouvrant le
  chantier `picasso/`.
- **Définir le vrai modèle de document** — `docs/format.md` n'est qu'un
  brouillon de démarrage, à challenger avant de l'implémenter.

## Philosophie produit (ne pas dévier sans le noter dans DECISIONS.md)

- **Un fichier, pour toujours.** Pas de backend, pas de compte, marche
  depuis `file://`.
- **Données lisibles.** Le planning est du JSON en clair dans le fichier.
- **Local d'abord.** Rien ne part sur le réseau sauf action explicite
  (mise à jour, partage). La collaboration est une option à côté du
  fichier, jamais une dépendance.
- **Le fichier se met à jour lui-même**, sur demande, via un canal signé —
  jamais de mise à jour automatique silencieuse.
- **Le mode téléphone est un mode de consultation d'abord.** L'édition y
  est volontairement limitée (voir docs/format.md — pas encore détaillé).

## Comment travailler ici

- **Lis `docs/PLATFORM.md`** avant tout changement touchant la sauvegarde,
  le format de document, ou la collaboration — ce sont les invariants qui
  ne doivent jamais casser un fichier déjà sauvegardé par un utilisateur.
- **Journalise les décisions non triviales** dans `docs/DECISIONS.md` —
  surtout celles qui pourraient surprendre une reprise du travail plus
  tard (choix de nom de format, arbitrage UX du mode téléphone, etc.).
- **`kernel/` est une zone partagée** : si `picasso/` existe un jour à
  côté d'une autre variante (ex. une version « mode téléphone » packagée
  séparément), les changements dans `kernel/` doivent rester
  rétrocompatibles avec tout ce qui l'importe. Voir
  [docs/PARALLEL-WORK.md](docs/PARALLEL-WORK.md).
- **Vérifie avant de dire que c'est fait** : quand `picasso/` existera,
  la barre est : le typecheck passe, le build single-file réussit, la
  fonctionnalité a été essayée dans un vrai navigateur (pas seulement
  lue dans le code), et — pour tout changement dans `kernel/src/sync/` —
  le crible de convergence CRDT tourne encore vert (à réintroduire, voir
  `docs/RELEASING.md`).
- **N'invente pas de fonctionnalités non demandées.** Julien a listé un
  périmètre précis (éditeur de programme, bibliothèque d'activités,
  glisser-déposer, redimensionnement par les bords, mode téléphone,
  export PDF, édition simultanée). Reste dans ce périmètre tant qu'il n'en
  a pas demandé plus.

## Où lire la suite

1. [docs/PLATFORM.md](docs/PLATFORM.md) — les invariants du format de
   fichier.
2. [docs/architecture.md](docs/architecture.md) — comment le fichier sera
   construit, et les techniques reprises de Bento (sauvegarde, export
   PDF/impression, éditeur glisser-déposer/redimensionnement).
3. [docs/format.md](docs/format.md) — brouillon du modèle JSON du
   planning.
4. [docs/collab-design.md](docs/collab-design.md) — le design de la
   collaboration en direct (déjà implémenté dans `kernel/src/sync/`).
5. [docs/security.md](docs/security.md) — la posture de sécurité héritée
   du moteur de collaboration et du chiffrement à mot de passe.
6. [AGENTS.md](AGENTS.md) — contrat court, agnostique de l'outil, pour
   tout agent IA qui travaille ici.
