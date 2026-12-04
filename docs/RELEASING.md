# Publier des mises à jour — ce qu'il reste à construire

*Bento résout ce problème avec un pipeline (`scripts/release.mjs`,
`scripts/shell-gate.mjs`, `scripts/keygen.mjs`, `scripts/sign-payload.mjs`,
`scripts/sign-release.mjs`) câblé sur sa propre structure : plusieurs apps,
un site `bento.page`, une galerie de modèles, un livre d'or. Ce pipeline a
été retiré de ce dépôt — rien n'y était réutilisable sans réécriture
substantielle, et l'écrire fait partie du travail d'implémentation de
`picasso/`, pas de ce nettoyage. Ce document décrit le **principe** à
reconstruire, pour que la mécanique de mise à jour signée déjà présente
dans `kernel/src/update.ts` ait quelque chose en face.*

## Le principe (déjà câblé côté lecture, dans `kernel/src/update.ts`)

Un fichier distribué vérifie sa mise à jour en trois temps :

```
check    GET manifest.json          { payload: "<json string>", sig: base64 }
verify   ECDSA P-256 / SHA-256 sur les octets exacts du payload, contre
         une PUBLIC_KEY_JWK embarquée dans chaque shell ; puis exige
         payload.version > appVersion() (pas de rétrogradation ; la version
         courante vient de package.json via configureApp, et un build qui
         n'en a pas n'accepte RIEN plutôt que tout)
fetch    GET payload.url → octets ; sha256(octets) doit égaler payload.sha256
splice   remplace le bloc #picasso-doc du nouveau shell par le document actuel
deliver  téléchargé comme un NOUVEAU fichier — l'original sur disque reste
         le filet de secours
```

> **Où mettre la clé de Picasso** (2026-12-01). Le noyau lit désormais
> `appConfig().publicKeyJwk` avant la clé embarquée (`kernel/src/update.ts`,
> `verifySigned`). Le jour où la paire existe, la clé publique se pose dans
> l'appel à `configureApp()` de `picasso/src/main.ts` — sans toucher au noyau —
> et `syncHost` s'y règle de la même façon. Tant que ce n'est pas fait, un
> fichier distribué accepterait un manifeste signé par **Bento**.

## Ce qu'il faut reconstruire, dans l'ordre

1. **Génération de clé** (`scripts/keygen.mjs` chez Bento — ~40 lignes,
   WebCrypto `generateKey('ECDSA', 'P-256')`, écrit la clé privée hors du
   dépôt). La clé privée ne doit **jamais** être commitée ni passer par
   une CI.
2. **Signature d'un payload générique** (`scripts/sign-payload.mjs` chez
   Bento — ~90 lignes, signe `{app, version, sha256, url, at}` avec la clé
   privée). Ce script est petit et générique ; il peut être repris presque
   tel quel une fois adapté au nom du projet.
3. **Conformité de la découpe** (`scripts/shell-gate.mjs` chez Bento — le
   plus gros morceau, ~470 lignes) : vérifie qu'un shell construit respecte
   le contrat de [PLATFORM.md](PLATFORM.md) §2 avant signature — bloc
   document en clair au bon id, aucun `</script>` littéral ailleurs, le
   fichier survit à un aller-retour découpe/réinjection. À réécrire pour
   les identifiants Picasso (`#picasso-doc` au lieu de `#bento-doc`, etc.).
4. **Compression du shell** (`scripts/postbuild-compress.mjs` chez Bento) :
   optionnel au démarrage — le runtime JS/CSS peut rester non compressé
   tant que le fichier reste d'une taille raisonnable pour un planning
   (pas de vidéos, pas de decks à 500 diapos).
5. **Assemblage + signature d'une release** (`scripts/release.mjs` chez
   Bento) : build, signe, publie un manifeste. Pour un projet à une seule
   app, ce sera beaucoup plus simple que l'orchestrateur multi-apps de
   Bento — pas besoin de `scripts/apps.mjs`, pas de registre.
6. **Où héberger le manifeste et le shell signé** — Bento utilise GitHub
   Pages sur un domaine dédié. Reste à décider où Picasso publiera ses
   releases (GitHub Releases suffit probablement pour commencer : pas
   besoin d'un site).

## Vérifier une release, une fois le pipeline reconstruit

Reprendre le principe de Bento : après publication, vérifier depuis le
canal **publié**, pas depuis le build local — le sha256 du shell servi doit
correspondre au manifeste, et ouvrir l'ancienne version doit proposer la
mise à jour, avec le document intact après téléchargement.

## Le crible de convergence CRDT (à réintroduire avant tout changement de `sync/`)

Bento fait tourner `node scripts/test-sync.ts` (génère des centaines de
milliers d'entrelacements d'opérations aléatoires entre acteurs simulés,
vérifie la convergence octet-identique) après tout changement dans
`kernel/src/sync/crdt.ts` — script retiré avec le reste de `scripts/`. Un
script minimal équivalent doit exister **avant** de toucher au moteur
CRDT, pas après : c'est un rappel de `AGENTS.md`.

## Règle

- La version ne fait que monter. Un fichier distribué doit refuser un
  manifeste qui n'est pas strictement plus récent que lui-même.
- Le canal de mise à jour expédie du **code signé** ; un futur canal de
  synchronisation expédierait de la **donnée inerte**. Ne jamais mélanger
  les deux.

## Le ruban et « Mettre à jour »

Le ruban n'a **pas** d'entrée « Mettre à jour » dans Fichier : `kernel/src/update.ts`
fonctionne mais n'est pas câblé, parce que la clé de signature est encore celle de
Bento — un bouton aujourd'hui récupérerait et accepterait un manifeste signé par un
autre projet. Le ruban gagne cette entrée le jour où la paire de clés de Picasso
existe (ruban, note 323).
