# Publier une version de Picasso

Deux scripts, un dossier de pages, et une branche orpheline. Le pipeline tient
en une commande qui **assemble** une release et **s'arrête** : c'est vous qui
lisez le `git diff` et qui poussez. Un script qui publie tout seul est un
script qui publie une erreur (notes 418).

```
scripts/keygen.mjs    une fois, jamais deux : la paire de clés de signature
scripts/release.mjs   construit, hache, signe, assemble — et s'arrête
site/                 les pages écrites à la main, que release.mjs remplit
gh-pages              la branche orpheline servie par GitHub Pages
```

## Les deux faits à ne jamais réapprendre à vos frais

**1. Le canal est GitHub Pages, et ne peut pas être GitHub Releases.** Un
téléchargement d'asset de release redirige vers
`release-assets.githubusercontent.com`, dont la réponse ne porte **aucun**
`Access-Control-Allow-Origin`. Un picasso ouvert depuis le disque a une origine
opaque : le `fetch` meurt en CORS, et la mise à jour échoue sans rien pouvoir
en dire d'utile. **Pages répond `*`** (vérifié), comme
`raw.githubusercontent.com`. Donc le manifeste **et** le shell signé sont
servis par Pages. Une Release GitHub reste utile comme archive humaine — un
tag, des notes, le même fichier attaché pour qui arrive par un navigateur —
mais l'application n'en récupère jamais rien (notes 387).

**2. L'URL du manifeste doit répondre pour toujours.** Chaque fichier expédié
grave son `manifestUrl` à la construction (`picasso/src/about.ts`) et ira
regarder là, et nulle part ailleurs, aussi longtemps qu'il existera. On peut
changer l'adresse — une mise à jour remplace tout le shell, donc le fichier mis
à jour porte la nouvelle — mais **l'ancienne ne doit jamais cesser de
répondre**, puisqu'un fichier ne peut être mis à jour qu'en atteignant
l'adresse avec laquelle il est né. Déménager le site est donc une release à lui
seul, suivie d'une redirection éternelle. Pages envoie
`access-control-allow-origin: *` aussi sur les redirections (notes 390).

## La clé, une fois pour toutes

```sh
node scripts/keygen.mjs ~/.picasso/release-key.json
```

**ECDSA P-384 / SHA-384**, et plus P-256. L'avis de la NSA du 2026-12-02 ne
garde P-256 sur aucune de ses listes approuvées et ne laisse, pour ECDSA, que
**P-384 et P-521** ; la vraie cible est ML-DSA (post-quantique), qu'aucun
WebCrypto de navigateur n'implémente. Or un picasso doit vérifier sa propre
mise à jour **depuis `file://`, sans aucune dépendance** : pas de bibliothèque,
pas de polyfill. P-384 est donc le plus solide de ce que ce projet peut
réellement exécuter aujourd'hui. Ed25519 serait l'autre réponse tentante —
le même avis l'omet aussi. Le jour où ML-DSA arrive dans WebCrypto, le
changement est une release comme une autre : le shell neuf porte la nouvelle
vérification, et c'est pour ça que l'ancienne URL doit continuer de répondre
(règle 2 ci-dessus).

L'**empreinte du shell reste en SHA-256** (`sha256` du manifeste) : c'est un
épinglage de contenu, couvert par la signature, et la résistance aux
collisions de SHA-256 n'est pas en cause. Rien à y gagner, un champ de format
à casser.

La moitié privée atterrit dans ce fichier et nulle part ailleurs ; la moitié
publique s'affiche, et se pose dans `PUBLIC_KEY_JWK` de
`kernel/src/update.ts` (ou dans `configureApp({ publicKeyJwk })` de
`picasso/src/main.ts`, que le noyau lit en priorité).

> **Aujourd'hui, la clé embarquée est encore celle de Bento**, héritée avec le
> noyau : un picasso distribué accepterait un manifeste signé par le mainteneur
> de Bento. Rien ne doit être publié avant que cette clé soit remplacée, et le
> remplacement **doit arriver avec un test qui épingle la nouvelle** — pour
> qu'un rebase ne puisse pas y réinstaller silencieusement l'ancienne (notes
> 391). `kernel/src/manifest.test.ts` vérifie aujourd'hui toute la chaîne
> contre une clé jetable passée par `configureApp`, ce qui ne dit rien de la
> constante embarquée.

Le script refuse d'écrire **dans le dépôt** (une clé de signature sous un
arbre de travail est à un `git add -A` d'être publique) et refuse d'**écraser**
un fichier existant, parce que ces deux erreurs ne se reprennent pas : un
picasso expédié n'accepte une mise à jour que signée par la clé qui était
embarquée dedans. Changer de clé **orpheline tous les fichiers déjà
distribués** — ils ne verraient plus jamais une mise à jour, et personne ne
pourrait leur dire pourquoi. On garde la clé privée ; on ne la fait pas
tourner.

Elle ne passe **jamais** par une CI, et un agent ne la génère ni ne la détient :
une clé qui a traversé une transcription est une clé compromise.

## Avant de signer

```sh
cd picasso
npm run build && npm run release:check
```

`scripts/release-preflight.mjs` refait **ce que `release.mjs` refuse, moins la
signature** : la version strictement plus récente que celle du canal publié (il
lit le manifeste en ligne, une seule requête GET), le shell construit qui
embarque bien la clé de publication, le CHANGELOG refermé et daté. Il ne signe
rien, n'écrit rien et ne demande aucune clé — c'est pourquoi il tourne aussi en
CI, à la main depuis l'onglet Actions (`.github/workflows/release-check.yml`).
L'essai complet avec une **clé jetable** reste local : le shell n'embarque
qu'une clé publique, épinglée à la première release par
`picasso/tests/release-key.test.ts`, donc signer avec une autre voudrait dire
réécrire `main.ts`.

## Publier

```sh
cd picasso
npm version minor --no-git-tag-version      # une tranche = un incrément mineur
# refermer [Unreleased] du CHANGELOG en [x.y.z] daté
npm test && npm run typecheck
npm run release -- ~/.picasso/release-key.json ../.worktrees/site
```

La copie de travail de `gh-pages` se fabrique une fois pour toutes :

```sh
git worktree add --orphan -b gh-pages .worktrees/site
```

— et jamais `git switch --orphan gh-pages` dans le dépôt principal, qui vide
l'arbre de travail de tout ce qui est suivi.

`release.mjs` construit l'application, hache le shell, signe le payload
`{ app, version, sha256, url, notesUrl, at }` avec la clé privée, écrit l'arbre
de publication, puis s'arrête :

```
manifest.json                     { payload: "<json>", sig: base64 }
picasso-<version>.picasso.html    le shell que le sha256 épingle
changelog.html                    généré depuis CHANGELOG.md
index.html                        ce qu'est Picasso, et le téléchargement
aide/index.html                   la table des raccourcis, générée
aide/navigateurs.html             le chapitre où pointe « en savoir plus »
site.css                          une feuille de style
.nojekyll                         aucun générateur près d'un fichier haché
```

Puis, à la main :

```sh
git -C .worktrees/site status && git -C .worktrees/site diff
git -C .worktrees/site add -A && git -C .worktrees/site commit -m "picasso <version>"
git -C .worktrees/site push origin gh-pages
```

### Ce que le script refuse

- **Une version qui n'est pas strictement plus récente** que le manifeste déjà
  publié. Un fichier expédié refuse tout ce qui ne l'est pas
  (`kernel/src/update.ts`) : une telle release serait publiée, invisible, et
  indiagnosticable de l'extérieur.
- **Une clé que le shell construit ne porte pas.** Le shell embarque la moitié
  publique de la clé dont ses mises à jour doivent être signées ; signer avec
  une autre expédie un fichier que personne ne pourra jamais mettre à jour.
  La vérification porte sur les **octets du shell**, pas sur la constante dont
  ils sortent.

Il **signale**, sans refuser, un canal dont le manifeste publié ne se vérifie
pas avec cette clé : c'est la situation où les fichiers déjà expédiés
refuseront la nouvelle release. À vous de savoir pourquoi.

## Vérifier, depuis le canal publié

Un pipeline qui n'a jamais tourné est une hypothèse, et un build local ne prouve
rien du canal. Donc, après le `push` :

1. `curl -I` l'URL du manifeste : 200, et
   `access-control-allow-origin: *`.
2. Le `sha256` du shell servi par Pages est celui que le manifeste épingle —
   `curl -s <url> | sha256sum`.
3. **La seule épreuve qui compte** : ouvrir, depuis le disque, un fichier
   construit avec la version **précédente**, voir la notice « une nouvelle
   version est disponible », cliquer *Mettre à jour*, et se retrouver dans la
   nouvelle version avec le planning, l'historique et l'identité intacts — et
   la copie de secours `…v<ancienne>-backup.picasso.html` à côté du fichier.

## Le relais de synchronisation (Cloudflare)

Le relais est `server/sync-worker/` : un Worker, une Durable Object par salle et une pour les
compteurs. Il garde un journal **chiffré** 24 h après la dernière connexion, cinq compteurs
quotidiens sans identifiant, **aucune journalisation** (`[observability] enabled = false` : ne jamais
l'activer). Choix d'hébergement et raisons : `DECISIONS.md` (2026-12-19).
**Publier le relais est un geste de Julien** (son compte, ses jetons ; `docs/PARALLEL-WORK.md` §6) —
un agent ne déploie pas.

Prérequis : Node **≥ 22.19** (le dernier wrangler).

```
cd server/sync-worker
npx wrangler login                 # une fois ; le jeton reste dans le profil, jamais dans le dépôt
npx wrangler secret put STATS_TOKEN   # une fois : une longue valeur aléatoire (openssl rand -base64 32)
npx wrangler deploy
```

Le premier déploiement applique la migration `v1` des Durable Objects (elle ne se rejoue pas ;
ajouter plus tard une classe demande une migration `v2`). Après chaque déploiement :
- `curl https://<adresse>/` répond `picasso relay` ; `curl https://<adresse>/stats` répond 403 sans
  jeton, et les compteurs avec `-H "Authorization: Bearer <STATS_TOKEN>"` ;
- le tableau de bord du Worker ne montre aucun journal ni trace ;
- un essai à deux navigateurs (deux machines si possible) : l'offre, l'acceptation, les anneaux, une
  coupure et un retour, le rattrapage des 24 h.

**L'adresse** est `PICASSO_RELAY_HOST` (`picasso/src/sync/room.ts`) : un seul endroit. Tant qu'elle est
sur `workers.dev`, tout fichier distribué la porte ; un domaine personnalisé (route sur un sous-domaine
dédié) la remplacera, et l'ancienne adresse devra rester servie tant que des fichiers s'en servent.
Essayer un relais local à la place : ouvrir l'app avec `?relay=ws://127.0.0.1:8787`
(`npx wrangler dev --port 8787`).

## Le crible de convergence CRDT (à réintroduire avant tout changement de `sync/`)

Bento fait tourner `node scripts/test-sync.ts` (des centaines de milliers
d'entrelacements d'opérations aléatoires entre acteurs simulés, convergence
octet-identique) après tout changement dans `kernel/src/sync/crdt.ts` — script
retiré avec le reste de `scripts/`. Un équivalent minimal doit exister **avant**
de toucher au moteur CRDT, pas après : c'est un rappel de `AGENTS.md`.

## Les règles

- La version ne fait que monter. Un fichier distribué doit refuser un manifeste
  qui n'est pas strictement plus récent que lui-même.
- Le canal de mise à jour expédie du **code signé** ; un futur canal de
  synchronisation expédierait de la **donnée inerte**. Ne jamais mélanger les
  deux.
- Le site est volontairement rudimentaire, et chaque page qui n'est qu'une
  amorce le dit en une ligne. La vraie présentation — démonstration, exemples,
  documentation — viendra de sa propre session de conception.
