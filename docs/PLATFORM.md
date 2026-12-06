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
  récupération autosave, l'identité de collaboration et une future fusion.
  Un flux « dupliquer comme nouveau planning » est la seule façon
  légitime d'en changer.
- La langue de l'interface n'entre jamais dans le format du document.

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
- **Le fichier sauvegardé est la capacité** : ouvrir une copie rejoint la
  session. Une copie « lecture seule » n'a pas la clé d'écriture.
- Les identifiants de collaboration sont créés à la création du document
  mais restent dormants tant que le partage n'est pas activé.
- Tout changement dans `kernel/src/sync/crdt.ts` doit passer un crible de
  convergence avant merge (à réintroduire — voir RELEASING.md).

## 6. Mise à jour signée

- Un fichier distribué vérifie une signature ECDSA P-384 / SHA-384 du manifeste
  contre une clé publique embarquée, et exige une version strictement
  croissante (pas de rétrogradation).
- La clé privée de signature ne vit jamais dans le dépôt ni en CI.
- Une mise à jour écrit un **nouveau** fichier (ou réécrit via un
  descripteur FSA explicite) — l'original reste le filet de secours.

## 7. Aller-retour avec une IA

Le **JSON du document** est l'unité d'échange pour les outils IA. Une fois
`picasso/` codé : copier le JSON du document / remplacer le document depuis
du JSON (annulable), plus une petite surface de script sur `window`. Garder
le JSON du modèle en donnée pure — jamais de fonction, jamais de code
exécutable transitant par le format.

## 8. i18n

Un `t()` minimal, clé = chaîne anglaise ou française selon la langue
source choisie pour le code, dégradation silencieuse sur clé manquante. Pas
besoin, à ce stade, de l'infrastructure de packs de langues signés que
Bento a construite pour huit langues — un planning scout est probablement
mono ou bilingue. Voir `kernel/src/i18n.ts`.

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
