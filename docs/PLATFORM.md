# Invariants du fichier Picasso

Ce document liste les propriétés qu'un fichier `.picasso.html` doit garder
pour toujours, une fois que `picasso/` existera. **Casser un invariant ici
ne casse pas le build ; ça bricke des fichiers déjà sur le disque d'un
utilisateur.** Adapté des invariants de plateforme de
[Bento](https://github.com/nyblnet/bento) (`docs/PLATFORM.md`), dont le
mécanisme sous-jacent (`kernel/`) a été repris tel quel.

`picasso/` existe désormais, mais aucun fichier n'a encore été distribué :
les §2–3 et la sauvegarde du §4 décrivent ce que le code respecte déjà ;
l'autosave, la collaboration, la mise à jour signée et l'aller-retour IA
restent la spécification à suivre en les écrivant.

## 1. Un fichier est le produit

Un document Picasso est un fichier HTML unique et auto-porteur : les
données du planning, la visionneuse et l'éditeur. Il doit fonctionner
depuis `file://`, depuis un hébergement statique, ou en pièce jointe email
— sans backend, sans CDN, sans réseau requis pour ouvrir, éditer, imprimer
ou sauvegarder.

## 2. Le contrat de découpe (splice contract) — FIGÉ dès l'implémentation

La sauvegarde et la mise à jour automatiques fonctionnent en réinjectant le
bloc document dans un shell. Le code de mise à jour embarqué dans les
fichiers déjà distribués dépend de ce contrat, donc chaque future version
doit garder :

- un bloc `<script type="application/picasso+json" id="picasso-doc">` qui
  reste **en clair** (jamais dans un payload compressé), avec toujours le
  même id ;
- un contenu JSON qui échappe `<` en `\u003c` — il ne peut jamais contenir
  `</script>` ;
- un fichier qui survit à un aller-retour `DOMParser → découpe →
  outerHTML`, avec des balises `<script>` équilibrées.

## 3. Identité et format du document

- `doc.format` nomme le format (ex. `picasso/planning`), avec une version
  entière dans `doc.version`.
- **Le format est additif.** Chaque version doit ouvrir les fichiers de
  toute version antérieure ; les champs inconnus sont préservés, jamais
  supprimés à la lecture/écriture.
- **Version 3** : le document porte `annotations`, et l'ancienne Catégorie
  « Texte » n'existe plus — ses activités sont devenues des annotations à
  l'ouverture (`upgradePlanning`, appelé à la lecture du fichier et à la
  restauration de l'historique). Tout fichier de version 1 ou 2 doit continuer
  de s'ouvrir.
- `docId` (uuid) est créé une fois, jamais régénéré. Il sert de clé pour la
  récupération autosave, le garde-fou des 21 jours et l'identité de
  collaboration — trois mécanismes qui tiennent pour acquis qu'un `docId` = un
  planning = un fichier.
- **Deux chemins, et deux seulement, frappent un nouveau `docId`** (tranche
  « nouveau picasso, identité », 2026-12-13) :
  1. **dupliquer comme nouveau planning** — « Nouveau picasso… » et « Éditer une
     copie… », qui écrivent un fichier neuf et laissent l'ouvert intact ;
  2. **déclarer qu'un fichier ouvert est un planning à lui seul** — la réponse
     « ce planning est déjà une nouvelle copie d'un autre planning » du
     garde-fou, pour un fichier dupliqué hors de l'application (dans
     l'explorateur) : le premier enregistrement **remplace alors ce fichier**,
     sous la nouvelle identité. L'historique de l'ancien `docId` n'est pas
     touché.

  Aucun **enregistrement** n'en frappe : il n'existe plus, depuis
  l'application, aucune commande qui produise deux fichiers portant la même
  identité (« Enregistrer sous… » a été retiré pour cette raison).
- **Aucune identité frappée n'hérite des clés** : `collab` est retiré partout
  où un `docId` est frappé, y compris sur le chemin qui le frappe dans la
  coquille (l'enregistrement d'une copie armée). Une copie ne doit jamais
  atterrir dans le salon de l'original.
- La langue de l'interface n'entre jamais dans le format du document — ni la
  version mise de côté par « Plus tard », ni le thème, ni le zoom : ce sont des
  préférences de **cette machine**.

## 4. Sauvegarde, autosave, chiffrement

- Auto-sauvegarde : capturer le shell d'origine au démarrage, remplacer le
  bloc document, réécrire. File System Access API en priorité, repli en
  téléchargement.
- Le DOM injecté à l'exécution qui ne doit jamais être sauvegardé doit
  porter `data-picasso-transient`.
- L'autosave (IndexedDB) garde **une seule chronologie** par `docId` : son
  entrée la plus récente (la tête vivante, réécrite pendant qu'on édite) sert
  de sauvegarde de secours, et les entrées plus anciennes sont amincies par
  l'âge — 5 récentes, le dernier état de chacun des 12 derniers jours, une par
  semaine sur 3 semaines, 20 au plus. L'historique reste sur la machine, jamais
  dans le fichier, et ne concerne pas les plannings chiffrés. Voir
  [DECISIONS.md](DECISIONS.md), 2026-10-18.
- Un planning protégé par mot de passe peut utiliser la même enveloppe
  chiffrée (PBKDF2 → AES-GCM) que Bento — voir `kernel/src/save.ts`.

## 5. Collaboration (E2EE, relais aveugle)

Design complet : [collab-design.md](collab-design.md). Non négociable :

- Le relais ne stocke/relaie que du **texte chiffré** (AES-GCM ; la clé ne
  quitte jamais le navigateur).
- **Le fichier ne porte ni clé ni nom de salle.** *(Renversé le 2026-12-15, ticket 05
  de la tranche `picasso-sync` ; l'ancienne règle était « le fichier sauvegardé est la
  capacité : les identifiants de collaboration sont créés à la création du document
  mais dormants tant que le partage n'est pas activé ».)* La salle et sa clé sont deux
  hachages à sens unique du `docId`, sous deux étiquettes différentes, recalculés à
  chaque ouverture ; rien n'est créé, rien n'est stocké dans le fichier. Le fichier
  reste la capacité — qui a le `docId` a la clé — mais il n'écrit plus rien de
  secret. Le nom de la salle commence par `d` (salle non signée) : un nom en `w` est
  la salle signée du relais.
- **Ouvrir un picasso contacte le relais** (renversé : l'ancien texte disait que rien
  ne partait sans action explicite, et que le partage était dormant). Le picasso
  rejoint sa salle en **présence seule** : il dit qu'il est là, il n'applique rien de
  ce qu'il entend, et n'envoie ni document ni opération, tant que la personne n'a pas
  accepté (`picasso/src/sync/gate.ts`). Une salle injoignable est une marque dans la
  première rangée, jamais une erreur : le picasso reste entièrement utilisable.
- Deux postes à deux versions du format ne se synchronisent pas : chaque trame porte
  la version du format, et une trame d'une autre version est ignorée avant que la
  session la lise.
- Tout changement dans `kernel/src/sync/crdt.ts` doit passer un crible de
  convergence avant merge (à réintroduire — voir RELEASING.md).

## 6. Mise à jour signée

**Construit et publié** depuis le 2026-12-13 (`0.10.0`). Voir
[RELEASING.md](RELEASING.md) pour la manœuvre ; ici, ce qu'un fichier déjà sur
un disque tient pour acquis — donc ce qu'on ne peut plus changer sans le
casser.

- Un fichier distribué vérifie une signature **ECDSA P-384 / SHA-384** du
  manifeste contre la clé publique compilée dans lui, et exige une version
  **strictement** croissante (pas de rétrogradation). Le noyau n'embarque plus
  aucune clé par défaut : un build à qui `configureApp()` n'en donne pas ne
  vérifie rien du tout, plutôt que de faire confiance à celle dont il a hérité.
- Le manifeste est `{ payload: "<json>", sig: base64 }` et la signature couvre
  les **octets exacts** du payload — c'est pourquoi il voyage comme une chaîne
  et jamais comme un objet (aucune canonicalisation JSON n'est en jeu). Le
  payload est `{ app, version, sha256, url, notesUrl?, at }` ; il ne porte
  **aucun texte de release** (une interface n'est pas forcément anglaise), mais
  l'adresse d'une page.
- Le manifeste épingle le `sha256` du nouveau shell ; les octets téléchargés
  sont hachés et comparés **avant** que quoi que ce soit soit recollé.
- **Le canal est GitHub Pages, et ne peut pas être GitHub Releases** : un asset
  de release redirige vers un hôte dont la réponse ne porte aucun
  `Access-Control-Allow-Origin`, et un picasso ouvert en `file://` a une origine
  opaque — le `fetch` meurt en CORS. Pages répond `*`.
- **L'adresse du manifeste doit répondre pour toujours.** Un fichier ne peut
  être mis à jour qu'en atteignant l'adresse avec laquelle il a été construit.
  Déménager le site est donc une release à soi seul (le shell neuf porte la
  nouvelle adresse), suivie d'une redirection éternelle de l'ancienne.
- Une mise à jour **réécrit le fichier sur place** quand elle le peut, après
  avoir posé une copie de secours `…v<ancienne>-backup.picasso.html` **à côté**
  de lui, puis la page se recharge dans la nouvelle version avec le planning
  ouvert. Sans descripteur de fichier (un fichier ouvert par double-clic n'en
  donne aucun), le sélecteur s'ouvre pré-rempli du nom du fichier ouvert et
  aucune copie de secours n'est écrite : l'original survit de lui-même.
- Le travail non enregistré part **dans** la mise à jour, et le dialogue le dit
  avant ; mais une **copie armée** (« éditer une copie », pas encore
  enregistrée) la **refuse**, parce que l'écriture irait dans le fichier
  original sous l'identité de l'original.
- La clé privée de signature ne vit jamais dans le dépôt ni en CI, et n'est
  **jamais** renouvelée : la renouveler orpheline tous les fichiers déjà
  distribués, qui continueraient d'interroger le canal et refuseraient tout ce
  qu'il répond. Un test épingle la clé publique contre la signature de la
  première release publiée (`picasso/tests/release-key.test.ts`).

## 7. Aller-retour avec une IA

Le **JSON du document** est l'unité d'échange pour les outils IA. Une fois
`picasso/` codé : copier le JSON du document / remplacer le document depuis
du JSON (annulable), plus une petite surface de script sur `window`. Garder
le JSON du modèle en donnée pure — jamais de fonction, jamais de code
exécutable transitant par le format.

## 8. i18n

Un `t()` minimal, clé = la chaîne **anglaise** source, dégradation silencieuse
sur clé manquante ; **un seul tableau**, `picasso/src/locale.ts` : la phrase
anglaise est la clé de la ligne et chaque langue est une colonne
(`LOCALES = ['fr', 'de', 'it']`, l'allemand en orthographe suisse — « ss »,
jamais « ß » — et l'italien sans les espaces que le français met avant « ? »
et dans « ses guillemets »). L'anglais n'est pas une colonne : c'est la clé. Trois choses y disent
« pas traduit » et valent toutes « affiche l'anglais » — un `0` dans la case,
une ligne plus courte que les colonnes, une clé sans ligne — donc une
traduction manquante ne casse jamais rien. Un sélecteur Français · English ·
Deutsch · Italiano dans À propos, retenu dans `picasso-lang` sur cette machine
et jamais dans le document ; un navigateur réglé sur une langue sans colonne lit
l'anglais, ce qui ne demande aucun code. `picasso/tests/locale.test.ts` tient
chaque colonne **déclarée** à la couverture complète et liste ce qui manque :
ajouter une phrase à l'application est un travail dans toutes les langues.
Pas besoin, à ce stade, de l'infrastructure de packs de langues signés que
Bento a construite pour huit langues. Voir `kernel/src/i18n.ts`
(`PackedCatalogs`, `registerI18n({ packed })`).

## 9. Ce qui est kernel vs ce qui est app

Partagé — `kernel/src/` (faire évoluer avec précaution, voir
[PARALLEL-WORK.md](PARALLEL-WORK.md)) : `save.ts`, `autosave.ts`,
`update.ts`, le moteur `i18n.ts`, `app.ts`, `doc.ts`, `theme.ts`,
`storage.ts`, `net.ts`, et tout `sync/` (le moteur CRDT, la session, le
transport relais). Toujours partagé mais hors kernel : le relais
(`server/`).

Propre à l'app (à ne pas abstraire prématurément) : le modèle de document
du planning, le rendu de la grille, l'éditeur glisser-déposer/
redimensionnement, la bibliothèque d'activités, le mode téléphone, l'export
PDF.

## 10. Checklist avant qu'une nouvelle version du format soit « sur la
plateforme »

- [ ] build en UN SEUL fichier HTML auto-porteur, passe la conformité §2
- [ ] déclare `doc.format` + `doc.version` ; ouvre ses propres anciens
      fichiers
- [ ] crée et préserve `docId` selon §3
- [ ] se sauvegarde lui-même (FSA + téléchargement) et s'autosave selon §4
- [ ] expédie la collaboration dormante par défaut selon §5, ou sans
      collaboration câblée plutôt qu'à moitié sécurisée
- [ ] vérifie les mises à jour signées selon §6 avec son propre manifeste
- [ ] expose la surface d'aller-retour IA selon §7
- [ ] utilise le runtime i18n partagé selon §8
- [ ] a un planning de démonstration qui montre honnêtement l'app
- [ ] documente son modèle dans CLAUDE.md / docs/format.md
