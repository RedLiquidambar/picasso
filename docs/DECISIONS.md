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

### 2026-09-09 — `validatePlanning` : tolérante par principe, précise dans le rapport

**Décision :** la validation d'un document chargé (`validatePlanning(doc:
unknown)`) suit quatre règles qui pourraient surprendre une reprise :

1. Elle **retourne** `{ ok, problems[] }` — et *tous* les problèmes, pas le
   premier — au lieu de lever ou de rendre un booléen. Chaque problème est
   `{ path, message }`, le chemin désignant la valeur fautive comme on
   l'atteindrait en JS (`activities[2].trackId`).
2. **Tolérance additive** (PLATFORM.md §3) : seuls les champs que le modèle
   connaît sont vérifiés, les champs inconnus passent intacts à tous les
   niveaux, et **toute `version` entière ≥ 1 est acceptée** — un fichier
   écrit par une version *plus récente* doit continuer à s'ouvrir. Seul
   `format` est comparé à l'identique. Un champ optionnel vaut pour absent
   qu'il manque **ou qu'il soit explicitement `null`** : le modèle efface
   les optionnels avec `delete`, mais un autre producteur peut écrire
   `null`, et refuser une des deux orthographes viderait la promesse
   additive de son sens.
3. La vérification de forme va jusqu'aux **formats `"HH:MM"` et
   `"YYYY-MM-DD"`** : une heure aberrante est exactement le genre de
   retouche à la main qui casse le rendu, ce que cette fonction existe pour
   empêcher. `24:00` est accepté **en fin** d'activité — le modèle lui-même
   peut en produire (`addActivityFromLibrary`). Contrepartie assumée : cette
   grammaire est *figée*. Si `TimeOfDay` s'élargit un jour (des secondes,
   par exemple), il faudra élargir la regex **dans le même geste**, sinon
   les fichiers de la version suivante seront rejetés par celle-ci.
4. **Signalé une fois :** une entrée sans id exploitable (absent ou non
   textuel) n'entre pas dans les ensembles de références, donc elle est
   signalée pour sa propre forme et non une seconde fois comme référence
   pendante de tous les autres. Une entrée qui a un id mais un autre champ
   cassé continue, elle, de résoudre normalement les références. De même, un `dayId` qui ne résout pas n'entraîne pas de
   reproche sur le `trackId` : il n'y a plus de Jour où le chercher.

**Pourquoi :** le fichier est le seul support — pas de serveur pour
réparer. Une erreur au chargement doit donc être *lisible et complète*
(on corrige un fichier à la main une fois, pas une erreur par sauvegarde),
sans jamais refuser un fichier simplement plus récent que le code qui le
lit, ce qui transformerait l'invariant additif en promesse creuse.

**Portée :** `picasso/src/model.ts`.

### 2026-09-09 — `removeResponsible` désaffecte en cascade plutôt que de refuser

**Décision :** supprimer une personne de la liste des Responsables retire
aussi `responsibleId` de **toutes** les activités qui la référençaient (le
champ disparaît, il ne reste pas un id auquel plus personne ne répond).
L'alternative — refuser la suppression tant qu'une activité référence la
personne — a été écartée.

**Pourquoi :** un document produit par le modèle doit toujours passer
`validatePlanning`, et une référence pendante est exactement ce que cette
fonction existe pour attraper : laisser les ids en place fabriquerait des
fichiers que notre propre validation rejette. Refuser, à l'inverse,
transforme « enlever quelqu'un qui a quitté la maîtrise » en corvée
(désaffecter une à une chaque activité d'abord) et met l'UI dans une
impasse. La cascade garde la fonction totale et le document valide par
construction ; une UI qui veut avertir (« 3 activités vont être
désaffectées ») compte les références avant d'appeler — le modèle n'a pas
besoin d'un mode « forcer ».

**Portée :** `picasso/src/model.ts`. Rien d'équivalent n'est décidé pour
les Catégories : `removeCategory` n'existe pas encore, et rien ne dit que
la même réponse s'y appliquera (une activité sans catégorie perd sa
couleur, ce qui est plus visible qu'un responsable qui disparaît).

### 2026-09-09 — Une activité ne quitte jamais son Jour (`endDayId` supprimé)

**Décision :** le champ `endDayId` disparaît du format. Une Activité est
toujours entièrement contenue dans un seul Jour ; ce qui franchit minuit
(le « raid ») se saisit comme **deux Activités**, une par Jour — « Raid —
départ » 20:00→24:00 le lundi, « Raid — retour » 00:00→11:00 le mardi.

**Pourquoi :** décision de Julien, et elle dissout le seul détail de rendu
resté ouvert (`format.md`, « Track d'une activité qui franchit minuit ») :
un `trackId` ne désignant qu'un Track de son propre Jour, personne ne
savait sur quel Track visuel une activité se raccordait le Jour d'arrivée,
puisqu'un Track n'a par construction aucune identité qui traverse les
Jours. Deux activités, deux Tracks explicitement choisis : la question ne
se pose plus, et le modèle perd une référence à valider. Le coût — ressaisir
un libellé pour la seconde moitié — est celui d'un cas rare (une seule
occurrence dans les cinq picassos Excel dépouillés).

**Portée :** `Activity.endDayId` retiré du type, de `addActivity`, de
`moveActivity` (qui perd son `endDayId: string | null`), de la vérification
de forme et des références de `validatePlanning` ; `docs/format.md` et
`CONTEXT.md` mis à jour. Suppression **franche**, sans champ déprécié :
aucun fichier Picasso n'a encore été sauvegardé nulle part (même
raisonnement que le renommage `bento-*` → `picasso-*` du jour), donc rien
à faire migrer. Et si un document en portait un malgré tout, la tolérance
additive de `validatePlanning` le traite désormais comme un champ inconnu :
préservé, ignoré, jamais un motif de rejet.

**Corollaire, tranché dans la foulée :** `end` doit être **strictement
après** `start`. Sans `endDayId`, « 20:00 → 11:00 » n'est plus un raid mais
une saisie fautive, et une activité de durée nulle n'est rien du tout ;
un rendu à qui on donne l'une ou l'autre dessine un rectangle de hauteur
négative. Vérifié aux deux endroits : les mutations (`addActivity`,
`moveActivity`, `resizeActivity` — cette dernière juge le RÉSULTAT, comme
elle le fait déjà pour le placement) lèvent, et `validatePlanning` le
signale sur `activities[i].end`, mais seulement quand les deux heures sont
bien formées — une heure aberrante est déjà signalée pour sa forme, et il
ne reste alors rien à comparer. Aucun risque de compatibilité : aucune
version antérieure n'a jamais pu produire un tel fichier.

### 2026-09-09 — `picasso/` a deux projets TypeScript : le modèle sans DOM, le shell avec

**Décision :** `tsconfig.json` ne compile plus que `src/model.ts` et
`tests/` — sans les libs DOM, comme décidé plus haut — et un second projet,
`tsconfig.shell.json`, compile `src/` avec `DOM` pour le runtime (entrée,
rendu, sauvegarde). `npm run typecheck` fait tourner les deux, plus le
kernel.

**Pourquoi :** l'entrée du shell manipule `document` ; sans séparation, il
aurait fallu ajouter `DOM` au projet unique, et la garantie « le modèle ne
dépend ni du DOM ni du stockage » serait retombée du statut de règle
vérifiée par le compilateur à celui de promesse dans un commentaire.
C'était l'intérêt même de la config sans DOM (entrée du 2026-09-09 sur
`KernelDoc`). Deux projets coûtent une ligne de script ; la garantie vaut
plus que ça.

### 2026-09-09 — Le build refuse un fichier qui se tronquerait lui-même

**Décision :** `build.mjs` échoue — plutôt que d'écrire le fichier — si un
payload inliné contient le jeton de fermeture **de l'élément qui
l'accueille** (`</script` pour le bundle JS, `</style` pour la feuille de
style), ou si le gabarit/la CSS portent une référence externe (`<link>`,
`src=`, `href=`, `@import`, `url()` distante).

**Pourquoi, et ce que la revue a corrigé :** `<script>` et `<style>` sont
des éléments à **texte brut** — ce qu'on y inline est écrit verbatim, et le
parseur termine l'élément à son propre jeton de fermeture (sans `>` final :
`</style foo>` ferme aussi sûrement que la forme propre — même règle que
`kernel/src/save.ts`). La première version gardait la CSS contre
`</script`, qui y est **inerte** : elle refusait donc des feuilles de style
valides tout en laissant `</style`, le seul jeton qui puisse réellement
tronquer le fichier, sans garde.

Mesuré en corrigeant : chaque minificateur d'esbuild échappe le jeton de
son propre élément — `"<\/script>"` en JS, `"<\/style>"` en CSS — et pas
celui de l'autre. Aucune version de ce build n'a donc jamais produit de
fichier tronqué, et **les deux gardes sont aujourd'hui inatteignables
depuis le code source** : esbuild échappe avant qu'elles ne voient quoi que
ce soit. Elles restent parce que la garantie appartient au build, pas au
comportement actuel d'un minificateur ; le contrôle réellement atteignable
est le gate du ticket 02, qui inspecte le fichier produit.

**Ne sont PAS scannées :** les références externes ne sont cherchées que
dans le gabarit et la CSS, jamais dans le bundle JS — du JS minifié
contient légitimement `src=` (l'iframe d'impression, architecture.md §6) et
le mot `fetch` ; grepper le bundle produirait de fausses alertes qui
bloqueraient les tickets suivants sans rien prouver. L'accès réseau du
runtime a déjà son point de passage unique, `kernel/src/net.ts`.

### 2026-09-10 — L'interface parle français par catalogue ; un titre est une donnée

**Décision :** les chaînes du code restent en **anglais** — ce sont les clés
que `t()` attend (`kernel/src/i18n.ts`) — et un catalogue français
(`src/locale-fr.ts`) les traduit. La langue affichée suit le navigateur,
comme le kernel le prévoit ; aucune langue n'est forcée.

En revanche, le **titre d'un planning est une donnée du document**, pas de
l'interface : il s'affiche tel qu'écrit et ne passe JAMAIS par `t()` —
traduire le titre écrit par un chef réécrirait ses mots. Conséquence
directe : un planning neuf doit **naître** avec un titre déjà traduit, donc
`planningFrom(text, untitled)` reçoit ce titre de son appelant, résolu là
où la locale est connue.

**Pourquoi :** repéré en ouvrant vraiment le fichier — un shell neuf
affichait « Untitled planning » au milieu de « 0 jours · 0 tracks ·
0 activités ». Aucun test ne pouvait l'attraper : le modèle stocke
fidèlement le titre qu'on lui donne, et la fonction de boot était pure et
correcte. Seul le regard sur l'écran montrait l'incohérence.

Cela garde aussi `boot.ts` pur : `t()` lit `navigator`, que le projet
TypeScript sans DOM interdit — la contrainte de compilation a poussé vers
la bonne interface plutôt que contre elle.

**Portée :** `picasso/src/boot.ts`, `main.ts`, `locale-fr.ts`. La règle de
PLATFORM.md §3 (« la langue de l'interface n'entre jamais dans le format »)
n'est pas contredite : le document ne mémorise aucune langue, il porte un
titre que l'utilisateur peut renommer.

### 2026-09-10 — esbuild replie l'astuce anti-`</script>` du kernel

**Constat, pas une décision :** `kernel/src/save.ts` construit ses jetons par
concaténation (`'<scr' + 'ipt'`) précisément pour qu'ils n'apparaissent jamais
littéralement dans un bundle inliné. **esbuild replie ces constantes** : le
fichier produit contient bien `"<script"` en clair dans le JS. Ce qui protège
réellement le fichier, c'est qu'esbuild **échappe** `</script` en `<\/script`
dans les chaînes JS (et `</style` dans le CSS) — pas l'astuce.

**Pourquoi c'est noté :** l'astuce est commentée dans le kernel comme la
garantie ; elle ne l'est plus une fois bundlée. Si un jour le build change de
bundler, ou désactive la minification, il faut **vérifier que le nouvel outil
échappe encore ces jetons** — le gate du ticket 02 le dira, mais autant savoir
d'avance où regarder. Les gardes de `build.mjs` restent la ceinture.

**Corollaire sur le gate :** compter les jetons sur tout le fichier est faux —
un `"<script"` inerte dans une chaîne JS n'est pas une balise. Le gate compare
désormais la **charpente** : on coupe le contenu de chaque élément à texte brut
à son premier jeton de fermeture, et le balisage restant doit être exactement
celui du gabarit. Un jeton clandestin fait finir l'élément trop tôt, sa queue
tombe dans la charpente, et la comparaison échoue — alors que tout parseur,
s'arrêtant au même endroit, n'aurait rien vu d'anormal.

### 2026-09-10 — Le bouton d'enregistrement dit ce que le navigateur sait faire

**Décision :** le libellé dépend de `canWriteInPlace()` — « Enregistrer » là où
l'API File System Access existe (Chrome/Edge), « Télécharger une copie »
ailleurs (Firefox, Safari, tout iOS). Pas de libellé unique suivi d'une
explication après coup.

**Pourquoi :** « ⌘S réécrit ce fichier » est la promesse centrale du produit et
elle est simplement **fausse** sur la moitié des navigateurs. Promettre puis
déposer une copie dans Téléchargements, c'est exactement comme ça qu'on perd
un après-midi de travail en croyant l'avoir enregistré. Le kernel tient déjà ce
raisonnement dans `canWriteInPlace` ; l'app s'y conforme au lieu de le
contourner.

**Portée :** `picasso/src/save.ts` (façade) et `main.ts`. Un picker annulé
renvoie le document **d'origine** : rien n'a été écrit, donc lui attribuer une
date de modification serait un mensonge que la sauvegarde suivante
propagerait.

### 2026-09-10 — Trois constats sur `kernel/src/save.ts`, signalés et non corrigés

Le ticket 04 câble la sauvegarde et n'a **rien changé dans `kernel/`** — règle
de CLAUDE.md : le kernel est une zone partagée, un problème qu'on y trouve se
**signale**, il ne se rustine pas au passage. Les trois voici, par ordre de
gêne :

1. **Le nom de fichier proposé est ASCII-only.** `suggestedFileName` nettoie le
   titre avec `/[^\w\d-]+/g`, et `\w` est ASCII : « Camp d'été 2026 » devient
   `Camp_d_t_2026.picasso.html` — vérifié en enregistrant depuis Firefox. Pour
   un outil dont **tous** les titres seront français, c'est la majorité des cas
   qui perd ses accents. Correctif probable : `/[^\p{L}\p{N}-]+/gu`. À décider
   avec le kernel en tête (Bento a le même comportement, ses fichiers aussi).
2. **`SaveResult` n'est pas exporté.** L'app doit donc soit recopier l'union et
   caster — ce qui compile encore le jour où le kernel ajoute une issue, en
   transformant une sauvegarde **réussie** en « Impossible d'enregistrer » —
   soit la dériver. Picasso la dérive (`Awaited<ReturnType<typeof saveFile>>`),
   ce qui ne peut pas diverger, mais l'export manquant reste à corriger côté
   kernel.
3. **`'downloaded'` est retourné inconditionnellement.** `downloadFile` clique
   une ancre ; aucun navigateur ne dit si le téléchargement a abouti. Le kernel
   ne peut donc pas savoir, et l'app ne doit pas prétendre le contraire : le
   message dit « Copie **envoyée** dans vos téléchargements », pas « copie
   téléchargée ». C'est le seul chemin dont disposent Firefox et Safari.

### 2026-09-26 — Les Tracks appartiennent au planning, plus aux Jours

**Décision :** les Tracks sont créés **au niveau du planning** (le « Camp »)
et disponibles pour tous les Jours. Un Jour ne stocke que les ids des Tracks
qu'il **masque** (liste absente ou vide = tous visibles), il y a toujours au
moins un Track, et un Track a toujours un champ `label` — qui peut être vide.
Pas de renommage d'un Track propre à un Jour. Une Activité sans `trackId` est
une **activité commune** : elle concerne le Jour entier.

**Ce que ça renverse :** l'entrée *Track* de [CONTEXT.md](../CONTEXT.md)
affirmait qu'un Track « n'a aucune identité qui traverse les Jours », et
l'entrée du 2026-09-09 sur `endDayId` s'appuyait sur cette absence
d'identité. L'*observation* qui la justifiait reste vraie et exprimable (un
jour de rando à un seul Track, un jour de camp de base à trois) — c'est
désormais un choix de **visibilité**, pas une structure différente. La
décision sur `endDayId` (une activité ne quitte jamais son Jour) n'est pas
rouverte : elle avait été tranchée par Julien pour elle-même, et deux
Activités explicites restent plus claires qu'un raccordement implicite entre
deux Tracks — même maintenant qu'un tel raccordement serait calculable.

**Pourquoi :** les cinq picassos Excel réutilisent les mêmes noms de
patrouille (`1B`, `2B`, `3B`) sur douze jours consécutifs. Le modèle par Jour
ne peut pas savoir que le `2B` de mardi et celui de mercredi sont la même
patrouille : déplacer une activité d'un jour au suivant ne pouvait donc pas
conserver son Track, et chaque Jour retapait les mêmes noms. C'est aussi ce
qui rend possible un jour « pré-camp » sans concept supplémentaire : un Jour
ordinaire qui masque presque tout.

**Portée :** `Track` sort de `Day` dans `picasso/src/model.ts` ;
`addTrack`/`renameTrack`/`removeTrack` changent de signature (plus de
`dayId`) ; `checkPlacement` et la carte « tracks par Jour » de
`validatePlanning` disparaissent ; `trackId` devient optionnel sur `Activity`.
Une Activité posée sur un Track que son Jour masque est **légale** — la
donnée est conservée, elle n'est simplement pas affichée, et ce n'est pas un
problème de validation. Supprimer un Track au niveau du planning, en
revanche, supprime ses activités en cascade (rien ne pourrait plus les
montrer) — même raisonnement que `removeResponsible` le 2026-09-09.

### 2026-09-26 — Pas de champ numéro sur une Activité

**Décision :** une Activité n'a **aucun champ numéro**. Le numéro d'une
Activité est soit calculé par la stratégie de sa Catégorie, soit absent. Qui
veut un numéro que Picasso ne sait pas calculer l'écrit dans le nom de
l'Activité.

**Ce que ça renverse :** une piste explorée le jour même — un champ `number`
de 8 caractères maximum, alimenté par une stratégie « libre » — et, avant
elle, l'idée d'un *override* par Activité.

**Pourquoi :** Julien a écarté l'override d'abord, et pour la bonne raison :
« après, tu oublies qu'une activité est surchargée et tu ne vois pas que la
numérotation devient fausse ». Un numéro stocké à côté d'un numéro calculé
est une seconde source de vérité invisible. Le corollaire est que changer la
Catégorie d'une Activité **ne peut rien perdre** : il n'y a rien à perdre.
Les cas réels qui motivaient l'exception (`AC 7.A`, `AdA 11.101`) sont hors
périmètre — vus une fois, dans un seul fichier sur cinq.

**Portée :** `Activity` (aucun champ ajouté), `Category.numbering`
(`strategy` parmi `day-number`, `day-letter`, `camp-letter`, `camp-number` ;
`numbering` absent = pas de numéro), et `computeActivityPrefix`, généralisée
à toutes les stratégies. La décision du 2026-09-06 — le numéro est calculé,
jamais stocké — est **renforcée**, pas contredite : il n'existe désormais
aucun endroit où le stocker.

### 2026-09-26 — La date d'un Jour est dérivée de sa position

**Décision :** un `Day` ne porte **plus de date**. Le planning porte une date
de début optionnelle, et la date d'un Jour se déduit de cette date plus la
**position** du Jour dans la liste ordonnée. Un picasso ne couvre que des
jours **consécutifs** ; le pré-camp, ce sont toujours les jours juste avant.
Sans date de début, le planning est générique et son premier Jour est traité
comme un lundi.

**Ce que ça renverse :** « le seul champ qui reste tout le temps, c'est la
date du jour » (session Q4). La date reste le seul contenu garanti d'un
en-tête de colonne, mais elle n'est plus **stockée** par Jour.

**Pourquoi :** décaler un camp d'un jour était douze modifications ; c'en est
une. Insérer un Jour au milieu décalait les suivants à la main ; c'est
désormais automatique. Et les ids des Jours ne bougent pas quand les dates
changent, donc toutes les références (activités, valeurs de champs, Jour
d'ancrage d'une Catégorie) restent valides. Le prix assumé : un jour
non consécutif (une réunion de pré-camp trois semaines avant) n'est pas
représentable. Julien a confirmé que le cas n'existe pas ; masquer un Jour
entier est envisagé plus tard, ce qui couvrirait un trou dans la série.

**Portée :** `Day.date` retiré ; `startDate` optionnel à la racine ; la
vérification `"YYYY-MM-DD"` de `validatePlanning` passe des douze Jours à
l'unique `startDate`. Le format d'affichage de la date
(`view.dateFormat`) appartient au **document** — ce qui s'imprime ne doit pas
dépendre de qui ouvre le fichier.

### 2026-09-26 — Un Jour n'a pas de libellé

**Décision :** `Day.label` disparaît, et **rien n'est semé pour le
remplacer**. Un Jour est `{ id, hiddenTrackIds? }`. Sa colonne est coiffée de
sa date (ou « Jour N »), et tout le reste est un **champ d'en-tête** que
l'utilisateur ajoute s'il en veut un.

**Pourquoi :** une fois le mécanisme de champs d'en-tête en place, un
`label` intégré est un second mécanisme pour la même chose — avec un nom que
l'utilisateur ne peut pas changer. Un champ de Jour nommé « Titre du jour »
fait exactement le même travail et se renomme, se déplace, se supprime. La
contrepartie — un planning neuf n'a aucun endroit pour écrire « Lundi —
rando » avant d'avoir créé le champ — a été acceptée explicitement par
Julien : un nouveau planning se fabrique en pratique à partir d'un ancien
(mécanisme de gabarit, tranche ultérieure), pas à partir du vide.

**Portée :** `Day.label` retiré du type, de la création et de
`validatePlanning`. Corollaire de rendu, tranché dans la foulée : **la règle
des lignes**. Si un élément a besoin d'une ligne pour s'afficher, cette ligne
apparaît pour **tous** les Jours, même si un seul la remplit — c'est ce qui
garde la hauteur de la bande constante et la grille alignée d'un bout à
l'autre du board. Seule omission : la ligne des noms de Track quand le
planning n'a qu'un seul Track au `label` vide.

### 2026-09-26 — Les préférences d'affichage sont partagées entre le document et le lecteur

**Décision :** ce qui relève de l'**intention de mise en page** vit dans le
document, dans un bloc `view` additif et optionnel : format de date,
placement de chaque bloc (légende, responsables, métadonnées) parmi
`top|bottom|left|right` — qui **implique** l'orientation, un bloc latéral
étant une liste verticale — et `printOn` parmi
`first-page|every-page|none`. Ce qui relève du **confort du lecteur** reste
dans `localStorage` sous la convention `picasso-*` : zoom, position de
défilement, thème, panneaux repliés.

**Pourquoi :** le test est « un co-chef aurait-il tort de le voir
autrement ? ». L'orientation de la légende ou le format des dates sont des
propriétés du picasso qu'on a conçu, comme son titre : s'ils changeaient
d'un lecteur à l'autre, le fichier s'imprimerait différemment pour chacun —
ce n'est pas une préférence, c'est un défaut. Le zoom et le défilement, eux,
sont des propriétés de l'écran du moment, et [PLATFORM.md](PLATFORM.md) §4
interdit déjà qu'ils entrent dans le fichier. Précédent : `format.md` met
déjà un bloc `theme` dans le document.

**Portée :** `view` dans `picasso/src/model.ts` et sa validation (valeurs
dans des ensembles fermés) ; la façade `storage` du kernel pour l'autre
moitié. `view` n'est pas de la donnée de planning : le supprimer d'un fichier
doit le laisser ouvrable, avec les valeurs par défaut.

### 2026-09-26 — Des ensembles fermés plutôt qu'un modèle ouvert

**Décision :** toute la flexibilité ajoutée le 2026-09-26 (champs d'en-tête,
stratégies de numérotation, placement des blocs, formats de date) passe par
des **énumérations**, jamais par des paires clé/valeur libres. Un champ
d'en-tête a un `type` parmi `text | responsible | team` ; une Catégorie une
`strategy` parmi quatre ; un bloc un `place` parmi quatre.

**Pourquoi :** la flexibilité était la priorité explicite de Julien (« je ne
connais pas toutes les façons de faire un picasso »), et elle tire contre la
raison d'être de l'outil. Excel est *infiniment* flexible — c'est
précisément pour ça que ses picassos ont des colonnes factices, des numéros
tapés à la main qui deviennent faux, et la couleur comme catégorie sans
légende disciplinée. Chaque champ que l'utilisateur peut inventer est un
champ que le Board ne peut pas mettre en page intelligemment, que l'export
PDF ne peut pas placer, et que la fusion CRDT ne peut pas interpréter.
Élargir un de ces ensembles plus tard est un changement petit et sûr ;
découvrir que le format autorise quelque chose que le Board ne sait pas
dessiner ne l'est pas.

**Portée :** tous les nouveaux types de `picasso/src/model.ts`, et la
validation, qui refuse une valeur hors ensemble tout en continuant de
préserver les champs qu'elle ne connaît pas (tolérance additive du
2026-09-09 — les deux ne se contredisent pas : un *champ* inconnu passe, une
*valeur* hors énumération sur un champ connu est signalée).

### 2026-09-26 — Les valeurs par défaut de `view` s'appliquent à la lecture

**Décision :** un nouveau planning n'a **pas** de bloc `view`, et le fichier
ne stocke que les choix réellement faits, champ par champ (un bloc peut ne
porter que `{ "place": "right" }`). Les valeurs par défaut sont appliquées à
la lecture par `resolveView(doc)`, que le Board et l'export liront : légende
en bas, imprimée sur chaque page ; responsables et métadonnées en bas,
imprimés sur la première page ; tous affichés. Le format de date par défaut
suit le planning : `Monday dd mmmm` s'il a une date de début, `day N` s'il
n'en a pas.

**Pourquoi :** c'est la seule façon pour le format de date par défaut de
*suivre* le planning — un défaut écrit dans le fichier à la création
resterait `day N` après qu'on a donné une date au camp. C'est aussi ce que
demande la décision précédente (« supprimer `view` doit laisser le fichier
ouvrable, avec les valeurs par défaut ») : avec des défauts à la lecture,
un fichier sans `view` et un fichier neuf sont la même chose.

**Contrepartie acceptée :** changer une valeur par défaut dans une version
future change l'apparence des fichiers qui ne l'avaient pas choisie
explicitement. Un choix fait par un chef, lui, est écrit et ne bouge plus.

### 2026-09-26 — Numérotation : ce que la spec laissait ouvert

**Décision :** quatre précisions prises en implémentant les stratégies de
numérotation (`picasso/src/model/numbering.ts`) :

- **Avant le Jour de départ, le compte recule sans passer par zéro.** Le Jour
  juste avant l'ancre est `-1`, pas `0` : `AC -1.1`, `CDF -1`. La « lettre
  inversée » de la spec est une lettre signée : `AC -A` pour la dernière
  activité avant l'ancre, `-B` pour celle d'avant.
- **Au-delà de Z, les lettres continuent comme les colonnes d'un tableur** :
  `Z`, `AA`, `AB`…
- **L'`id` d'une Catégorie reste un slug choisi par l'appelant** (`repas`,
  `ac`), et n'est plus que l'identité : le texte affiché est `prefix`. Une
  Catégorie numérotée sans `prefix` affiche le numéro seul (`2.1`) ; un
  `prefix` sans `numbering` n'affiche rien.
- **Une activité sur une Track masquée ce Jour-là compte quand même** : la
  donnée existe, et la masquer ne doit pas renuméroter les autres. Retirer
  le Jour de départ fait retomber la Catégorie sur le premier Jour.

**Pourquoi :** un numéro faux doit *se voir* (spec, point 30 de
`notes.md`) ; `0` passerait pour une erreur de saisie légitime, `-1` non.
Garder l'id comme slug évite de rendre opaques les références dans un
fichier lu à la main, tout en découplant renommage et appartenance.

**Contrepartie acceptée :** démasquer une Track peut faire apparaître un
« trou » dans la numérotation visible d'un Jour (`AC 6.1`, `AC 6.3`) — c'est
le prix d'un numéro qui ne bouge pas quand on masque.

### 2026-09-26 — Les membres d'une équipe de responsables se lisent sur un seul niveau

**Décision :** une entrée de la liste des Responsables peut lister d'autres
entrées comme `members`, y compris une entrée qui est elle-même une équipe.
L'affichage des membres de A montre les noms de ses membres — si B en fait
partie, on lit « B », jamais les membres de B. Deux entrées qui se listent
mutuellement (A contient B, B contient A) sont donc légales, et ni le modèle
ni `validatePlanning` ne les refusent. Seules une entrée qui se liste
elle-même, un membre inconnu, un membre répété et une liste vide sont
refusés.

**Pourquoi :** précisé par Julien à la revue des tickets 04 et 06 : les
membres ne sont jamais développés récursivement, donc un cycle ne peut pas
faire boucler un affichage. Un contrôle de cycles serait une contrainte
sans objet.

**Contrepartie acceptée :** un futur affichage qui voudrait développer les
équipes sur plusieurs niveaux devra d'abord revenir sur cette décision et
ajouter ce contrôle.

### 2026-09-26 — Champs d'en-tête : ce que la spec laissait ouvert

**Décision :** précisions prises en implémentant les champs d'en-tête
(`picasso/src/model/fields.ts`, ticket 05) :

- **Une valeur est toujours une chaîne** : du texte pour un champ `text`,
  l'id d'un Responsable ou d'une Team pour les deux autres types. Un Jour
  sans valeur n'a pas de clé ; un champ de planning vide n'a pas de
  `content`. Une valeur `null` écrite par une autre version se lit comme
  absente.
- **Supprimer un Responsable ou une Team efface aussi les valeurs de champ
  qui le nomment**, dans les champs de ce type seulement : un champ `text`
  qui contient la même chaîne est du texte, pas une référence. La spec ne
  listait cette cascade que pour les activités ; sans elle, le document
  deviendrait invalide.
- **L'id d'un champ est unique sur les trois listes**, puisque renommer et
  supprimer trouvent un champ par son id seul.
- **Un id de Jour ou de Track n'est qu'une clé**, même `"__proto__"` : les
  maps de valeurs sont construites par entrées, jamais par affectation.

**Pourquoi :** « valide par construction » — ce que le modèle écrit, le
validateur l'accepte, et ce qu'une suppression laisse derrière elle aussi.

**Contrepartie acceptée :** changer le type d'un champ n'existe pas (on le
supprime et on le recrée) ; on l'ajoutera si l'éditeur en a besoin.

### 2026-09-26 — Le format de date est au document, les mots au lecteur

**Décision :** `layoutBoard` reçoit, dans ses `viewOptions`, les noms de
jours et de mois dans la langue du lecteur (`dateNames()` de
`picasso/src/i18n.ts`) ; le **format** (`view.dateFormat`) reste celui
du document. Un planning non daté affiche « Jour N » pour les formats qui
ont besoin des numéros (`dd/mm/yyyy`, `day N`), et des jours de la
semaine comptés depuis un lundi pour les autres.
**Pourquoi :** la mise en page doit rester pure (pas de `navigator`, pas
de `t()`), et la langue de l'interface n'entre jamais dans le document
(PLATFORM.md §3). Tout le monde voit donc la même *forme* de date, chacun
dans sa langue.
**Portée :** `picasso/src/board/header.ts`. Le téléphone et l'impression
passeront les mêmes noms.

### 2026-09-26 — Ce que les blocs du Board montrent

**Décision :** un bloc (légende, responsables, métadonnées) qui n'a rien à
lister n'est pas mis en page du tout ; dans le bloc métadonnées, un champ
sans valeur est omis. La légende compte toute activité, y compris sur une
Track masquée ce jour-là, et n'affiche le préfixe d'une Category que si
elle numérote — comme ses boîtes. Dans le bloc métadonnées, un
champ `responsible` affiche le **nom complet** de la personne, là où la
bande d'en-tête affiche son abréviation. La couleur du texte sur une
couleur de Category (`ink`) est calculée par la mise en page (contraste
WCAG), pas par chaque surface.
**Pourquoi :** une légende vide sur un planning neuf n'explique rien et
prend de la place, et un « Coach : » imprimé sans rien derrière se lit
comme une erreur ; une activité masquée existe encore ; le bloc a la
place que la bande n'a pas ; l'écran, le téléphone et le PDF doivent
faire le même choix d'encre sur une couleur libre.
**Portée :** `picasso/src/board/blocks.ts`, `picasso/src/board/ink.ts`.

### 2026-09-26 — Des couloirs par groupe de chevauchement, pas par colonne

**Décision :** quand des activités se chevauchent sur une Track, seules
celles qui s'enchaînent par chevauchement partagent la colonne ; le nombre
de couloirs est celui de ce **groupe** (sa concurrence maximale), pas de
la colonne entière. Attribution gloutonne par heure de début, la plus
longue d'abord à égalité, puis l'ordre du document. Deux activités qui se
touchent (l'une finit quand l'autre commence) ne se chevauchent pas.
**Pourquoi :** le spec du Board dit « le nombre de couloirs par colonne »
; pris à la lettre, un seul atelier optionnel à 16h diviserait par deux
toute la journée de la patrouille. Le ticket 03 demande qu'une colonne se
divise « seulement autant qu'il le faut » — ce qui n'est vrai qu'avec des
groupes.
**Portée :** `picasso/src/board/lanes.ts`. Le téléphone et l'impression
lisent les mêmes `lane` / `lanes`.

### 2026-09-26 — Ce que le Board ne peut pas montrer, il le dit

**Décision :** une activité qui dépasse les heures de la grille est
signalée dans une note au-dessus du Board (jour, heures, numéro, nom), et
la partie qui tombe dans la grille reste dessinée, rognée par la mise en
page (`outOfBounds`, boîte bornée). Ne sont signalées que les activités
qui seraient à l'écran : une activité sur une Track masquée n'est dessinée
nulle part et n'est pas listée (l'avertissement « N activités masquées »
reste celui de l'éditeur). Un Jour qui masque toutes ses Tracks est nommé
dans la même note.
**Pourquoi :** le spec l'exige (« silently invisible » est exclu) ; rogner
dans la mise en page plutôt qu'en CSS fait que le téléphone et le PDF
bornent de la même façon.
**Portée :** `picasso/src/board/layout.ts` (`outOfBounds`),
`picasso/src/board/paint.ts` (la note).

### 2026-09-26 — Les bandes : dessinées dessous, jamais partagées avec les Tracks

**Décision :** une activité commune est une bande sur les colonnes que son
Jour affiche. Une activité de Track qui la croise dans le temps est
dessinée **par-dessus**, en retrait (marge et ombre), plutôt que de
partager la largeur avec elle : les bandes se répartissent des couloirs
entre elles, les Tracks entre leurs propres boîtes, jamais les unes avec
les autres. `layoutBoard` rend les boîtes dans l'**ordre de dessin**
(bandes d'abord), pas dans l'ordre du document. Le nom d'une bande
commence au-dessus de sa première colonne que rien ne recouvre
(`labelColumn`), pour que la boîte relevée ne cache pas ce qui est écrit
dessous.
**Pourquoi :** le cas réel (un test sur une patrouille pendant que les
autres dînent) veut que le repas reste lisible comme repas de tout le camp
; partager la largeur en couloirs le réduirait à une colonne comme une
autre. L'ordre de dessin calculé une fois vaut pour l'écran, le téléphone
et le PDF.
**Portée :** `picasso/src/board/layout.ts` (`span`, `common`, `inset`,
`labelColumn`, ordre de `boxes`), `picasso/src/style.css`.

### 2026-10-07 — Les gestes sont écrits à la main sur les Pointer Events

**Décision :** l'éditeur n'utilise **ni Moveable ni Selecto**. Le glisser est
une petite machine à états pure (`picasso/src/drag.ts`) nourrie par un
adaptateur DOM minuscule dans `main.ts` : `pointerdown` prend la boîte et
capture le pointeur, chaque `pointermove` donne un point dans l'espace de
contenu du board, `pointerup` valide.

**Ce que ça renverse :** [architecture.md](architecture.md) §5, qui planifiait
les deux bibliothèques et passait ensuite son texte à décrire comment éteindre
presque tout Moveable — seules les poignées `n`/`s`, pas de rotation, pas de
largeur libre, son aimantation au pixel remplacée par la nôtre au pas de la
grille. §5 est réécrite dans le même commit.

**Pourquoi :** les colonnes d'un picasso sont **catégorielles**, pas continues
— on s'aimante à un Track, on ne glisse pas entre deux. Ce qui restait de
Moveable après configuration était son système de poignées, qu'on réécrit en
dix lignes. Et la promesse du produit est un fichier autonome : `kernel/` n'a
aucune dépendance, et en ajouter deux au bundle pour ça se paie à chaque
ouverture de fichier.

**Portée :** `picasso/src/drag.ts` (la machine, pure, projet sans DOM),
`picasso/src/main.ts` (l'adaptateur : capture du pointeur, clone flottant,
boucle de défilement), `package.json` (aucune dépendance ajoutée). Le
redimensionnement par les bords et l'extension au jour entier ajouteront des
cas à `targetOf` ; ils ne sont **pas** encore écrits.

### 2026-10-07 — L'éditeur tient une succession d'instantanés, jamais un document qu'il mute

**Décision :** `picasso/src/store.ts` tient le document comme une **valeur**
qu'il remplace en entier par ce que rend une mutation du modèle, et n'écrit
jamais dedans. Annuler est donc une pile d'instantanés `{ doc, selection }`,
une entrée par geste validé, portant la sélection telle qu'elle était pour que
l'annulation remette le lecteur devant ce qui a changé. Pile de session
uniquement — rien n'en atteint le fichier, et on ne peut pas annuler au-delà
de l'ouverture — plafonnée à 100 entrées.

**Pourquoi :** les mutations de `model/mutations.ts` étaient déjà pures, donc
l'instantané ne coûte rien (les structures sont partagées : une mutation copie
les listes qu'elle touche et rien d'autre). L'alternative mutable coûtait la
réécriture de 560 lignes testées et n'achetait rien pour la fusion CRDT, qui
aura de toute façon besoin d'un adaptateur — et un adaptateur
`diff(prev, next)` sur des instantanés est le seul qui puisse aussi servir
l'annulation.

**Portée :** `picasso/src/store.ts`, qui remplace le non-store `Mounted` de
`main.ts`. Le store est compilé sous le projet **sans DOM** : l'état d'édition
est de l'arithmétique sur des instantanés, et le compilateur le maintient tel.
Une notification unique (`subscribe(fn)`, pas `on('doc', fn)`) et un repeint
complet : les évènements nommés du kernel sont le vocabulaire de l'app de
Bento, l'adaptateur CRDT présentera cette façade quand il existera.

### 2026-10-07 — « Modifié » est une position dans la pile d'annulation, pas un drapeau

**Décision :** `store.dirty` vaut `past.length !== savedAt`, où `savedAt` est
la longueur qu'avait la pile au dernier enregistrement. Annuler jusqu'au point
de sauvegarde rend donc le document honnêtement **propre**. Deux règles de
franchise découvertes en l'implémentant :

- **une modification faite après une annulation met le point de sauvegarde à
  « jamais »** quand l'état enregistré était sur la branche abandonnée. Même
  profondeur de pile n'est pas même document : sans ça, trois annulations puis
  une modification afficheraient « enregistré » devant un document que le
  disque ne contient pas.
- **le point de sauvegarde descend avec le plafond**, et tombe hors de la pile
  s'il y était : au-delà de cent modifications, l'état enregistré n'est plus
  atteignable et le document reste modifié quoi que dise la longueur.

**Pourquoi :** un drapeau ne sait pas se rabaisser — il resterait levé après
qu'on a défait tout ce qu'on avait fait, ce qui est un mensonge dans le sens
coûteux (le garde `beforeunload` réclame alors une confirmation pour rien). Ce
ne pouvait pas non plus être l'identité des objets : `savePlanning` tamponne
`modified`, donc le document enregistré n'est jamais celui qui est à l'écran.

**Portée :** `picasso/src/store.ts` (`savedAt`, la constante `NEVER`,
`markSaved`), l'indicateur de la barre et le garde `beforeunload` de
`picasso/src/main.ts`. La reprise après plantage
(`kernel/src/autosave.ts`, non câblé) lira la même position.

### 2026-10-07 — L'invariant de mode est gradué

**Décision :** trois degrés, pas un seul. `show ≡ print` est **strict** : même
`columns`, mêmes `gridlines`, mêmes `headerRows`, mêmes `boxes`. `edit ⊇ show`
est **additif** : les affordances d'édition vivent dans des champs à elles et
ne changent jamais l'`offset`, la `column`, le `span` ni la `lane` de quoi que
ce soit que le document contient. Le **mode téléphone est exempté** : c'est un
autre arrangement pour un autre usage.

**Pourquoi :** le WYSIWYG est une promesse sur ce qui s'**imprime** ; laisser
le cas exempté contraindre le cas strict serait à l'envers. Et le mode édition
*a* besoin de changer la mise en page — un Jour fantôme avant et après le
planning occupe une colonne, un marqueur de Track masqué occupe une ligne :
c'est de la géométrie, pas de la décoration, donc `layoutBoard` doit connaître
le mode.

**Portée :** `mode: 'show' | 'edit'` revient dans les `ViewOptions` de
`picasso/src/board/layout.ts` ; `tests/mode.test.ts` tient l'invariant.
`'print'` n'est **pas** encore une valeur du type : il arrivera avec le chemin
d'impression, et la moitié stricte de l'invariant avec lui. Aucune affordance
de **mise en page** propre au mode édition n'est écrite à ce jour — ni Jour
fantôme, ni marqueur de Track masqué : `layoutBoard(doc, { mode: 'edit' })`
rend aujourd'hui exactement ce que rend `show`, et ce que le mode édition
ajoute (l'anneau de sélection, le clone, le contour) est du dessin, pas de la
géométrie.

### 2026-10-07 — L'invariant additif est vérifié sur les clés de la mise en page, pas sur une liste

**Décision :** `tests/mode.test.ts` compare les deux modes champ par champ en
parcourant `Object.keys()` de la mise en page de `show`, et non une liste de
champs écrite à la main. Conséquence voulue : **toute future affordance du
mode édition doit arriver comme un champ NOUVEAU** (`phantomDays`,
`hiddenTrackMarkers`…) et jamais comme une modification de `days` ou
`columns`. Y toucher fera échouer ce test, par construction.

**Pourquoi :** l'invariant a été écrit **avant** la première affordance
propre à l'édition. Écrit après, il aurait été une assertion sur du code qui
le violait déjà, et il aurait été ajusté plutôt que respecté. La forme
générale évite aussi qu'un champ inventé plus tard échappe à la règle parce
que personne n'a pensé à revenir compléter la liste.

**Portée :** `picasso/tests/mode.test.ts`. À qui le rencontre sans contexte,
l'échec ressemble à un bug du test ; c'est le test qui a raison. La note est
ici pour ça.

### 2026-10-07 — Le mode téléphone sera son propre point d'entrée, pas un quatrième mode

**Décision :** `'phone'` n'est **pas** ajouté à `BoardMode`. Le mode téléphone
sera un `layoutDay(doc, dayId, options)` à côté de `layoutBoard`, partageant
l'arithmétique minutes/colonnes mais pas la mise en page.

**Pourquoi :** il vise un autre usage — l'usage quotidien **pendant** le camp :
un Jour à la fois, on balaie d'un Jour à l'autre, la largeur d'un Jour est
celle de l'écran, et la lisibilité passe avant la fidélité à l'éditeur.
Ajouter une valeur à une énumération que rien n'implémente est la façon dont
un mode se retrouve à moitié honoré dans six endroits. C'est aussi ce qui
justifie l'exemption de l'invariant ci-dessus : ce n'est pas le même board.

**Portée :** `picasso/src/board/layout.ts` (`BoardMode` reste à deux valeurs),
et une tranche ultérieure pour `layoutDay`, qui n'existe pas.

### 2026-10-07 — Un fichier s'ouvre toujours en mode lecture

**Décision :** un picasso ouvre en mode **show**, sauf si cette machine a
laissé **ce document-là** en mode édition. La mémoire est par `docId`, dans
`localStorage` sous la convention `picasso-*` ; tout le reste — jamais ouvert
ici, l'entrée d'un autre document, pas de stockage du tout, une valeur écrite
à la main — se lit comme show. La bascule est un contrôle visible de la barre.

**Pourquoi :** c'est une propriété de sûreté, pas un confort. Un picasso
circule, et qui en ouvre un est le plus souvent en train de le lire : un
glisser involontaire sur un fichier ouvert pour consultation est une
corruption que personne ne remarque avant de l'avoir enregistrée par-dessus.
Rien de ce qui est arrivé à un autre document, et rien de ce qu'un co-chef a
fait sur sa machine, ne doit rendre celui-ci modifiable avant que son lecteur
le demande.

**Portée :** `picasso/src/mode.ts`. Le choix est **local au lecteur** et
jamais donnée de document, comme le thème et la langue
([PLATFORM.md](PLATFORM.md) §3) : mon habitude ne doit pas voyager dans le
fichier jusqu'à un co-chef qui veut seulement lire. La bascule vit dans la
barre existante de `main.ts` — pas de module `chrome/` tant qu'il n'y a qu'un
contrôle.

### 2026-10-07 — Des lettres maintenues plutôt que des modificateurs

**Décision :** les gestes au clavier passent par une **lettre maintenue** plus
une flèche : `D` (déplacer), `E` (étendre), `C` (copier). Maintenue, pas
pressée en préfixe, pour qu'une répétition de touche déplace de plusieurs pas.
Les flèches nues, elles, naviguent dans la sélection.

**Pourquoi :** tous les modificateurs naturels sont déjà pris, et pas par le
navigateur seulement : `Alt+←/→` est Précédent/Suivant dans tous les
navigateurs, `⌘+←/→` aussi sur macOS, et `Ctrl+Alt+flèche` change de bureau
sur la plupart des environnements Linux. Une lettre maintenue contourne tout
ça et se décrit elle-même. Pas `M` pour « move » : `M` n'est mnémonique qu'en
anglais et tombe sous la **main droite** en AZERTY comme en QWERTY, la main
qui tient déjà les flèches. `D`/`E`/`C` sont à gauche sur les deux
dispositions et mnémoniques dans les deux langues.

**Portée :** `picasso/src/main.ts` (le jeu de lettres maintenues, vidé quand la
fenêtre perd le focus — une fenêtre qui part n'envoie jamais le `keyup`).
Seul **`D` est écrit** à ce jour : `E` arrive avec le redimensionnement et
l'extension au jour entier, `C` avec la copie. La feuille de raccourcis (`?`)
devra lire la **même** table que les liaisons, pour qu'elle ne puisse pas
dériver.

### 2026-10-07 — La sélection porte un curseur de colonne, distinct de ce qui est sélectionné

**Décision :** la sélection est `{ ids: string[], cursor: { dayId, trackId } | null }`.
`ids` est une **liste** dès le premier jour, même si l'interface n'y met jamais
qu'un identifiant — la multi-sélection sera alors un changement d'interface et
pas de store. Le `cursor` est la colonne où marchent les flèches : un clic le
met dans la colonne **où** l'on a cliqué, ←/→ le déplacent, ↑/↓ n'y touchent
jamais.

**Pourquoi :** une activité commune appartient à **tous** les Tracks de son
Jour à la fois. Après un ↓ qui tombe sur un repas, il ne reste rien dans la
sélection pour dire de quel Track le parcours venait, et le ↓ suivant doit
revenir sur **celui-là** — pas sur un Track arbitraire. C'est aussi ce qui
donne un sens à « sélectionnable depuis chaque Track qu'elle couvre » :
cliquer une bande sous `2B` laisse les flèches sur `2B`. La sélection est
locale au lecteur et n'est jamais donnée de document.

**Portée :** `picasso/src/store.ts` (`Selection`), `picasso/src/board/navigate.ts`
(`BoardCursor`, `walkBoard`, qui marche sur la **mise en page** et non sur le
document — une activité sur un Track masqué est donc absente du parcours
gratuitement). Après un déplacement, le curseur suit l'activité ; pour une
activité commune, il reste sur le Track du lecteur, à défaut le premier
visible du Jour.

### 2026-10-07 — L'aperçu du glisser est un clone libre et un contour aimanté

**Décision :** pendant un glisser, un **clone suit le pointeur sans aucune
aimantation** et un **contour en pointillés** montre où l'activité se posera
(aimanté et borné). L'original reste en place, atténué.

**Ce que ça renverse :** la décision inverse, prise par raisonnement avant le
prototype — « la vraie boîte se déplace, aimantée, pendant le glisser », avec
l'argument qu'une boîte qui suit le doigt et se pose ailleurs mentirait.
L'argument était faux : le contour n'est jamais ambigu, et c'est la boîte
collante qui se sent mal sous la main.

**Pourquoi :** jugé à la main sur le prototype
(`.scratch/picasso-editing-foundation/prototype/`), contre la boîte aimantée
et contre le fantôme atténué. Le clone libre est ce qui se lit comme de la
manipulation directe, et le contour porte l'honnêteté que l'aimantation était
censée porter. C'est la décision de toute la session qu'un entretien n'aurait
pas pu trancher : les deux arguments se tenaient, et c'est la main qui a
décidé.

**Portée :** `GesturePreview` dans `picasso/src/drag.ts` (`freeOffset` brut en
pixels, `outline` en colonnes et minutes), et le clone + le contour de
`picasso/src/main.ts`. Corollaire pour une tranche ultérieure : **une copie
glisse la COPIE**, l'original ne bouge pas — le premier prototype déplaçait
l'original et laissait la nouvelle derrière, le modèle avait raison et ça se
lisait exactement à l'envers.

### 2026-10-07 — La cible d'un glisser vient de la distance parcourue, jamais de ce qui est sous le pointeur

**Décision :** `drag.ts` ne demande jamais « qu'y a-t-il sous le pointeur ? »,
seulement « de combien le pointeur a-t-il voyagé depuis la prise ? ». Le pas
vertical est `Δy / pxPerMinute` aimanté au pas du planning, le pas horizontal
`Math.round(Δx / colWidth)` colonnes — ou, pour une activité commune,
`Math.round(Δx / largeurDuJour)` **Jours**, parce qu'une bande couvre tous les
Tracks de son Jour.

**Pourquoi :** le **décalage de prise**. On saisit une boîte où l'on veut, par
exemple à 40 px de son bord gauche, et la cible est le pointeur **moins** ce
décalage : `elementFromPoint` au pointeur donne la mauvaise colonne dès qu'une
boîte est plus large qu'une colonne, c'est-à-dire pour **toute** activité
commune. Trois raisons de plus : glisser au-delà du bord du board doit se
borner à la première ou dernière colonne plutôt que de ne rien rendre (le
défilement automatique en a besoin) ; un déplacement au **clavier** n'a aucun
pointeur et doit aimanter et borner exactement pareil ; et le tout devient un
test sous node au lieu d'un test de navigateur. Ça coûte aussi un seul
`getBoundingClientRect` par geste au lieu d'un `elementFromPoint` par
mouvement, qui force un recalcul de mise en page.

**Portée :** `picasso/src/drag.ts` (`targetOf`), `picasso/src/board/hit.ts`
(les métriques, lues **une fois** par geste, et exprimées en origine de
contenu `rect.left + scrollLeft` pour que le défilement ne les invalide pas).
Le seul endroit où la position absolue **sera** la bonne question : rétrograder
une bande sur le Track sous le pointeur — geste non écrit à ce jour.

### 2026-10-07 — Rien ne se repeint entre la prise et le lâcher

**Décision :** aucun repeint pendant un geste, et c'est le **store** qui
l'impose plutôt que l'adaptateur qui l'espère : `pointerAt` ne prévient
délibérément personne, et `clickBoard`, `walk`, `moveSelection`, `setMode`,
`undo` et `redo` sont inertes tant qu'un geste est en vol.

**Pourquoi :** contrainte du navigateur, pas choix d'architecture. L'élément
glissé **détient la capture du pointeur** ; le remplacer tue le geste au
`pointermove` suivant. L'aperçu ne peut donc être que des `transform` et des
variables CSS appliqués au nœud **vivant**, et seule la validation repeint.
C'est une exigence sur la sortie de `drag.ts` : elle doit être applicable à un
nœud existant sans rien reconstruire.

**Portée :** `picasso/src/store.ts` (les gardes `gesture !== null`),
`picasso/src/drag.ts` (`GesturePreview` est une description, pas du balisage),
`picasso/src/main.ts`. Une interruption — Échap, `pointercancel`,
`lostpointercapture`, perte de focus — **annule et ne valide jamais**, et ne
coûte rien : rien n'avait été écrit.

### 2026-10-07 — Le défilement automatique réénonce une position au lieu de rapporter un mouvement

**Décision :** quand le pointeur entre dans les 40 px d'un bord du board, une
boucle `requestAnimationFrame` fait défiler le board et **renourrit le geste
avec la position inchangée du pointeur**. La main ne bouge pas ; c'est la
grille qui bouge sous elle. Conséquence directe : `gestureAt` doit être
**idempotente** — le même point deux fois décrit deux fois la même chose.

**Pourquoi :** sans ça la boîte se figeait pendant que le board glissait
dessous : le point n'avait pas changé, donc rien ne se recalculait. Et sans
idempotence, soixante réénonciations par seconde feraient **ramper**
l'activité à travers le board alors que le chef tient parfaitement immobile.
C'est aussi ce qui rend un camp de douze jours jouable : un glisser du mardi
au samedi ne tient dans aucun écran.

**Portée :** `autoscrollBy` dans `picasso/src/drag.ts` (seule la **vitesse**
est une décision : proportionnelle à la profondeur dans la zone, plafonnée à
18 px par trame, les deux axes indépendamment pour qu'un coin se parcoure en
diagonale) ; la boucle est dans `picasso/src/main.ts`, qui est la seule chose
capable de faire défiler un élément. Le rectangle lu ici est celui de la
**fenêtre** du board et ne touche pas aux métriques du geste, mesurées une
fois.

### 2026-10-07 — Le pas d'aimantation est celui du planning ; la densité des lignes est un autre réglage

**Décision :** on s'aimante **toujours** à `grid.slotMinutes`, le pas du
planning lui-même. La densité des lignes dessinées (15 / 30 / 60 min) est un
réglage d'**affichage** séparé. L'aimantation ne suit jamais ce qui est
dessiné.

**Pourquoi :** c'était un seul contrôle sur le prototype et ce sont deux
préoccupations : on veut poser des activités au quart d'heure en ne dessinant
que les demi-heures, et un board dense devient illisible bien avant que le pas
devienne grossier. Le pas est une propriété du **planning** — il décide de ce
qui est représentable ; la densité est une propriété de l'**écran du moment**.

**Portée :** `picasso/src/board/landing.ts` (`snapToStep`, `stepFrom`, tous
deux sur `grid.slotMinutes`). Le réglage de densité **n'existe pas** :
`layoutBoard` dessine aujourd'hui une ligne par `slotMinutes`. Quand il
arrivera, il sera local au lecteur (`localStorage`,
[PLATFORM.md](PLATFORM.md) §4) avec la hauteur de créneau, par le menu
contextuel de l'axe du temps — deux chefs qui lisent le même fichier à deux
zooms doivent imprimer le même picasso.

### 2026-10-07 — La géométrie inverse n'aimante pas

**Décision :** `hitBoard` (`picasso/src/board/hit.ts`) rend une colonne, un
Jour, un Track et des **minutes brutes**, bornées aux heures de la grille mais
**non aimantées**. L'aimantation vit une seule fois, dans
`picasso/src/board/landing.ts`, composée avec le bornage avec lequel elle doit
l'être.

**Ce que ça renverse :** la `spec.md` de cet arbre, qui esquissait un
`hit.ts` répondant « aimanté à `grid.slotMinutes` ».

**Pourquoi :** seul le **document** connaît son pas, et `hit.ts` ne reçoit que
la mise en page et des métriques en pixels — lui passer le document pour
arrondir en ferait une seconde source de cette arithmétique. Or il y a deux
bonnes réponses selon qui demande : une touche **avance d'un pas**
(`stepFrom`, qui ramène aussi un 09:07 écrit à la main sur 09:15), un pointeur
**arrondit au plus proche** (`snapToStep`) ; et le bornage, lui, n'a qu'une
bonne réponse et ne doit pas dépendre du demandeur. Une seconde copie de tout
ça à l'intérieur de la géométrie inverse est exactement ce que `hit.ts` existe
pour empêcher.

**Portée :** `picasso/src/board/hit.ts` (`hitBoard`, et `boxRect` dans l'autre
sens, écrits côte à côte pour qu'on sache que les deux directions
s'accordent), `picasso/src/board/landing.ts` (`snapToStep`, `stepFrom`,
`clampStart`, `landActivity`). Le bornage y est un **mur, pas un piège** : ce
qui dépasserait la dernière heure se pose à la dernière heure, durée intacte.

### 2026-10-07 — Deux précisions de forme prises en implémentant

**Décision :** deux choix de signature qui ne se devinent pas et qu'un
refactoring bien intentionné défera :

- **`boxRect` répond en colonnes en travers et en pixels en hauteur**, pas en
  pixels partout. La largeur d'une colonne est celle de la surface — la
  feuille de style à l'écran, le papier à l'impression — et la grille CSS la
  résout déjà toute seule ; rendre des pixels horizontaux forcerait chaque
  peintre à mesurer ce que sa propre grille sait, et à positionner les boîtes
  en absolu. La verticale est l'inverse : les minutes ne disent rien à un
  moteur de mise en page, et la multiplication par l'échelle est celle qu'aucune
  surface ne peut éviter.
- **La mémoire de mode reçoit son stockage en argument** (`ModeMemory`, deux
  méthodes) au lieu d'importer celui du kernel. `kernel/src/storage.ts` est
  typé contre le DOM (`Storage`, `globalThis.localStorage`) et `mode.ts` est
  compilé sous le projet **sans DOM**, pour que la règle de précédence de
  l'ouverture reste de l'arithmétique qu'un test pilote avec une `Map`. Le
  shell lui passe les `lsGet`/`lsSet` du kernel, qui ont déjà cette forme — y
  compris la partie qui compte : ils dégradent vers « non défini » au lieu de
  lever, ce qui est pourquoi une valeur absente doit **signifier** le mode
  lecture.

**Portée :** `picasso/src/board/hit.ts` (`BoxRect`), `picasso/src/mode.ts`
(`ModeMemory`), `picasso/src/main.ts` (qui fournit les deux).

### 2026-10-07 — ←/→ : à égalité, l'activité qui COMMENCE le plus près

**Décision :** ← et → prennent dans la colonne voisine la boîte dont le span
est le plus proche dans le temps du début de l'activité de départ ; **à
égalité, celle qui commence le plus près**, et non la plus ancienne. Les
intervalles sont semi-ouverts comme partout ailleurs dans le modèle : une
activité qui se **termine** à 15:30 n'occupe pas 15:30 et ne la couvre donc
pas.
**Pourquoi :** l'égalité à zéro n'est pas le cas rare, c'est le cas courant —
toute activité qui touche l'instant de départ en est à zéro minute, comme
toute activité qui le couvre, si longue soit-elle. Départager par « la plus
ancienne » choisissait alors la plus reculée plutôt que celle à la même
heure : depuis un goûter de 15:30, → tombait sur un grand jeu de 13:30–15:30,
puis sur plus tôt encore. La sélection descendait en diagonale à travers
l'après-midi. Les flèches doivent atteindre « l'activité à la même heure sur
la Track voisine » ; c'est donc la proximité des débuts qui tranche, et la
plus ancienne ne gagne que si elle est réellement la plus proche.
**Ce que ça renverse :** la décision 43 du journal de conception
(`.scratch/picasso-editing-foundation/notes.md`), « chevauchement d'abord, à
égalité la plus ancienne ». Elle avait été implémentée à la lettre ; c'est la
règle qui était fausse, constatée au clavier et pas au raisonnement.
**Portée :** `picasso/src/board/navigate.ts` (`distanceTo`, `nearer`),
`picasso/tests/selection.test.ts` (le test de non-régression échoue avec
l'ancienne règle).

### 2026-10-07 — Le défilement pendant un glisser est borné par les limites relevées à la prise

**Décision :** jusqu'où le tableau peut défiler fait partie de ce qu'on mesure
**une fois**, à la prise, au même titre que ses origines. Chaque pas du
défilement automatique est rogné à la place qui reste.
**Pourquoi :** le clone qui suit la main est un descendant **transformé** du
conteneur défilant, et une boîte transformée compte dans la zone de
débordement défilable. Tiré vers le bas, il rend le tableau plus haut que le
camp, plus vite que le défilement ne l'absorbe : une limite remesurée à chaque
image recule indéfiniment, le tableau défile sans fin au-delà de son dernier
Jour, et revient d'un coup à sa vraie fin quand le lâcher retire le clone.
C'est le même principe que la décision précédente sur les mesures : ce qui est
relevé à la prise reste valable pour toute la durée du geste, et le remesurer
en cours de route est précisément ce qui donne une mauvaise réponse.
**Portée :** `picasso/src/drag.ts` (`ScrollRoom`, `autoscrollBy`, `within`),
`picasso/src/main.ts` (`maxLeft`/`maxTop` de `Grab`, `roomOf`),
`picasso/tests/autoscroll.test.ts`.

### 2026-10-07 — La sélection est ramenée à l'écran quand elle en sort

**Décision :** après tout changement qui n'est pas un geste en cours, la boîte
sélectionnée est ramenée dans la vue au plus court (`nearest`), **l'axe des
heures et l'en-tête déduits** : ils sont `sticky` et se posent sur les bords
haut et gauche du conteneur, si bien qu'une boîte amenée à ras de ces bords
arrive dessous et ne montre plus que sa bordure — vers le bas et la droite
rien ne gêne, vers le haut et la gauche l'erreur valait exactement la largeur
de l'axe et la hauteur de l'en-tête. C'est dit en `scroll-margin`, le mot du
navigateur pour « le bord utile de cette boîte n'est pas son vrai bord ».
**Pourquoi :** un camp est bien plus large qu'un écran et la grille plus haute
que la plupart des fenêtres. Une flèche peut donc sélectionner — et `D`+flèche
**déplacer** — une activité que personne ne voit : on édite à l'aveugle. Appelé
sur tout changement plutôt que sur les seules touches, parce qu'une boîte déjà
visible est déjà « au plus près » : un clic, qui porte par définition sur
quelque chose de visible, ne fait rien défiler. Jamais pendant un geste : la
main fait alors autorité sur la position du tableau.
**Portée :** `picasso/src/main.ts` (`reveal`, appelé des deux branches de
`render`).

### 2026-10-07 — Un Jour n'a pas la largeur du Jour d'à côté : une bande se mesure en centres

**Décision :** le Jour où atterrit une activité commune tirée à la main est
celui dont le **centre** est le plus proche de l'endroit où le centre de la
bande est arrivé — et non le résultat d'une division de la distance parcourue
par « la largeur d'un Jour ».
**Pourquoi :** les Jours n'ont pas tous la même largeur, un Jour qui masque une
Track étant plus étroit que ses voisins. Diviser par une largeur unique
revenait à mesurer tous les Jours traversés avec la règle du Jour **de
départ**, et l'erreur s'accumulait à chaque Jour franchi : depuis un Jour de
trois colonnes, quatre colonnes vers la droite tombaient sur le Jour 2 alors
que la main était déjà au-dessus du Jour 3. Ce qui se déplace avec la main,
c'est le centre de la bande ; à largeurs égales la règle des centres donne
exactement ce que donnait l'arrondi, à largeurs inégales elle donne ce que
l'arrondi approchait. Un Jour sans colonne n'est pas candidat (une bande n'y
serait dessinée nulle part) et, n'ayant pas de largeur, ne décale pas les
suivants.
**Portée :** `picasso/src/drag.ts` (`dayAcross`, qui remplace
`dayWithColumns` ; le champ `fromSpan` du geste disparaît avec elle),
`picasso/tests/drag.test.ts`.

### 2026-10-07 — `lostpointercapture` abandonne le geste, et `letGo` vide la prise avant de relâcher

**Décision :** la perte de la capture du pointeur annule le geste, comme
`pointercancel`, Échap et la perte de focus. `letGo` met la prise à `null`
**avant** de relâcher la capture.
**Pourquoi :** la capture peut être révoquée sans qu'aucun `pointercancel` ne
soit envoyé — l'élément quitte le document, le navigateur décide que le geste
n'est plus le nôtre. La main n'est alors plus entendue et le glisser ne peut
plus être terminé : le laisser à moitié tenu est pire que l'abandonner. Un
lâcher normal passe aussi par là, puisque relâcher la capture est ce qui le
termine ; l'ordre dans `letGo` fait que l'écouteur n'y trouve plus rien à
abandonner, et cette garantie tient à l'ordre du code et non à celui de la
file d'événements. Les deux documents décrivaient déjà cet écouteur ; il
n'existait pas.
**Portée :** `picasso/src/main.ts` (l'écouteur, l'ordre dans `letGo`).

### 2026-10-18 — La tranche « créer, supprimer, redimensionner, étendre, sélectionner » : ce qui est tranché, et où le chercher

**Décision :** la tranche est écrite (branche `editor/create-resize-select`,
neuf tickets, `.scratch/picasso-create-resize-select/`). Les entrées qui
suivent, toutes de cette date, consignent ce qu'elle a tranché et qu'une
session ultérieure pourrait défaire de bonne foi. Les numéros entre
parenthèses renvoient à `notes.md` de cette tranche (81–139) ou, en dessous
de 81, à celui de la fondation.
**Pourquoi :** la fondation avait livré son journal en dernier ticket ; cette
tranche a pris en route une quarantaine de décisions que ses tickets
n'avaient pas prévues, et certaines étaient dans un fil de commentaires de
ticket, une seule (le ticket 04) nulle part. Une décision introuvable est une
décision qu'on reprend autrement.
**Portée :** lecture seule — c'est un sommaire. Chaque entrée dit ce qu'elle
renverse quand elle renverse quelque chose.

### 2026-10-18 — Un geste a un SUJET, et l'aperçu est une union sur la même étiquette

**Décision :** `beginGesture(doc, layout, subject, metrics, at)` prend un
`GestureSubject` — `{ kind: 'move'; ids }`, `'resize-start' | 'resize-end'`
avec un `id`, `'span'` avec un `id` **et un `side`**, `'create'` avec le
`spot` pressé, `'lasso'` sans rien — et `GesturePreview` est une union sur la
même étiquette. Il y a un seul geste en vol, un seul `pointerAt`, un seul
`commitGesture`, un seul `cancelGesture`. La table `ANSWERS` de `drag.ts` est
**à la fois** la barrière et l'implémentation : activer un genre, c'est écrire
sa réponse (110).
**Pourquoi :** trois des cinq gestes n'ont pas d'activité à la prise
(création, lasso) ou en ont plusieurs (un bloc). Trois points d'entrée
auraient recopié trois fois le seuil, les métriques lues une fois et la
ré-entrée du défilement ; `activityId: string | null` plus un `ids` optionnel
oblige chaque lecteur à deviner quels champs ce genre-ci honore. Quant à la
table unique : une liste de genres permis à côté d'un `switch` qui les
implémente vieillit sans que le compilateur le voie, et l'échec est le pire
possible — le genre laissé passer *commence* un geste (la capture du pointeur
est prise, `preventDefault` appelé), la boîte colle à la main, rien n'est
peint, le lâcher est jeté. Trouvé en revue ; la première version avait les
deux séparés.
**Portée :** `picasso/src/drag.ts`, `picasso/src/store.ts`. Une tête et une
ancre ne sont gardées que tant qu'elles nomment quelque chose de sélectionné
(111), parce qu'un geste peut commencer sur une activité que la sélection ne
contient pas.

### 2026-10-18 — Une activité sans nom stocke `label: ''`, et le peintre ne dessine rien

**Décision :** une activité qu'on vient de créer est écrite avec le libellé
vide. Le peintre n'affiche **rien** à la place : la boîte est là, sans texte.
**Pourquoi :** un libellé de remplacement traduit mettrait « Activité » dans
le fichier d'un lecteur français et « New activity » dans celui d'un
anglophone ; or la langue de l'interface n'entre jamais dans le format
(`PLATFORM.md` §3). Le validateur autorisait déjà la chaîne vide ; cela coûte
une branche dans le peintre et une ligne dans `format.md`. Provisoire dans
l'esprit : dès que l'éditeur en ligne existe, une activité créée est nommée
dans la seconde, et le libellé vide est ce à partir de quoi on la nomme (89,
82).
**Portée :** `picasso/src/board/paint.ts`, `docs/format.md` (colonne `label`).

### 2026-10-18 — Le toucher qui sélectionne saisit : le côté redimensionne, ailleurs déplace — d'un seul geste

**Décision :** presser le bord d'une activité qui n'était pas sélectionnée la
sélectionne **et** commence le geste si la main continue : un mouvement, pas
deux. Le côté d'une boîte veut dire redimensionner, partout ailleurs
déplacer (87). Un toucher de poignée qui ne franchit jamais les 8 px est un
simple clic : il sélectionne et ne fait rien d'autre (93). Échap abandonne le
**geste**, jamais la sélection : le toucher avait sélectionné.
**Pourquoi :** c'est ce que faisait le prototype, et ce pour quoi la géométrie
des poignées (78) a été mesurée. Remettre la sélection d'avant sur Échap la
ferait tantôt disparaître, tantôt non, selon que la boîte était déjà
sélectionnée — ce que personne ne peut prédire en plein glisser.
**Portée :** `picasso/src/main.ts` (le gestionnaire `pointerdown`),
`picasso/src/store.ts`.

### 2026-10-18 — Les poignées sont des éléments, ne se voient jamais, et les côtés gagnent les coins

**Décision :** quatre poignées par boîte en mode édition, **éléments réels**
débordant de 3 px, d'épaisseur `3px + min(12px, 30%)` en haut et en bas et
`3px + min(14px, 25%)` sur les côtés, **invisibles dans tous les états** :
elles servent au test de survol et au curseur (`ns-resize`, `ew-resize`), qui
est la vraie annonce (101). La boîte ne rogne plus son propre contenu — un
élément intérieur le fait — donc le texte est rogné à la boîte de contenu et
non plus à celle de remplissage (122). Les côtés sont peints **en dernier** et
gagnent les coins (116).
**Pourquoi :** viser le bord visible manque d'un pixel ou deux *vers
l'extérieur* ; des poignées calculées depuis le rectangle faisaient d'un
redimensionnement une désélection (78). Une marque permanente sur la boîte
sélectionnée concurrencerait l'anneau et la lueur sur lesquels la fondation a
passé une révision (15). Côtés en dernier, parce que pour une activité d'un
seul pas (18 px) ils gardent toute leur hauteur au lieu de 7 px sur 18 ; le
prix, 14 px à chaque bout d'une poignée haute ou basse large d'une colonne,
est pris là où le prototype n'avait jamais échoué (au milieu d'un bord, pas
dans un coin). Une boîte qu'on redimensionne montre `ns-resize`, non
`grabbing` : elle n'est portée nulle part (121).
**Portée :** `picasso/src/board/paint.ts` (`paintHandles`),
`picasso/src/style.css`.

### 2026-10-18 — Un redimensionnement ne se retourne jamais, et le mur est visible

**Décision :** un bord bouge, l'autre est fixe, et celui qui bouge s'arrête
**un pas** avant lui — jamais zéro, jamais inversé (23, 95). Les heures de la
grille sont un mur, et ici l'arrêt se *voit* : la fin s'arrête à la dernière
heure et le début ne bouge pas, là où un déplacement glisse l'activité entière
en gardant sa durée. Le plancher d'un pas l'emporte sur le mur : une activité
qui dépasse déjà la dernière heure (fichier écrit à la main) garde un pas à
voir. `landEdge` rend un `Landing` complet (118), passe par `resizeActivity`
(117) et laisse le curseur où il était (120) ; `E`+↑/↓ prennent `'up' |
'down'`, non un `WalkDirection` (119).
**Pourquoi :** un retournement ferait que `E`+↑ veut dire « raccourcir »
jusqu'au moment où il veut brusquement dire « allonger vers le haut ». Le
clavier avance d'un pas là où le pointeur arrondit, d'où l'arithmétique du
mur ici et celle de l'arrondi chez l'appelant (91, 102) : la souris et `E`
produisent le même document, et un test le prouve.
**Portée :** `picasso/src/board/landing.ts` (`landEdge`),
`picasso/src/store.ts` (`resizeSelection`).

### 2026-10-18 — L'extension au jour entier lit le VOYAGE, bascule à 0,3 de colonne et rétrograde sous le pointeur

**Décision :** tirer un bord latéral vers l'extérieur rend l'activité
commune sur tout son Jour ; tirer le bord d'une bande vers l'intérieur la
remet sur **la Track sous le pointeur**, en direct. Il n'y a pas d'entre-deux
(28). La lecture est le **voyage depuis la prise, en largeurs de colonne**
(`SPAN_FLIP_COLUMNS = 0.3`, `drag.ts`), comme tout geste (69, 96) ; en deçà,
l'aperçu est l'activité inchangée — le geste est honnête sur le fait de ne pas
avoir décidé. Choix de ce ticket (04, qui ne s'était pas consigné) :
- le sujet `'span'` porte le **côté** saisi : « vers l'extérieur » est vers la
  gauche depuis le bord gauche et vers la droite depuis le bord droit ;
- un tirage **dans le mauvais sens pour l'activité** — vers l'intérieur sur
  une activité de Track, vers l'extérieur sur une bande — ne décide rien ;
- la colonne de la rétrogradation est `floor((prise.x + dx) / colWidth)`,
  **serrée aux colonnes du Jour de l'activité** (`landOnTrack`) : relâché hors
  du Jour, elle tombe sur la Track visible la plus proche, car le Jour est
  fixé par l'activité et seule la Track est choisie ;
- une Track masquée n'est jamais une cible (27) — c'est une colonne du board
  qu'on choisit, pas un identifiant ;
- une activité promue prend la largeur du Jour où elle est, plus étroite sur
  un Jour qui masque une Track (79) ;
- un basculement qui ne change rien n'est pas une entrée d'annulation ; le
  pointeur et `E` passent par la même fonction du store (`span`).
**Pourquoi :** c'est le deuxième endroit où la position absolue est la bonne
question (le premier est la colonne pressée d'une création) : le chef choisit
*quelle patrouille* reçoit l'activité. Partout ailleurs la cible vient du
voyage, ce qui permet de saisir la poignée n'importe où.
**Portée :** `picasso/src/drag.ts` (`spanPreview`),
`picasso/src/board/landing.ts` (`landWholeDay`, `landOnTrack`),
`picasso/src/store.ts` (`spanSelection`, `span`).

### 2026-10-18 — `E`+← n'a pas de mémoire à elle : le curseur de colonne EST « la Track où l'on était »

**Décision :** `E`+← rétrograde sur `cursor.trackId` ; si le Jour de
l'activité ne montre pas cette Track, sur la première Track visible du Jour.
`E`+→ promeut. Aucun champ « dernière Track » n'est ajouté (97). La
rétrogradation au pointeur pose le curseur sur la Track d'arrivée, et une
promotion le laisse sur la Track du lecteur, si bien que `E`+→ puis `E`+←
revient là où le clic avait eu lieu.
**Pourquoi :** 47 (« la Track où elle était ») et 44b (le curseur de colonne)
disaient la même chose deux fois ; un clic sur une bande sous 2B laisse le
curseur sur 2B, et `E`+← la remet sur 2B. Une seule mémoire plutôt que deux
qui dérivent. `E` ne fait rien quand plusieurs activités sont sélectionnées :
une touche ne choisit pas arbitrairement l'une d'elles, ni ne replie une
sélection qu'on a assemblée (11, 104). Quand `E` est tenue, ←/→ retombent sur
la marche du board si l'éditeur ne prend pas la touche : une touche refusée
reste au board.
**Portée :** `picasso/src/store.ts`, `picasso/src/main.ts` (gestionnaire de
touches).

### 2026-10-18 — Créer : la colonne est celle du toucher, pleine largeur aux CENTRES, et rien n'est hérité

**Décision :** un glisser sur la grille vide tire une activité neuve sur la
colonne **pressée** et nulle part ailleurs (100) ; le lâcher n'est jamais lu
pour la colonne. La seule lecture horizontale est le basculement binaire :
un glisser qui a atteint les **centres** de la première et de la dernière
colonne visibles du Jour crée une activité **commune** (103). Un Jour à une
seule Track n'en crée jamais par glisser. Une activité créée n'hérite de
rien — ni Catégorie, ni Responsable, ni Équipe, par aucun chemin (105) — et
arrive nue, **sélectionnée**, avec le curseur sur sa colonne (90).
Les cas limites, tranchés au ticket 05 :
- `landBetween` aimante, là où `landActivity` et `landEdge` ne le font pas
  (123) ; la fin de la grille **raccourcit** une création, au pas près, jamais
  ne la refuse (124, 19) ;
- `N` **est** refusée si ce qu'elle suit finit sur la dernière ligne (125) ;
  `N` après une commune fait une commune (126) ;
- une création pleine largeur doit partir d'une colonne de bord du Jour — la
  conséquence de l'intervalle ancré au toucher, pas un choix (127).
**Pourquoi :** une main qui tire vers le bas sur trois cents pixels dérive de
côté sans le vouloir, et lire le lâcher mettrait l'activité chez la patrouille
voisine. Les centres reprennent la règle qui dit ce qu'une bande couvre ;
bord à bord demanderait d'atteindre une frontière qu'on ne voit pas. Sur un
Jour à une Track, une bande et une activité de Track se dessinent à
l'identique : un geste dont l'effet ne se voit pas est la plainte de 59.
Hériter la Catégorie de l'activité suivie est tentant et c'est ce qui
mordrait : `N` après un repas ferait une boîte couleur repas, alors que tant
que l'éditeur en ligne n'existe pas la couleur est tout ce qu'elle dit — elle
ne doit pas dire quelque chose de faux. À revoir quand `N` saura nommer.
**Portée :** `picasso/src/drag.ts` (`createPreview`, `spansDay`),
`picasso/src/board/landing.ts` (`landBetween`), `picasso/src/store.ts`
(`createAt`, `createAfterSelection`).

### 2026-10-18 — Supprimer : le voisin d'avant reste sélectionné, et un Suppr n'ôte jamais le curseur

**Décision :** `removeActivity(doc, ids)` — nom singulier, argument pluriel,
une seule passe (86) ; une suppression multiple est **une** entrée d'annulation
(6). Après, la sélection est l'activité **précédente** dans la colonne du
curseur, à défaut la suivante, et le curseur reste (99). Le « voisin du plus
bas » est le voisin du **plus haut** des supprimés dans l'ordre de marche
(112) ; si aucun supprimé n'est dans la colonne du curseur, la sélection se
vide (113). `Suppr` et `Retour arrière` suppriment tous deux, sans demander
(52) ; les graphies Ctrl, ⌘ et Alt sont refusées (Alt+Retour arrière est
« page précédente », Ctrl+Retour arrière efface un mot), Maj ne l'est pas, et
la répétition de touche est permise : chaque répétition est une entrée (115).
`deleteSelection` rend faux quand il n'y avait rien à supprimer, pour que
le shell ne fasse pas `preventDefault` (114).
**Ce que ça renverse (amendement de Julien après coup, 136) :** « le curseur
reste » ne tenait pas sa promesse quand la colonne se vidait : sans rien de
sélectionné les flèches appartiennent au board (règle de la fondation), donc
le curseur survivait sans que rien puisse en partir. Une suppression qui vide
sa colonne se replie désormais sur **la colonne la plus proche à gauche qui a
encore quelque chose** — par la marche ← du board elle-même, pour que
suppression et flèche ne divergent jamais —, et le survivant apporte sa
colonne ; rien à gauche, le curseur part aussi. À gauche et non à droite parce
qu'on élague une Track vers la gauche comme vers le haut.
**Pourquoi :** supprimer ne doit pas coûter le clavier : cliquer de nouveau
une activité pour continuer est exactement le flux pour lequel la tranche
existe. L'annulation est le filet.
**Portée :** `picasso/src/model/mutations.ts` (`removeActivity`),
`picasso/src/store.ts` (`deleteSelection`, `neighbourOf`).

### 2026-10-18 — La sélection porte une tête et une ancre, et chaque geste de sélection dit ce qu'il laisse

**Décision :** `Selection` porte `ids`, `cursor`, `anchorId` (où une plage
commence : le dernier clic simple ou la dernière marche) et `headId` (la
dernière activité choisie : ce vers quoi une flèche nue replie, ce que
Maj+↑/↓ déplace) (106–108). `ids` reste la vérité : un ensemble assemblé au
Ctrl-clic n'est pas une plage.
- Une **plage** (Maj-clic) est verticale, dans la colonne cliquée, **bandes
  exclues** (13) ; une plage impossible — autre colonne, bande, pas d'ancre —
  est un clic simple et pose l'ancre (14, 132). `ids` y est dans l'ordre du
  board, si bien qu'une plage montée et la même descendue sont une seule
  sélection (133) ; en ordre de clic pour un ensemble au Ctrl-clic.
- Maj+↑/↓ déplace la **tête** : `Maj+↓↓↑` laisse deux sélectionnées (107).
  Maj+←/→ est une ←/→ simple (109). Maj+↓ enjambe une bande (109) et, depuis
  une bande, descend d'un cran en ne sélectionnant qu'une activité (134).
- Une flèche nue replie une multi-sélection sur la tête, **même sans nulle
  part où aller** : la moitié honorable est honorée (131).
- Un clic modifié qui ne trouve aucune activité est un **raté** et garde la
  sélection (128) ; Ctrl+Maj est lu comme Ctrl (129) ; ôter la tête au
  Ctrl-clic laisse tête et ancre sans nom, et une flèche part alors de
  `ids[0]` (130).
- `D`+Maj+flèche est laissé au navigateur : Maj n'est pas une seconde
  graphie de `D` (135).
**Pourquoi :** la sélection est locale au lecteur et ne devient jamais une
donnée du document (10) — ce qui est aussi la raison pour laquelle aucun geste
de sélection ne pousse d'entrée d'annulation.
**Portée :** `picasso/src/store.ts` (`clickBoard`, `walk`, `rangeTo`),
`picasso/src/board/navigate.ts`.

### 2026-10-18 — Le lasso prend ce qu'il TOUCHE, s'ajoute, inclut les bandes, et ne pousse pas d'annulation

**Décision :** `hitRect` (`board/hit.ts`) transforme un rectangle de l'espace
du contenu en la liste des activités dont les boîtes le touchent, **à l'égal
de** ce que dessine le peintre ; il se teste sous node, par le geste (92).
Le lasso prend ce qu'il **touche** (un bord commun compte), **s'ajoute** à la
sélection, inclut les **bandes** qu'il croise, et son lâcher ne pousse
**aucune** entrée d'annulation (92b, 10). La tête est la touchée la plus
proche du point de lâcher (distance au rectangle de la boîte, zéro à
l'intérieur) ; le curseur est la colonne du lâcher ; l'ancre est conservée si
elle est encore sélectionnée, sinon la tête. Un lasso qui ne touche rien ne
change **rien**, curseur compris. Les anneaux se posent en direct pendant le
balayage (des classes sur des boîtes déjà là : pas de repeint, la capture
survit) et `letGo` les remet à ce que dit le store, si bien qu'Échap ne laisse
rien. Les activités sur une Track masquée ne peuvent pas être lassotées : ce ne
sont pas des boîtes du layout.
**Pourquoi :** l'inclusion stricte échoue précisément sur les activités pour
lesquelles un lasso existe — les longues, qu'on ne peut pas entourer sur un
board défilé. Additif parce que c'est Maj, et que « ces trois-là, puis
Maj-lasso ces deux-là » serait sinon impossible. Les bandes dedans, parce que
l'exclusion de 13 concerne une *plage*, bloc vertical cohérent, quand un
lasso est spatial et qu'une bande qu'il croise est spatialement là. La
géométrie compare au rectangle de `boxRect` sans la gouttière que la feuille
de style rogne : y lire du CSS mettrait du CSS dans de la géométrie pure.
**Portée :** `picasso/src/board/hit.ts` (`hitRect`, `nearestBox`),
`picasso/src/drag.ts` (`lassoPreview`), `picasso/src/store.ts` (`lassoed`).

### 2026-10-18 — Un bloc se déplace d'un tenant : `landGroup` remplace `landActivity`, et le bloc s'arrête tout entier

**Décision :** `landGroup` (`board/landing.ts`) est l'arithmétique de pose
d'un bloc d'activités — **et celle d'une seule**, un bloc d'une activité —,
servie à l'identique par le pointeur et par `D`+flèche. Elle **remplace**
`landActivity` et `clampStart` au lieu de s'ajouter à eux (24, 91). Chaque
membre bouge du même temps et, sur une Track, du même nombre de colonnes ; si
un membre franchissait la dernière heure ou la dernière colonne du board,
**tout le bloc s'arrête**. Un bloc plus haut que la grille garde sa forme et
se place en haut.
- Le décalage de temps est celui de **la boîte saisie** (`snapToStep` de son
  début plus le voyage), appliqué à tous : une minute hors-pas d'un membre
  garde sa place relative. Pour une seule activité, c'est exactement
  l'arithmétique d'avant.
- Un bloc qui contient une **bande** fait avancer ses activités de Track par
  colonnes et sa bande par Jours, chacune par sa règle (72) : elles peuvent se
  séparer (déplacé d'une colonne, la bande reste). Seules les membres de Track
  bornent les colonnes ; le temps borne tout le monde. Un bloc qui traverse un
  Jour garde sa forme **en colonnes**, non en Tracks, et une Track masquée est
  sautée puisqu'elle n'est pas une colonne.
- `D`+flèche porte **toute la sélection**, menée par la tête, la laisse
  sélectionnée, avec tête et ancre où elles étaient. Elle repliait avant sur
  la tête.
- Appuyer **dans** une sélection la garde pour le glisser ; un clic qui ne
  bouge jamais la replie, à la relâche, sur l'activité pressée (94) — sinon un
  clic simple sur un membre, que le ticket 06 fait replier, ne le ferait plus.
**Pourquoi :** une seule arithmétique pour une et pour plusieurs, c'est ce qui
empêche le pointeur et le clavier de se contredire sur l'endroit où finit la
grille, et un clamp membre par membre déformerait le bloc en silence — la
pire modification qu'on puisse faire sans l'avoir demandée.
**Portée :** `picasso/src/board/landing.ts`, `picasso/src/drag.ts`
(`movePreview`), `picasso/src/store.ts` (`moveSelection`). Deux tests de
`multi-selection.test.ts` énonçaient le comportement d'avant (« un
déplacement de groupe est le ticket 08 ») et ont été réécrits.

### 2026-10-18 — Ctrl-glisser copie : l'original reste plein, le clone EST la copie

**Décision :** déposer avec Ctrl tenu **crée** des copies à la place des
atterrissages, et les originaux ne bougent pas (20, 75). `copyActivity`
(modèle) copie tout ce que porte l'activité — libellé, Catégorie,
Responsable, Équipe, et ce qu'elle portera plus tard — sous un **identifiant
neuf**, ajoutée en queue, avec le placement validé comme pour un déplacement.
Les copies arrivent **sélectionnées**, tête sur la copie de la tête, ancre
avec elle, curseur sur sa colonne (90) ; les originaux ne le sont plus. Le
tout est **une** entrée d'annulation, qui rend la sélection d'avant. Une copie
déposée exactement sur son original ne fait rien, et si c'est vrai de tous les
membres ce n'est pas une édition.
- Le modificateur est lu **en direct** : le lâcher décide, il peut changer en
  plein glisser sans que la main bouge (`keyed` rejoue l'aperçu), et le
  `pointerup` ré-énonce le dernier point avec son propre `ctrlKey`. ⌘ compte
  comme Ctrl ; une touche `C` tenue **est** Ctrl pour le glisser. Ctrl ne
  veut rien dire pendant un redimensionnement ou une extension (ils ne le
  lisent pas).
- Pendant qu'on copie, l'original reste à pleine force (`board-box-carried`
  basculée, non ajoutée) et la ligne d'état dit « Copie » et combien ; elle le
  dit aussi pour un bloc.
**Pourquoi :** la première construction du prototype déplaçait l'original et
laissait la copie derrière, ce qui se lisait exactement à l'envers. Empiler
une copie identique sur son original n'est jamais ce qu'a voulu une main qui
est partie et revenue. Copier champ par champ à la main aurait perdu le
prochain champ ajouté à une activité.
**Portée :** `picasso/src/model/mutations.ts` (`copyActivity`),
`picasso/src/store.ts` (`copied`), `picasso/src/main.ts` (`copying`,
`COPY_KEYS`, `keyed`).

### 2026-10-18 — La main décide, pas le toucher : Ctrl, Maj et `C` attendent de savoir si la main voyage

**Décision :** un toucher ne décide rien de la sélection là où la main peut
encore en faire un glisser. Un **Ctrl-toucher** sur le corps d'une boîte est
un basculement (la main reste) *ou* une copie par glisser (elle voyage) ; un
**Maj-toucher**, *n'importe où*, y compris sur une activité, est un clic de
plage (la main reste) *ou* un lasso (elle voyage). Le clic est **tenu** par
l'adaptateur (`Grab.deferred`) et fait au relâchement si la main n'a jamais
franchi le seuil. Un Ctrl-glisser depuis une activité **sélectionnée** copie
toute la sélection ; depuis une **non sélectionnée**, il copie celle-là
seule, et la copie arrivant sélectionnée lâche la sélection d'avant. Ctrl+Maj
reste Ctrl (129). Un Ctrl-toucher sur une **poignée** ne change pas : il
bascule tout de suite, et celui qui a ôté l'activité ne commence pas de
redimensionnement — Ctrl ne veut rien dire pour un redimensionnement.
**Ce que ça renverse :** (1) la règle du ticket 08 dans sa première
construction, « un Ctrl-toucher qui *ôte* une activité ne commence aucun
geste », qui rendait impossible de copier par glisser une activité déjà
sélectionnée ; (2) la lecture de 12 et 92b selon laquelle un Maj-toucher sur
une boîte est un clic de plage et le lasso est réservé à la grille vide ;
(3) l'« exception » de 94, où Ctrl sur une non sélectionnée l'*ajoutait*
avant de glisser le bloc agrandi. Décidé par Julien après avoir essayé : on
distingue un clic d'un glisser, et on s'attend à ce que Ctrl-glisser depuis
une activité non sélectionnée la sélectionne seule et la copie.
**Pourquoi :** Ctrl est à la fois le modificateur de sélection et celui de
copie ; décider au toucher force un choix que seule la main sait faire. La
règle est la même partout : *le toucher n'engage rien que la main n'ait
confirmé en voyageant*.
**Portée :** `picasso/src/main.ts` (le gestionnaire `pointerdown`,
`deferred`, `copying`), `.scratch/picasso-create-resize-select/notes.md`
(137–139).

### 2026-10-18 — L'aperçu ne montre toujours pas la demi-largeur des couloirs : lacune connue

**Décision :** l'aperçu reste un contour unique par atterrissage. Déposer
dans un intervalle déjà occupé divise la largeur des deux boîtes pour tout le
paquet qui se chevauche — une activité que le chef n'a pas touchée change de
largeur — et le chef ne le découvre qu'au dépôt (73, 88).
**Pourquoi :** le montrer demanderait de rejouer `layoutBoard` sur le
document hypothétique à chaque mouvement de pointeur et de contourer des
boîtes que le geste ne déplace pas. Le contour a été choisi (74) comme un
*indice* honnête de l'endroit où la chose se pose, non comme un rendu du
résultat, et Julien trouve le comportement actuel commode à l'usage. Peu cher
à revoir, précisément parce que l'aperçu est une description et non du
balisage.
**Portée :** `picasso/src/drag.ts`.

### 2026-10-18 — Ce qui n'est PAS fait, écrit pour que ce ne soit pas redécouvert comme un bug

**Décision :** quatre lacunes assumées, plus une dette de vérification.
- **L'extension au jour entier n'a pas d'indice** (83) : tant que le menu
  contextuel n'existe pas, le curseur `ew-resize` sur la poignée latérale en
  est la seule trace. Pas de menu dans cette tranche (83, 58) : un menu
  réservé à la grille, greffé ici, est ce contre quoi 54 met en garde.
- **`N` sème des boîtes sans nom** (82, 89) : tant que l'éditeur en ligne
  n'existe pas, les nommer se fait dans le fichier Excel — ou à la tranche
  suivante.
- **L'aperçu ne montre pas la demi-largeur des couloirs** (73, 88), voir
  l'entrée ci-dessus.
- **`main.ts` grossit** : l'adaptateur n'a volontairement pas de couture de
  test, l'arithmétique est toute dans des modules purs et testés, et la
  vérification de l'adaptateur est le navigateur. Il est la limite de ce qu'on
  sait de cette tranche.
- **Créer un *Jour* n'est pas là** (84) : le Jour fantôme gris de 34 est un
  changement de mise en page sous l'invariant d'ajout seul de 35, pas un
  geste ; il rejoindra le marqueur de Track masquée et les indices de dépôt
  dans une tranche d'« affordances du mode édition ».
**Dette de vérification :** les tickets 02 à 08 sont tous « faits sauf la
passe navigateur » ; la case de chacun dit ce qui reste à essayer à la main.
Les tests couvrent tout ce que le store décrit, aucun ne couvre ce que fait
l'adaptateur.
**Portée :** à lire en premier par la prochaine tranche.

### 2026-10-18 — La dette de vérification de la tranche est soldée

**Décision :** les passes navigateur des tickets 02 à 08 ont été faites à la
main par Julien le 2026-10-18 : tout ce que ces tickets énumèrent a été essayé
et fonctionne.
**Pourquoi :** l'entrée « Ce qui n'est PAS fait », écrite le même jour, listait
cette vérification comme une dette ; elle ne l'est plus, et une entrée du
journal ne s'édite pas. Le reste de cette entrée — les lacunes assumées —
tient toujours.
**Portée :** `.scratch/picasso-create-resize-select/issues/` (statuts et cases),
`CLAUDE.md`. Un changement de l'adaptateur (`main.ts`) demande toujours la même
vérification : il n'a pas de couture de test.

### 2026-10-18 — Une seule chronologie : la sauvegarde de secours *est* la dernière version

**Décision :** il n'y a plus de magasin « récupération » à côté d'un magasin
« versions » dans `kernel/src/autosave.ts` : une seule chronologie par `docId`,
dont l'entrée la plus récente est la **tête vivante**. Tant que du travail n'est
pas enregistré, elle est réécrite environ deux secondes après le dernier
changement (et aussitôt quand la page se cache) ; elle se fige en version
ordinaire à l'enregistrement, ou après dix minutes d'édition, et le changement
suivant en ouvre une autre. Rien n'est écrit tant que le document est propre.
**Pourquoi :** une sauvegarde de secours et une version sont la même chose ;
deux magasins donnaient deux réponses à « qu'ai-je perdu ? » et obligeaient à
décider laquelle croire. La tête vivante est ce qui fait qu'un plantage coûte
des secondes et non un après-midi (notes 65 de la fondation), sans qu'une
version par seconde ne remplisse l'historique.
**Portée :** `picasso/src/history.ts` (le contrôleur, pur : stockage et horloge
injectés), `kernel/src/autosave.ts`, `picasso/src/main.ts` (l'adaptateur :
bandeau, panneau, minuteries).

### 2026-10-18 — Le noyau est modifié directement : la règle de compatibilité est suspendue pour cette tranche

**Décision :** `kernel/src/autosave.ts` a changé de forme sans couche de
compatibilité, sans migration et sans politique injectée : le magasin
« récupération » et son API ont disparu, `PRUNE_DAYS` passe à 35. `DB_VERSION`
reste à 1.
**Pourquoi :** la règle de `CLAUDE.md` (« les changements du noyau restent
rétrocompatibles ») protège les fichiers déjà enregistrés dans le monde. Aucun
fichier Picasso n'a encore été enregistré par une version distribuée : il n'y a
rien à ne pas casser. Cette exception expire à la première distribution ;
après elle, un changement de forme de la base IndexedDB demande une montée de
`DB_VERSION` et une migration.
**Portée :** `kernel/src/autosave.ts`.

### 2026-10-18 — Ce qui décide d'offrir du travail non enregistré : une empreinte du contenu, pas une horloge ni une machine

**Décision :** chaque entrée porte l'empreinte (SHA-256) de son propre
contenu et celle du fichier d'où elle est partie (sa *base*), calculées sur le
planning **sans** `modified`. À l'ouverture :
- la plus récente entrée est partie exactement de ce fichier et en diffère →
  bandeau Restaurer / Écarter ;
- elle est égale au fichier → rien ;
- elle est partie d'un **autre** fichier (quelqu'un l'a enregistré depuis) →
  rien de destructeur : le fichier tel qu'il est devient l'entrée la plus
  récente, de sorte que les deux états sont dans l'historique, et un avis
  d'une ligne n'est affiché que si du travail non enregistré était laissé.
**Pourquoi :** les dossiers partagés sont le cas courant, et offrir de
restaurer un état local périmé par-dessus le fichier d'un collègue efface son
travail sans bruit. Un horodatage ne dit pas si le fichier est celui d'où
partaient mes modifications, et deux machines ne s'accordent pas sur l'heure ;
`savePlanning` réestampille `modified` à chaque enregistrement. Un identifiant
de machine ne le dit pas non plus : la même machine peut avoir enregistré un
autre état. Seul le contenu répond à « ce fichier est-il celui d'où je suis
parti ? ».
**Portée :** `picasso/src/history.ts` (`open`).

### 2026-10-18 — Écarter est une version, restaurer est un pas annulable

**Décision :** *Écarter* ne supprime rien : le fichier tel qu'il est s'inscrit
comme entrée la plus récente, ce qui fait taire le bandeau pour de bon, et le
travail refusé reste dans l'historique. *Restaurer* — depuis le bandeau ou
depuis le panneau — charge l'entrée comme **un seul pas annulable** au-dessus
du document courant (Ctrl+Z revient), non enregistré, et passe en mode
édition. Restaurer depuis le bandeau continue d'écrire dans la même entrée ;
reprendre une *ancienne* version depuis le panneau n'écrit jamais dans elle :
elle reste ce qu'elle était, y compris quand l'état repris est déjà le plus
récent.
**Pourquoi :** aucune des deux issues du bandeau ne doit pouvoir détruire
quoi que ce soit, sans quoi le bandeau est une question piégée. Le cas « reprendre
la version la plus récente puis éditer » aurait réécrit cette version sur
place, la déduplication rendant l'identifiant de l'entrée plus récente comme
s'il était celui d'une tête : un test l'a épinglé.
**Portée :** `picasso/src/history.ts` (`restore`, `take`, `discard`),
`picasso/src/store.ts` (`restoreDoc`).

### 2026-10-18 — Une chronologie qui s'amincit : 5 récentes, 12 jours, 3 semaines

**Décision :** après chaque insertion, une fonction pure garde les 5 entrées
les plus récentes ; parmi les plus anciennes, le dernier état de chaque jour
calendaire local sur 12 jours (aujourd'hui compris) ; parmi les encore plus
anciennes, le dernier état de chaque semaine (lundi–dimanche) sur les 3
semaines qui précèdent la fenêtre quotidienne. Au plus 20 entrées, environ
cinq semaines de portée ; rien ne survit à cette portée, pas même parmi les 5
plus récentes. Un jour ou une semaine sans édition n'a pas d'entrée. Une
version est inscrite à chaque enregistrement réussi (jamais à une annulation
de l'enregistrement) et au plus toutes les dix minutes d'édition continue ; le
contenu identique à l'entrée la plus récente n'est jamais inscrit deux fois.
**Pourquoi :** un état d'avant-hier vaut plus que le dixième état de cet
après-midi. Les semaines sont comptées en semaines calendaires, non par
« semaines éditées » ni par un seuil en jours, parce qu'une fenêtre qui
tombe au milieu d'une semaine donnerait sinon quatre entrées hebdomadaires et
ferait dépasser 20. L'élagage d'âge du noyau (35 jours) reste un filet.
**Portée :** `picasso/src/history.ts` (`retain`, appelée à chaque écriture et
à l'ouverture).

### 2026-10-18 — L'historique reste sur cet ordinateur, jamais dans le fichier, et on peut l'effacer

**Décision :** l'historique vit dans IndexedDB, par navigateur et par machine ;
il n'est jamais écrit dans le fichier `.html`. Les copies d'un même fichier
partagent un `docId` donc un historique — voulu, c'est ce qui les tient en
phase ; un nouvel identifiant pour « enregistrer une copie » attend un flux
d'enregistrement-sous. Un bouton du panneau (« Effacer l'historique et les
données personnelles de cet ordinateur », avec info-bulle et fenêtre
d'avertissement) supprime l'historique de ce planning, et lui seul. La barre
n'affirme « copie conservée dans ce navigateur » que lorsque l'écriture a
réellement abouti. Le panneau flotte au-dessus du planning, à gauche, et se
ferme quand la souris le quitte ou par sa croix.
**Pourquoi :** mettre l'historique dans le fichier le ferait grossir à chaque
enregistrement et ferait voyager d'anciens plannings — avec les noms des chefs
et des participants — avec un fichier qu'on partage. L'inconvénient assumé :
sur un autre ordinateur ou navigateur l'historique est vide. Les documents
chiffrés ne sont jamais instantanés en clair (règle héritée du noyau) ;
l'historique de ceux-là reste hors de portée.
**Portée :** `picasso/src/main.ts` (panneau, bouton, fenêtre),
`picasso/src/history.ts` (`erase`, `list`).

## 2026-10-24 — Le menu contextuel

**Décision :** en mode édition, un clic droit sur la grille ouvre le menu de
Picasso (`picasso/src/menu.ts` pour les éléments, calculés à partir du
document ; `menu-ui.ts` pour le composant, qui ignore la grille). En mode
lecture, et hors de la grille, le menu du navigateur reste. Aucune ouverture
au clavier : chaque entrée a déjà sa touche. Un clic droit dans une sélection
multiple la garde, ailleurs il sélectionne d'abord l'activité visée ; sur une
case vide, menu court. « Nouvelle activité ici » et « Coller » prennent le
point cliqué (minute arrondie au pas, colonne sous le pointeur), jamais la fin
de la sélection, qui est la règle de `N` et de Ctrl+V. « Étendre » /
« Contracter » n'apparaît que pour une seule activité. Le menu se ferme au
défilement, à la perte de focus, et à toute touche qu'il ne gère pas.
**Pourquoi :** voir `.scratch/picasso-activity-editor/notes.md` (163–166,
193, 194).
**Portée :** `picasso/src/menu.ts`, `menu-ui.ts`, `store.ts` (`setReference`,
`createHere`, `pasteAt`, `canPaste`), `main.ts` (écouteur `contextmenu`).

## 2026-10-22 — La fiche d'activité : cinq renversements du journal de la fondation

Quatrième tranche de l'éditeur : la fiche qui nomme une activité, le menu
contextuel (entrée du 2026-10-24 ci-dessus), le presse-papiers du document,
et `C`+flèche. Le journal est
`.scratch/picasso-activity-editor/notes.md` (140–200) ; la spécification,
`spec.md`. **Qui n'a lu que le journal de la fondation (1–80) construirait
le contraire de ce qui est livré** sur les cinq points suivants, nommés ici
comme des renversements.

**Renversement 1 — la Team entre dans le cycle de Tab (145 renverse 50).**
*Décision :* Tab parcourt quatre champs — nom, responsable, catégorie, team —
et revient du dernier au premier sans jamais quitter la fiche.
*Pourquoi :* une ligne qu'on voit et qu'on ne peut pas atteindre au clavier
est un piège ; et l'entrée « éditer la team » du menu aurait exigé un second
morceau d'interface pour un seul champ. Tab ne parcourt toujours pas le board
(53 : la grille reste un seul arrêt de tabulation).

**Renversement 2 — la liste de suggestions s'ouvre à la frappe, pas au focus
(178 renverse 157).**
*Décision :* rien ne flotte sur les lignes du dessous tant qu'on n'a pas tapé ;
la liste se ferme quand le champ se vide — sauf sur une ligne de référence,
où elle reste ouverte (ligne « aucune … » pour retirer une valeur).
*Pourquoi :* essayé à la main, parcourir une douzaine de lignes avec ↑↓ avant
d'avoir rien tapé a été jugé affreux. La liste reste flottante, alphabétique,
bornée par la place à l'écran (ouverte au-dessus du champ s'il n'y a pas de
place dessous), et elle se **choisit aussi à la souris** (voir plus bas).

**Renversement 3 — Entrée est à deux temps : elle choisit, puis elle valide
(180 amende 148).**
*Décision :* Entrée, liste ouverte, choisit (ou ferme la liste s'il n'y a rien
à choisir) ; Entrée, liste fermée, valide et ferme la fiche. Échap est
symétrique : il ferme la liste, puis abandonne toute la session. 148 faisait
d'Entrée « accepte, valide et ferme » en un coup.
*Pourquoi :* choisir et finir ne sont pas le même geste.

**Renversement 4 — il n'y a pas de ligne de titre ; l'en-tête coloré porte le
nom (181 et 190 renversent 147).**
*Décision :* la fiche est un en-tête à la couleur de la Catégorie — numéro
calculé en gris, champ du nom, ✕ — et trois réglages dessous. 147 voulait une
ligne en lecture seule « Mardi · 2B · 09:00–10:30 » ; 181 l'avait remplacée par
une bande de couleur à part ; 190 a fondu la bande dans le champ du nom.
*Pourquoi :* « je sais où je clique » — la fiche naît de la boîte et se
reconnaît à sa couleur, sans ligne de texte. L'inquiétude de 147 (un
enchaînement qui tombe sur une boîte qu'on n'a pas regardée) est portée par la
couleur seule, et par l'amenée de la boîte dans la vue après un enchaînement.

**Renversement 5 — le menu natif du navigateur n'est supprimé qu'en mode
édition (165 restreint 54).**
*Décision :* 54 supprimait le menu natif sur le board. En lecture, et hors de
la grille, il reste.
*Pourquoi :* un lecteur a besoin de copier, d'imprimer et d'ouvrir dans un
nouvel onglet.

### Ce qu'on voit livré qui s'écarte de la spécification

Six points ont été tranchés **en construisant**, après le second passage à la
main, et inversent ou précisent la lettre de `spec.md` :

- **Tab et Entrée prennent la PREMIÈRE correspondance réelle (renverse 192,
  « correspondance unique seulement »).** Sur une ligne de référence, la
  ligne mise en évidence si elle existe, sinon la première entrée de la
  recherche (celui qui a tapé `Re` et appuyé sur Entrée voulait « Repas »).
  Une ligne « créer … » ne compte pas comme entrée. Ce qui tient toujours :
  jamais sur le champ du nom (le texte libre reste libre), et la ligne
  « aucune … » n'existe que pour une recherche vide.
- **Un Responsable ou une Team sans correspondance est créé à Entrée** (et à
  Tab) : la ligne « créer … » est prise comme une entrée. Une Catégorie ne
  l'est jamais (161) : sans correspondance, elle refuse.
- **Un Responsable tapé dans la fiche devient des initiales s'il fait trois
  lettres ou moins, un nom sinon** (`newResponsible`, `editor.ts`). Le modèle
  accepte donc un Responsable dont `abbrev` est vide : le board affiche alors
  son nom (`layout.ts`, `abbrev` sinon `name`), et la liste affiche le nom en
  toutes lettres, jamais les initiales (seulement cherchées). Aucun
  changement de format : `abbrev` est une chaîne, et rien n'exigeait
  qu'elle soit non vide.
- **La liste de suggestions se choisit à la souris** : un clic sur une ligne
  la prend comme Entrée sur la ligne mise en évidence, et laisse la fiche
  ouverte (`pick`). Le clic ne compte pas comme « hors de la fiche » (186) :
  l'écouteur de clic extérieur tourne en capture et ignore le bouton droit
  (199).
- **Ctrl+Entrée enchaîne sur tout le board dans l'ordre de lecture** — Jour,
  puis Track, puis heure — sans s'arrêter au bas d'une Track (196, option c) ;
  `Maj+Entrée` enchaîne en arrière comme `Ctrl+Maj+Entrée` (197). Une activité
  commune se lit une fois, dans la première colonne qu'elle couvre. Une fiche
  ouverte par un enchaînement amène sa boîte dans la vue. La marche des
  flèches n'a **pas** été alignée sur cet ordre (196 le recommandait) : le
  clavier a encore deux idées de « suivant ».
- **Le ticket 06 (une fiche sur plusieurs activités) n'a demandé aucun
  changement de source** : la session de 04 portait déjà « — » pour un champ
  aux valeurs différentes et n'écrivait que ce qui avait été touché. Il n'a
  livré que ses tests (`card-several.test.ts`).

### Les règles que la tranche suivante est le plus susceptible de contredire

- **Rien n'est jamais accepté de soi-même** (150, 179), sauf ce que Tab ou
  Entrée prennent à la demande de la main, et `→`. Taper `Grand jeu` sans
  toucher à ↑ ne change pas la Catégorie. (192 était l'exception « correspondance
  unique » ; voir plus haut pour sa version livrée.)
- **Un refus se voit et n'écrit rien** (191, 198) : sur une Catégorie
  inexistante, Entrée **et** Tab secouent le champ, lui donnent l'anneau
  d'alarme et ne changent ni la valeur, ni le texte, ni la liste ; Échap reste
  la sortie. Le champ du nom ne refuse jamais.
- **Une entrée d'annulation par session de fiche, la création repliée dedans**
  (151, 152) : une fiche où rien n'a changé n'en coûte aucune ; Échap sur une
  fiche ouverte par une création défait la création avec.
- **Une Catégorie n'est jamais créée à la volée** (161) ; un Responsable ou
  une Team, si — sans nom, d'où le suivi nommé des trois éditeurs dédiés.
- **« Nouvelle activité ici » est la règle du pointeur, `N` celle du clavier,
  et elles ne sont pas la même** (58, 194) : le menu place au point cliqué
  (minute arrondie au pas, colonne sous le pointeur, au travers d'une boîte
  s'il y en a une) ; `N` place après l'activité sélectionnée (49).
- **Aucune lettre tapée ne touche le board** pendant qu'une fiche est ouverte
  (154) ; le clavier du board est suspendu en bloc.
- **Un clic sur une autre activité clôt la fiche et la sélectionne sans ouvrir
  la sienne** (153) ; un clic ailleurs conserve ce qui a été tapé.
- **Le presse-papiers est celui du document** (167) : couper, copier, coller
  dans un même planning, un bloc gardant sa forme d'une Track et d'un Jour à
  l'autre ; coller n'ouvre pas de fiche. `C`+flèche fait une copie par `C`
  tenue, qui se déplace ensuite (169, 48).

### Reporté, pour qui reprend

- **La bibliothèque** et ses propres Catégories (141) ; rien dans le format
  n'a changé pour elle.
- **Les trois éditeurs dédiés** que les boutons `↗` désignent (156) — suivi
  nommé, non plus option, puisque 161 fabrique des Responsables sans nom.
- **La feuille des raccourcis** : l'entrée « Aide » du menu est inerte.
- **Le collage entre documents** (168).
- **Les menus de l'en-tête et de l'axe du temps** (37).
- Le menu est long (188) : 13 entrées ; à rediscuter si Couper / Copier /
  Coller et Aide ne gagnent pas leur place.
- La ✕ valide (182) ; si elle devait annuler, la souris n'aurait plus d'autre
  moyen de valider que de cliquer ailleurs.

**Portée :** `picasso/src/editor.ts` (la machine de session, pure),
`store.ts` (`openEditor`, `editorPress`, `commitEditor`, `cancelEditor`, `chainFrom`, une seule entrée
d'annulation par session), `main.ts` (la fiche, ses fantômes de fermeture, la
traduction des touches), `menu.ts`, `menu-ui.ts`, `model/mutations.ts`
(`setActivityLabel`, les trois réglages prennent une liste d'ids).

## 2026-10-26 — Ce qu'une activité dit : des listes de Responsables et de Teams

Cinquième tranche de l'éditeur : une activité nomme **plusieurs** Responsables
et **plusieurs** Teams, et chaque surface qui les lit ou les écrit apprend le
pluriel — le format, la boîte, la fiche, le menu. Le journal est
`.scratch/picasso-activity-says/notes.md` (201–221) ; la spécification,
`spec.md`, et ses quatre billets. La conversation de cadrage date du
2026-10-24 ; les entrées ci-dessous disent ce qui est **livré**, y compris là
où la construction a fini par s'écarter du journal (section « Écarts »).

**Décision : une liste plate, sans chef — et `Responsible.members` reste à côté,
avec sa propre raison d'être (201, 202, 203).**
`Activity.responsibleIds?: string[]` : absent veut dire personne, jamais vide,
aucun doublon, **dans l'ordre où on les a saisis** — ni trié à l'écriture ni à
l'affichage, ni réordonné quand un quatrième nom arrive. Pas de « principal »
à côté de la liste : dans les picassos Excel, une cellule porte des initiales
côte à côte sans que rien n'en marque une, et un camp qui distingue
« responsable » d'« aide » a `Responsible.role`. *Pourquoi :* un chef ne se
rattrape pas sans relire chaque fichier et chaque boîte ; c'est la question
dont le coût d'erreur était le plus haut, donc la première posée. `members`
**survit** et ce journal dit à quoi chacun sert : un Responsable portant des
`members` est une **équipe de responsables nommée et imprimable** (« Équipe
Thème ») — une seule fois dans le bloc des responsables, une seule
abréviation par boîte ; `responsibleIds` est l'appariement **de circonstance**
qu'on ne veut pas nommer. Sans cette phrase, `members` se lit comme du poids
mort. Les deux se mélangent sur une même activité, sans règle.
**Portée :** `model/types.ts`, `validate.ts`, `mutations.ts`.

**Décision : une Team est multiple aussi (207).**
`teamIds?: string[]`, mêmes règles. *Pourquoi :* « les Écureuils et les Lynx
font la vaisselle » est une phrase réelle d'un camp réel, et tout le
mécanisme — liste dans le format, lignes dans la fiche, bascule dans le menu,
jointure dans la boîte — se construit une fois de toute façon ; la laisser
unique rouvrait cinq endroits pour un changement déjà conçu.

**Décision : le format passe à la version 2, et un fichier plus ancien s'ouvre
par un pli pur (220).**
`FORMAT_VERSION = 2` (`model/types.ts`). `upgradePlanning` (`model/upgrade.ts`)
plie un `responsibleId` / `teamId` de la version 1 en liste d'un élément (un
`null` d'autrefois veut dire aucun) ; il est appelé **là où un fichier est
lu** — `boot.ts` — et **à la restauration d'une entrée de l'historique**
(`history.ts`), qui est l'autre endroit où un document ancien entre dans
l'application. Un document déjà au nouveau format, ou d'une version plus
récente, ressort inchangé. Les anciens champs **n'existent plus dans les
types** : le compilateur a trouvé chaque site d'appel, et il n'y a aucune
couche de compatibilité dans l'application. *Pourquoi :* c'est la règle
additive de PLATFORM.md §3 honorée là où elle s'applique, à la frontière du
fichier. **Ce n'est pas l'exception de l'autosauvegarde du 2026-10-18** : un
fichier écrit par une version plus ancienne s'ouvre toujours.
**Portée :** `model/upgrade.ts`, `boot.ts`, `history.ts`, `docs/format.md`.

**Décision : les en-têtes restent à valeur unique (206).**
Un champ d'en-tête de type `responsible` (le chef de jour) garde un seul id,
comme un champ de Track. *Pourquoi :* un Jour a un chef de jour par
définition, et un camp qui en veut deux déclare un second champ. Décidé ici
plutôt que laissé ouvert, parce que l'en-tête est tout le sujet de la tranche
suivante, et lui passer une moitié de décision sur la forme de la valeur est
la façon dont une tranche hérite de l'argument d'une autre.

**Décision : le bloc des responsables liste toujours tout le monde, utilisé ou
non (216).**
`blocks.ts` filtre la légende aux Catégories utilisées mais pas les
responsables. *Pourquoi :* le bloc d'un vrai picasso liste le personnel du camp,
dont certains ne mènent rien sur la grille ; filtrer a été recommandé puis
refusé. Les fautes de frappe qu'on fabrique à la volée s'y impriment à côté
des autres, coût accepté jusqu'à ce que l'éditeur de Responsables permette d'en
supprimer.

**Décision : la fiche dit ce qu'une activité EST ; le menu ajoute et retire
(210).** C'est le principe, pas seulement la règle. Sur plusieurs activités,
un champ liste affiche « — » quand les **ensembles** diffèrent (l'égalité de
valeurs devient égalité d'ensembles : deux activités qui portent les mêmes
personnes dans un autre ordre ne se contredisent pas), n'écrit rien tant qu'il
n'est pas touché, et une fois touché **remplace la liste entière** sur chacune.
*Pourquoi :* montrer l'intersection ou l'union avec des marques partielles par
ligne demandait une notion à trois états que la fiche n'a jamais eue, et le
menu couvre déjà ce à quoi elles serviraient. Chaque champ de la fiche reste
l'énoncé d'une valeur entière, ce qui garde une sélection mixte utilisable.

**Décision : les lignes de la fiche (205, 208, 209, 211, 214, 215, 221).**
Responsable et Team deviennent des listes verticales : une ligne par entrée,
le **nom complet**, une ✕ toujours visible, et une ligne vide à la fin qui
cherche et fabrique comme le champ le faisait. Catégorie reste une valeur
unique. **Tab va d'un champ à l'autre et ne parcourt jamais les lignes ; les
flèches ↑/↓ sont à l'intérieur** (elles parcourent les lignes, en bouclant par
la ligne vide, quand la liste de propositions est **fermée**, et les
propositions quand elle est ouverte) — conséquence acceptée à voix haute :
sur un champ de quatre responsables, Tab n'en visite qu'un. Suppr retire la
ligne (rien sur la ligne vide), taper sur une ligne la remplace, un clic sur
une ligne ouvre **sa** liste, un clic sur la ligne vide ouvre la liste
entière. Les entrées déjà portées par l'activité sont **filtrées** de la
liste, et le nom exact de l'une d'elles **refuse** (secousse, anneau
d'alarme, rien d'écrit) au lieu de fabriquer un second Marion — « le seul
résultat ici qui corrompe un document sans bruit ». Le vocabulaire des
touches gagne `remove` ; `move` sert double usage ; `focus` et `remove`
portent une ligne.
**Renversement partiel de 192, à signaler comme tel :** 192 donnait à chaque
champ de référence une ligne « aucune … ». **Elle disparaît pour Responsable et
Team** (vider une liste, c'est supprimer ses lignes ; une ligne « aucune » dans
une liste dont le travail est « lequel AJOUTER » est une erreur de catégorie)
et **reste pour Catégorie**. Le pli de Tab sur un champ vidé change avec elle :
laisser une ligne de liste vidée **ne la supprime pas** (Suppr est fait pour
ça).
**Portée :** `editor.ts` (`lists`, `rows`, `remove`, `settle` rend aussi
`'none'`), `store.ts` (`commitEditor` n'écrit que les listes **touchées** et que
si elles changent quelque chose ; les entrées à fabriquer arrivent avec le
reste, dans la même entrée d'annulation), `main.ts` (colonne de lignes,
`growList`, `paintRows`), `style.css`.

**Décision : le menu bascule, reste ouvert, et une visite est une entrée
d'annulation (205b, 217, 218, 54).**
Les sous-menus Responsable et Team **cochent et décochent** au lieu de
remplacer : un remplacement ferait mentir le menu dès qu'une activité tient
une liste (cliquer Théo ôterait Marion en silence). Chaque entrée porte une
marque à **trois états** (toutes les activités sélectionnées l'ont, certaines,
aucune) — une case, pour dire « on peut en cocher plusieurs », là où
Catégorie garde son ✓ « un parmi n ». « Aucun responsable » vide la liste et
ferme le menu. **Un sous-menu à valeur unique se ferme au choix, un
sous-menu à valeurs multiples reste ouvert** ; toute action de la racine ferme.
Le drapeau « cette entrée laisse le menu ouvert » (`keepOpen`) et l'action
(`toggle`, avec `on` déjà décidé) sont posés par **les données** de `menu.ts`,
jamais dérivés dans le composant, qui reste ignorant du domaine. Le composant
gagne `MenuHandle.update(items)` : le shell recalcule le menu depuis le
document après chaque coche et le lui rend, et le composant garde le sous-menu
ouvert et la ligne active, à leur place. Le store gagne une **session de menu**
(`beginMenu` / `endMenu`) à côté de la session de fiche : une série de coches
est **une** entrée d'annulation, un menu ouvert puis fermé sans coche n'en
coûte aucune, le suivant en commence une nouvelle. *Pourquoi :* c'était le
seul endroit de l'application où une opération visible aurait coûté quatre
annulations.
**Portée :** `menu.ts`, `menu-ui.ts`, `store.ts` (`toggleReference`,
`beginMenu`, `endMenu`), `model/mutations.ts` (`toggleActivityResponsible`,
`toggleActivityTeam`), `main.ts`.

**Décision : la boîte dit ses personnes en deux blocs, sans compte et sans
`+N` (204, 212, 213, 219) — et la disposition livrée n'est pas celle du
journal : voir « Écarts ».**
`layoutBoard` résout les deux listes en **chaînes d'affichage** (l'abréviation,
sinon le nom pour un Responsable fabriqué sans initiales) et le peintre ne fait
que `join(', ')` : la résolution ne vit pas là où il n'y a volontairement pas
de couture de test. **Pas de compteur, pas de `+N`** : il aurait demandé la
hauteur de ligne en JavaScript, donc la feuille de style et le peintre auraient
été deux sources d'une même vérité, à côté d'une requête de conteneur qui
décide déjà. Si un plafond devenait un jour nécessaire, la forme honnête est
une constante poussée de JavaScript vers CSS en propriété personnalisée. La
parade pour un camp aux longues listes de Teams est **la largeur de colonne**,
dans la tranche de la forme de la grille — c'est une partie de la raison
d'être de cette tranche. Les seuils sont en **`em`** : dans une requête de
conteneur, il se résout contre la police du conteneur, de sorte que la règle
suit la police et non les pixels, et reste juste le jour où un zoom met la
hauteur d'une boîte à l'échelle sans la police.

### Écarts : ce qui a été livré autrement que le journal ne l'écrivait

- **La disposition des deux blocs a été re-décidée à la main, sur deux
  prototypes d'artefact, après la livraison.** 204 disait « la hauteur choisit
  entre empilé et côte à côte » et 213 « une ligne par bloc, l'ellipse ». Livré :
  **toujours côte à côte, chacun à demi-largeur — les Teams à gauche, alignées à
  gauche, les Responsables à droite, alignés à droite** (un bloc seul prend
  toute la largeur, de son côté, sans décalage) ; les Teams pendent **0,7 em plus
  bas**, **tout ou rien** — un décalage partiel les dessinait coupées en deux
  sur une demi-heure, et ils prennent à la place la ligne des Responsables dès
  qu'il ne reste pas une ligne entière sous le décalage (seuil 1,9 em) ;
  chaque bloc **passe à la ligne** sur la place qu'il a et finit par « … »
  quand il ne peut pas tout montrer. Les personnes forment un conteneur à elles
  (une requête de conteneur ne style jamais le conteneur lui-même), dimensionné
  par ce que le titre laisse ; le nombre de lignes est une **échelle de
  seuils en `em`** (une ligne vaut 1,15 em), car `-webkit-line-clamp` prend un
  entier — toujours sans JavaScript, sans mesure, et le `max-height` double le
  clamp parce que certains moteurs peignent la ligne au-delà. 212 (ni compte
  ni mesure) tient.
- **Les lignes d'entrée de la fiche sont « calmes »** (option B de l'artefact) :
  aucun trait au repos, un trait au survol, le champ actif souligné en couleur
  de sélection, la ligne vide qui dit « Ajouter… » (« — » sur un champ mixte).
  Le trait noir sous chaque champ, vides compris, faisait un formulaire à
  trous.
- **Le `↗` est à côté du libellé, une fois par champ**, pour les trois champs,
  non plus à droite de l'entrée de Catégorie (215 ne le disait que des listes).
- **Un clic sur le fond de la fiche** (un libellé, l'espace autour d'un champ)
  **ferme la liste ouverte**, comme Échap, sans prendre le focus.
- **Taper sur une ligne de liste ne la « touche » pas** : seule une ligne prise
  ou retirée rend la liste à écrire. Sinon Échap après une frappe aurait aplati
  les listes d'une sélection mixte.
- **Une ligne ouverte par un clic, dont le texte n'a pas été tapé, n'est pas
  remplacée par la première proposition** quand on la quitte : Tab ne prend la
  première entrée que si l'on a tapé.
- **Un bouton clair/sombre dans la barre** (`kernel/src/theme.ts`, préférence du
  lecteur, jamais dans le fichier). Pas dans la portée de la tranche : demandé
  par Julien pendant l'essai.
- **Le préfixe d'un nom déjà porté fabrique encore** : seul le nom exact (nom,
  libellé ou initiales) refuse. Taper `Mar` quand seul Marion est déjà là
  propose « créer Mar ». Suit la lettre de 209 ; à rouvrir si cela piège.

### Les règles que la tranche suivante est le plus susceptible de contredire

- **Rien dans le format ne distingue un premier** parmi les Responsables : le
  premier saisi est le premier affiché, c'est tout.
- **Une liste ne dit jamais « aucun »** dans une fiche : vider, c'est supprimer
  les lignes.
- **Le menu ajoute et retire, la fiche remplace** (voir plus haut).
- **La colonne de lignes grandit et rétrécit par la queue seulement**, et la
  fiche est replacée quand sa hauteur change — elle ne l'était qu'à l'ouverture.

### Reporté, pour qui reprend

- **La forme de la grille et l'axe du temps** (largeur par Track, hauteur de
  ligne, densité, zoom, menu de l'axe) : la prochaine tranche, qui règle le
  plateau autour de ce contenu (201a, 201b).
- **L'en-tête** (champs, Tracks, Jours) : la dernière tranche, qui voudra le
  composant de recherche que celle-ci remodèle (206).
- **Les trois éditeurs dédiés** que les `↗` désignent : le besoin s'aiguise,
  fabriquer est maintenant plus fréquent et un Responsable sans nom ne se
  corrige que là (203, 209, 215, 216).
- **La feuille des raccourcis** : les flèches de 208 et `remove` rejoignent la
  table unique.
- Le composant du menu (`menu-ui.ts`) n'a toujours pas de couture de test ;
  la fiche et le menu ont été essayés dans un navigateur.

**Portée :** voir chaque décision ; au total `picasso/src/model/`,
`board/layout.ts`, `board/paint.ts`, `editor.ts`, `menu.ts`, `menu-ui.ts`,
`store.ts`, `main.ts`, `style.css`, `boot.ts`, `history.ts`.

## 2026-10-30 — La forme de la grille et l'axe du temps : deux renversements du 2026-10-07, et un plateau qui se règle

Sixième tranche de l'éditeur : le plateau se règle autour de ce que les boîtes
disent — largeur par Track, hauteur et durée des lignes, zoom. Le journal est
`.scratch/picasso-grid-shape/notes.md` (222–245) ; la spécification, `spec.md`,
et ses sept billets. Les entrées ci-dessous disent ce qui est **livré**, y
compris là où la construction ou l'essai à la main ont écarté le journal
(section « Écarts »). Le journal étant append-only, les deux renversements
viennent **en premier** et pointent vers l'entrée qu'ils remplacent.

### Les deux renversements

**Décision : le pas d'aimantation EST la durée d'une ligne — un seul
paramètre, pas deux (228). Ceci remplace l'entrée du 2026-10-07 « Le pas
d'aimantation est celui du planning ; la densité des lignes est un autre
réglage », qui n'est plus vraie.**
`grid.slotMinutes` est la durée d'une ligne **et** le pas où l'on s'aimante, comme
dans un tableur, où un contenu ne peut pas tomber hors de la grille.
*Pourquoi :* la séparation de 2026-10-07 protégeait la possibilité de poser au
quart d'heure en ne dessinant que les demi-heures. Il s'avère que ce n'est pas
voulu : une ligne par heure veut dire qu'on place à l'heure, et deux nombres
pour une seule chose visible sont deux nombres à garder en tête. *Ce qui est
préservé, et ce qui rend le renversement sûr :* **aucune heure d'activité
n'est jamais réécrite**. Une activité aimantée à 15:45 garde 15:45 quand les
lignes passent à la demi-heure ; elle se dessine à une demi-ligne (rang 17,5),
et seul son prochain déplacement ou redimensionnement s'aimante au nouveau
pas — `stepFrom` fait déjà descendre une heure hors grille *sur* la grille, et
elle atterrit à 16:00. Le code nécessaire fut nul : `gridlines()`,
`snapToStep` et `stepFrom` lisaient déjà `slotMinutes`.
**Portée :** `model/mutations.ts` (`setSlotMinutes`), `menu.ts`, `store.ts`.

**Décision : les dimensions du plateau sont des données du DOCUMENT, pas du
confort du lecteur ; seul le zoom est au lecteur (223). Ceci remplace, dans la
même entrée du 2026-10-07, le placement de la densité et de la hauteur de
créneau dans `localStorage`.**
La largeur d'une Track, celle de l'axe, la hauteur d'une ligne et la durée d'une
ligne voyagent dans le fichier ; `view.ts`, dont l'en-tête disait que le
confort du lecteur « n'y entrera jamais », reste vrai pour ce qui l'est
vraiment : le zoom.
*Pourquoi :* l'ancienne raison — « deux chefs qui lisent le même fichier à deux
zooms doivent imprimer le même picasso » — est **mieux** servie par le
renversement. Elle datait d'avant que le zoom existe comme contrôle à part, et
protégeait la fidélité d'impression contre un bouton qui faisait deux métiers.
Séparés en *taille du document* et *zoom du lecteur*, la fidélité est protégée
par les tailles qui voyagent dans le fichier ; le zoom ne change que l'écran.
**Portée :** `model/types.ts`, `view.ts`, `validate.ts`, `docs/format.md`.

### Le modèle

**Décision : la largeur d'une Track se compte en largeurs de caractère (`ch`),
et l'axe a la sienne dans `view` (222, 235).** `Track.width?` et
`view.axisWidth?`, des nombres, `ch` sous-entendu comme `slotMinutes`
sous-entend les minutes. *Pourquoi :* c'est l'unité d'Excel, et c'est elle qui
rend « assez large pour *Patrouille des Écureuils* » vrai quand la police
change. Écartés : le millimètre (il découple une largeur du texte qu'elle doit
contenir : six noms à 10 pt, quatre à 14 pt, sans que rien avertisse), le `rem`,
un multiplicateur sans unité. L'axe n'est pas une Track, donc il ne peut pas
pendre à l'une d'elles ; `view` est l'intention de mise en page que le document
possède, là où `grid` dit ce que le planning *peut exprimer*. Il ne porte
aucune donnée de camp, ce qui plaiderait pour le lecteur, mais il décide où
commence chaque colonne et donc ce qui tient sur une page imprimée.
**Portée :** `Track.width`, `view.axisWidth`, plages 2 à 120 `ch`.

**Décision : la hauteur d'une ligne est stockée relative à la police et affichée
en points (242).** `view.rowHeight?` en `em` de la police du plateau (0,5 à 8) ;
le menu montre des **points**, convertis au seul point d'entrée
(`board/units.ts` : 1 em = 9,6 pt, soit 0,8 rem sur une racine de 16 px).
*Pourquoi :* le nombre affiché est la taille imprimée de la ligne à 100 %, ce à
quoi sert un point, et il ne change pas quand on zoome. Un pourcentage fut
proposé et refusé. Aller-retour sans dérive (quatre décimales en `em`, un
dixième de point affiché) ; un planning sans hauteur montre 13,5 pt.

**Décision : tout est optionnel, résolu à la lecture, jamais écrit dans un
planning neuf (234).** Une Track créée prend la valeur par défaut, **jamais
celle de sa voisine** : hériter est le genre de commodité qui ne se distingue
pas d'un bogue la première fois qu'elle surprend. Un fichier qui ne règle rien
se dessine comme avant. Une valeur nulle, négative, absurde ou non numérique
est **signalée** par la validation à son chemin et **lue comme absente** par le
plateau, qui continue de tout dessiner d'autre : la règle du plateau partout
est de dire ce qu'il ne peut pas dessiner.

### Les gestes

**Décision : la largeur se règle en tirant le bord, et par un nombre (224, 232,
237).** Le glisser est **un genre de plus de la machine de gestes du plateau**
(`'width'`), pas un gestionnaire à part : il hérite du seuil de huit pixels,
d'Échap qui abandonne, de l'entrée d'annulation unique, et du principe qui
traverse chaque tranche depuis la deuxième — **un toucher n'engage rien que la
main n'ait confirmé en parcourant**. Un seul mécanisme de geste dans la coque,
sinon ce principe cesse d'être vrai. Le nombre, lui, rend deux Tracks
**exactement** de même largeur, ce qu'aucun glisser ne sait faire.
**Une ligne guide suit le pointeur avec la largeur à côté, et le plateau ne se
reflue qu'au lâcher :** c'est imposé autant que choisi, par la trouvaille 68 —
rien ne se repeint pendant un geste, parce que l'élément tiré détient la
capture du pointeur, et un reflux en direct repeindrait la bande qui porte la
poignée tirée. La ligne donne aussi une place honnête au nombre. Un plancher
(2 `ch`) existe pour la correction, pas pour le goût : une colonne de largeur
nulle rend « quelle colonne est à cet x » ambigu ; tirer au-delà s'arrête au
plancher, sans refuser ni inverser.

**Décision : la destination d'un déplacement est la colonne où se trouve le
CENTRE de la boîte-sujet ; un bloc se vise par son sujet (225, 229).** Quand plus
de la moitié de la boîte est dessinée sur une autre colonne, c'est elle. Avant,
c'était la distance arrondie en colonnes, qui n'a plus de référent dès que les
largeurs diffèrent : on franchirait deux colonnes pour une de course entre une
Track de 5 et une de 14. Cela **généralise** ce qui existait — une activité
commune passait de Jour en Jour en comparant des *centres* —, donc boîtes de
timeline et bandes s'accordent. C'est aussi un vrai changement de sensation sur
un plateau qui n'a pas changé de forme : le franchissement se fait quand le
centre passe le bord, et non plus à mi-course. Pour un bloc, **le centre du
sujet décide** et chaque membre reçoit le même décalage de colonnes, de sorte
que le bloc garde sa forme (la pire édition possible serait de le déformer) ;
écartés : le membre le plus à gauche (le geste ne viserait plus rien) et le
centre de l'englobant (la composition de la sélection changerait où il
atterrit, à cause de l'activité oubliée à droite).
**Le clone garde ses dimensions d'origine, le contour prend celles de la
destination (230)** : les deux moitiés de l'aperçu répondent à deux questions —
ce que la main tient, et l'emplacement où cela tombera — et la seconde réponse
inclut maintenant « il y sera plus étroit ». L'écrire est ce qui empêche
quelqu'un de réduire l'un à l'autre plus tard.

**Décision : le seuil de la bascule jour entier devient absolu, en pixels
(226).** `SPAN_FLIP_PX = 34`, là où c'était 0,3 colonne. `DRAG_THRESHOLD_PX`,
quelques lignes plus haut, portait déjà le principe contraire, énoncé : un
seuil est une propriété de la main, pas de la grille, parce que le zoom rend les
unités de grille sans sens. Les largeurs variables finissent l'argument : 0,3
d'une Track de 5 `ch` n'est pas le même mouvement de main que 0,3 d'une de 14.
34 px = 0,3 × 7 rem, ce qui fut confirmé à la main.

**Décision : le plateau est mesuré, jamais calculé (236).** `BoardMetrics`
porte `columnEdges` — les vrais bords des colonnes — et `pxPerMinute`, tous deux
**lus sur le plateau rendu**, une fois par geste (70), à la place d'un
`colWidth` moyen. *Pourquoi :* reconstruire un bord à partir de
`Track.width × ch × zoom` fait réinventer par JavaScript ce que le moteur de mise
en page vient de décider, et les deux divergent sur l'arrondi, une police en
chargement, ou un zoom du navigateur par-dessus. Le symptôme, un glisser qui
tombe d'une colonne à côté seulement à certains zooms, est le pire à trouver à la
main. Sept endroits divisaient par `colWidth` ; tous passent par
`columnPosition` / `edgeOf` de `board/hit.ts`.
**La résolution (`landing.ts`) n'a eu aucun changement (244)** : une trouvaille,
pas une décision. `landGroup` prend un décalage d'*indices* de colonne et
`landOnTrack` un indice, tous deux sans unité de largeur. C'est la séparation de
la fondation qui encaisse ce qu'elle promettait.

### La verticale et le zoom

**Décision : le plateau devient plus COURT quand les lignes durent plus (231).**
`pxPerMinute = hauteur de ligne / durée de ligne` : passer d'une ligne par
quart d'heure à une par heure rend le plateau quatre fois plus court, chaque
ligne gardant sa hauteur. C'est ce que fait un tableur, et c'est ce qui fait
d'« une ligne par heure » un moyen de faire tenir douze jours sur une page.
Écarté : garder la hauteur totale en étirant les lignes, ce qui ferait de la
hauteur de ligne une conséquence et non un réglage.

**Décision : le peintre émet des LIGNES, pas des pixels (240).** Une boîte porte
`--offset-rows` et `--height-rows`, sans unité, fractionnaires (minutes ÷
`slotMinutes` ; 15:45 sur une grille à la demi-heure est le rang 17,5) ; la
feuille de style les multiplie par `--row-height`. Multiplication d'une longueur
par un nombre, rien d'autre — ni `@property`, ni division par une variable. **Le
peintre ne contient donc ni pixel ni zoom.** Trois choses en découlent : le zoom
ne demande aucun repeint (une propriété se propage par CSS) ; l'impression aura
son échelle en surchargeant une propriété dans `@media print`, au lieu de passer
un second `pxPerMinute` à un second peintre ; et c'est ce que l'en-tête de
`layout.ts` promettait déjà (« minutes et indices de colonne, jamais de pixels,
chaque surface multiplie par sa propre échelle »). **Le coût, nommé pour qu'on
ne le découvre pas :** la géométrie verticale existe désormais en deux unités —
des lignes pour le peintre, des pixels pour le pointeur et le lasso, car
`boxRect` répond en pixels. Ce n'est pas deux copies de la géométrie (les
minutes restent à source unique) mais deux conversions, et la règle du dépôt est
que deux choses qui doivent s'accorder ont besoin de quelque chose qui les tient
ensemble : d'où `boxRows` à côté de `boxRect`, et le test qui épingle lignes ×
hauteur de ligne = pixels de `boxRect`, pour une activité sur la grille et une
hors grille (`tests/metrics.test.ts`).

**Décision : le zoom est UN multiplicateur de taille de police sur la racine du
plateau (241), de 20 % à 300 % par pas de 10 % (227).** `--u = 0,8 rem × --zoom`
est la police du plateau et toute longueur est un multiple de `--u` ; `--px`
est un pixel qui suit le zoom, pour ce qui se dessine en pixels (poignées,
remplissage). Largeurs en `ch`, hauteur en `em` suivent donc sans facteur propre,
et le zoom de l'application et le Ctrl+molette du navigateur deviennent la même
chose pour la géométrie. **C'est porteur** pour la tranche précédente : le
plateau de la boîte (Responsables et Teams côte à côte, chacun clampé par une
**échelle d'une vingtaine de barreaux `@container` en `em`**, calés sur une ligne
de 1,15 em) casse d'un coup si le zoom s'applique ailleurs que sur la taille de
police. Un changement de hauteur de ligne fait aussi passer une boîte dans
l'échelle : une ligne plus haute montre plus de lignes de noms, ce qui est voulu.
Écarté : un `--zoom` séparé appliqué à la police, au gabarit et aux lignes
indépendamment, trois endroits où oublier le facteur. Plancher à 20 % pour la
correction seule (un zoom nul diviserait par zéro dans les métriques), sans
bornage de mode d'édition : si l'on zoome jusqu'à ne plus pouvoir éditer, c'est
l'affaire de chacun.

**Décision : un seul zoom global, dans le stockage du lecteur (233), et sa
bande hors du cadre (238).** `picasso-zoom`, un entier, par la même interface
passée en paramètre que `mode.ts` (un test fournit une `Map`) ; absent,
écrit à la main ou absurde se lit 100 %. Le zoom suit l'écran, pas un camp : le
mode d'édition est par document parce qu'il porte sur la confiance dans un
fichier précis. La bande (− curseur + valeur) est **sous le plateau, à droite**,
hors du cadre dont la grille tient la légende et les responsables — du contenu
que le document a placé, la seule chose qu'un mode ne doit jamais déranger —,
masquée à l'impression, et construite par la coque, donc jamais dans le fichier.

**Décision : un reflux s'ancre sur le coin HAUT-GAUCHE (243).** Changer le zoom,
la hauteur ou la durée des lignes ou une largeur déplace chaque pixel ; la
colonne la plus à gauche visible et la minute la plus haute visible restent où
elles sont, comme dans un tableur, qu'une sélection existe ou non. Écartés : le
centre de la vue (mieux pour un zoom, pire pour une hauteur de ligne) et la
sélection (inopérante quand il n'y en a pas, le cas courant en mode lecture).
Pour le zoom, comme tout change d'échelle ensemble, c'est une multiplication des
décalages ; pour une forme qui change, `render()` mesure avant et après et
repositionne par `columnPosition` / `edgeOf`.

### Les menus

**Décision : le menu de l'axe du temps survit, et la cible du menu gagne des
genres (239, 245).** La largeur de l'axe est devenue un glisser et les largeurs
de colonne le menu de la Track, ce qui l'a vidé à deux entrées — la durée d'une
ligne (qui est le pas, 228) et sa hauteur en points. Gardé quand même : peu de
lignes sur un composant qui existe et sert déjà la grille, la tranche reste
vérifiable sans attendre le ruban, et c'est là qu'un chef cherche « combien dure
une ligne ». `MenuTarget` ne distinguait que la boîte et l'emplacement vide ;
il répond maintenant aussi pour l'axe et pour la Track de l'en-tête. Le
composant n'a changé que d'une rangée numérique : il prend des éléments et un
point d'ancrage et ignore tout de la grille, ce que la note 54 exigeait.

### Écarts : ce qui a été construit autrement que le journal

- **La durée d'une ligne n'est pas un nombre libre : cinq valeurs (10, 15, 20, 30
  min, 1 h), dans un sous-menu** (demande de Julien à l'essai). `setSlotMinutes`
  refuse toute autre ; un fichier qui en porte une autre reste lisible, il ne
  peut simplement pas être réglé ainsi.
- **Un nombre tapé dans un menu s'écrit à la fermeture du menu, sans Entrée**, de
  quelque façon qu'il se ferme (Entrée, clic ailleurs, autre entrée, défilement…)
  s'il est dans la plage et change quelque chose ; **Échap annule**. Une valeur
  hors plage est abandonnée sans bruit.
- **Le menu de la largeur vaut sur tout l'en-tête**, pas seulement sur le nom de
  la Track : le x du clic dit quelle Track, et le coin au-dessus de l'axe répond
  pour la première colonne visible. Pareil pour le glisser : **une poignée par
  colonne, sur toute la hauteur de la bande**, posée sur le gabarit qu'elle
  partage avec le corps, et non à côté des noms.
- **Un glisser de colonne ne fait pas défiler le plateau vers le haut.** La main
  est sur l'en-tête, donc au bord haut du plateau, que le défilement de bord lit
  comme « monte » ; ce geste n'a pas d'affaire avec le défilement vertical
  (`Grab.vertical`). Le défilement horizontal reste.
- **La largeur par défaut n'est pas exprimée en `ch`** (234 disait « la valeur
  actuelle de `--board-col-width` en `ch` ») : une Track sans largeur garde la
  valeur de la feuille de style, ce qui garantit qu'un fichier qui ne règle rien
  se dessine à l'identique ; le menu montre la largeur **mesurée** (une sonde
  d'un `ch`) quand rien n'est réglé.
- **Une boîte dans un couloir est visée par le centre de son couloir**, et un
  bloc mené par une bande compte le décalage en colonnes par la course arrondie,
  comme avant : une bande n'a pas de colonne à elle, c'est `dayAcross` qui règle
  son Jour.
- **Un glisser qui revient à sa place écrit quand même** une largeur explicite,
  arrondie au dixième, si la main a parcouru huit pixels : seul un toucher qui ne
  parcourt pas ne change rien.
- **La bande de zoom** a un curseur en plus des deux boutons ; les ordres de
  grandeur (20–300 %, pas de 10) sont ceux de 227.

### Ce que la tranche suivante est le plus susceptible de contredire

- **« Le pas est la durée de ligne »** : si l'on veut un jour poser au quart d'heure
  sur des lignes d'une heure, c'est 228 qu'on rouvre, pas un réglage à côté.
- **Les cinq valeurs de durée de ligne** sont une limite de l'interface et de
  `setSlotMinutes`, pas de la validation du fichier.
- **La hauteur par défaut** vit dans la feuille de style (`--row-height`) et dans
  `board/units.ts` (`DEFAULT_ROW_HEIGHT_EM`, pour le nombre affiché) : deux
  endroits qui doivent s'accorder.

### Reporté, pour qui reprend

- **L'en-tête** (champs, Tracks, Jours) : la dernière tranche. Elle hérite du
  menu de l'en-tête, qui répond déjà pour tout l'en-tête et sera enrichi, et des
  poignées de colonne ; les champs d'en-tête qui s'enroulent et gagnent de la
  hauteur pour montrer leur titre (demande de Julien, 2026-10-26) y vivent.
- **Le ruban** reprendra les deux réglages de l'axe et la bande de zoom (238).
- **L'impression / PDF** : l'échelle à une propriété (240) et les tailles qui
  voyagent (223).
- Le composant du menu et l'adaptateur de `main.ts` n'ont toujours pas de couture
  de test ; la tranche a été essayée à la main dans un navigateur, billet par
  billet.

**Portée :** `picasso/src/model/` (`types.ts`, `view.ts`, `mutations.ts`,
`validate.ts`), `board/hit.ts`, `layout.ts`, `paint.ts`, `units.ts`, `drag.ts`,
`store.ts`, `menu.ts`, `menu-ui.ts`, `main.ts`, `zoom.ts`, `style.css`.

## 2026-11-04 — L'en-tête : on y écrit, on y déclare des lignes, on y gère les Tracks et les Jours

Septième et dernière tranche de la séance de cadrage du 2026-10-24 : la bande
d'en-tête, qui n'avait jusque-là aucun événement, devient le lieu où l'on
remplit les champs, déclare des lignes, règle les Tracks et agrandit le camp.
Le journal est `.scratch/picasso-header/notes.md` (246–270) ; la spécification,
`spec.md`, et ses huit billets. Les entrées ci-dessous disent ce qui est
**livré**, y compris là où l'essai à la main de Julien a écarté le journal
(section « Écarts »). Le modèle n'a presque rien gagné (billet 01) : ce que la
tranche ajoute vit dans le store, les menus et l'adaptateur.

### Une cellule s'édite en place

**Décision : cliquer une cellule de valeur (champ de Jour, champ de Track, nom
de Track) en fait un champ de saisie ; pour un Responsable ou une Team, la
liste de recherche est celle de la fiche (`suggestReferences`), posée sur la
page et non dans la bande ; Tab marche le long de la ligne ; une entrée
d'annulation par cellule (247, 265).**

*Pourquoi.* Remplir douze jours de « chef de jour » doit être une seule passe,
sans boîte de dialogue : c'est tout l'argument ergonomique. La liste est posée
sur la page (`position: fixed`) parce que la bande est collante et
`overflow: hidden` : elle la rognerait — c'est le même problème que le menu
contextuel, résolu de la même façon. Une entrée par cellule, et non par course
de Tab, suit la fiche : une fiche enchaînée écrit puis ouvre la suivante, une
chaîne n'est pas une session ; qui se trompe au jour 9 sur 12 n'annule que
celui-là. Une cellule laissée telle quelle ne coûte aucune entrée. Le nom
tapé qui ne correspond à rien est **créé** (Responsable : 3 lettres ou moins =
initiales, plus = nom ; comme la fiche), mais seulement à l'écriture de la
cellule : abandonner ne laisse rien derrière soi.

*Portée.* `src/cell.ts` (règles pures : `openCellSession`, `pressCell`,
`writeCell`), `store.ts` (`cell`, `openCell`, `cellPress`, `commitCell`,
`cancelCell` ; tant qu'une cellule est ouverte, les verbes du plateau sont
inertes), `board/header.ts` (`HeaderCell.edit`, la cible), `main.ts`
(`syncCell`, l'entrée et la liste).

### Une cellule de date est dérivée, donc pas éditable

**Décision : le titre d'un Jour vient de `startDate` et de sa position ; il n'y
a rien par Jour à y taper. Le clic gauche ne fait rien ; le clic droit offre le
format de date, sur l'ensemble fermé de quatre (255).**

*Pourquoi.* Un clic qui réécrirait en silence la date de début du camp depuis le
milieu de la bande serait alarmant. Le format est un vrai choix « ici » et un
seul appel à `setDateFormat`. La date de début elle-même attend le ruban.

*Portée.* `HeaderCell.edit` absent sur la ligne des dates ; `menu.ts`
(`dateFormatMenu`) ; `store.setDateFormat`.

### Le type d'un champ peut changer, ses valeurs partent ; sa portée jamais

**Décision : `setHeaderFieldType` change le type et jette les valeurs, avec leur
nombre annoncé avant ; la portée (Jour, Track, planning) ne change jamais
(252).** Le menu dit « Restreindre les valeurs » : texte libre, responsables,
équipes/groupes.

*Pourquoi.* Refuser de changer de type était le plus petit chantier et un piège :
on tape « chef de jour » en texte libre pour tout un camp, puis on veut le vrai
lien, et la réponse serait « recommencez ». Apparier les anciennes chaînes aux
Responsables était le choix dangereux : une correspondance partielle silencieuse
laisse un champ lié certains jours et vide d'autres, sans rien qui dise
lesquels. Jeter, en disant combien (et en ne demandant rien quand il n'y a rien à
perdre), est honnête et annulable. La portée est le choix irréversible, c'est
pourquoi c'est l'entrée de menu qu'on clique qui la fixe, pas la boîte de dialogue.

*Portée.* `model/fields.ts` (`setHeaderFieldType`, `headerFieldValueCount`,
`moveHeaderField`), `store.ts` (`addField`, `retypeField`, `removeField`,
`moveField`), `menu.ts` (`cornerMenu`), `main.ts` (`askNewField`, `ask`).

### La bande est un sous-grille, et elle reste `nowrap`

**Décision : la bande possède les lignes et ses deux enfants, le coin et les
cellules, sont des sous-grilles de lignes (`grid-template-rows: subgrid`) en
gardant leurs colonnes (248). Les valeurs restent `nowrap` avec une ellipse.**

*Pourquoi.* Un seul grillage était exclu par la feuille de style elle-même : le
coin doit rester collé à gauche et un élément collant est confiné à sa zone de
grille. Le coin couvre donc toutes les colonnes de la bande (`justify-self:
start`, large comme l'axe) : une zone aussi étroite que l'axe ne l'aurait collé
nulle part. Le sous-grille remplace une hauteur codée en dur, partagée par
deux éléments, par une structure que le navigateur tient d'accord, et ferait de
l'enroulement un changement d'une ligne si Julien le veut un jour.

**Correction à ne pas perdre.** Une remarque de Julien du 2026-10-26 avait été
consignée comme la décision de faire s'enrouler les champs d'en-tête. Ce n'en
était pas une ; il l'a confirmé le 2026-11-01. Le journal de la tranche de la
grille a été corrigé ; la bande reste `nowrap`.

*Portée.* `style.css` (`.board-head`, `--header-rows`), `board/paint.ts`.

### La boîte de dialogue des Tracks : modale, immédiate, repeinte à la fermeture

**Décision : « Modifier les pistes » ouvre une boîte modale qui liste les Tracks
(ajouter après la sélectionnée, retirer, monter, descendre, renommer au
double-clic, glisser) ; chaque changement s'écrit tout de suite, le plateau ne se
repeint qu'à la fermeture, et toute la visite est UNE entrée d'annulation par la
session de menu de la tranche 1 (`beginMenu` / `endMenu`) (261, 264, 269).**

*Pourquoi.* Retirer une Track reconstruit le gabarit de colonnes et refait la
mise en page de chaque boîte d'un camp de douze jours : le faire trois fois
pendant qu'on tripote une liste est coûteux et violent. Ce report **impose** la
boîte modale : rien derrière ne doit être interactif pendant que les données sont
en avance sur la peinture. Le drapeau « modifié » et l'enregistrement
automatique restent vivants dès le premier changement — le fichier a bel et bien
du travail non enregistré. Aucun mécanisme nouveau : « écrire tout de suite,
valider une entrée à la fermeture » est exactement la session de menu.

*Écart de l'essai.* La décision 264 avait écarté OK/Annuler au profit d'un ✕ et
de changements vifs, avec une alerte **à la fermeture**. Julien a trouvé cela
contre nature : il y a maintenant **OK / Annuler** (Échap = Annuler), et la
question « retirer cette piste et ses N activités ? » vient **au bouton Retirer**,
quand on peut encore refuser en laissant la Track dans la liste — l'alerte de
fermeture ne laissait en pratique que le choix d'accepter. Annuler défait toute
la visite (`cancelMenu` : ni entrée, ni refaire perdu, ni état enregistré
déplacé). Une visite qui n'a fait que renommer ou réordonner ne demande rien.
Pendant une session, annuler/refaire sont inertes : le pliage de `endMenu`
suppose que les dernières entrées sont celles de la session.

*Portée.* `main.ts` (`openTracksDialog`, `tracksOpen` qui retient `render`),
`store.ts` (`addTrack`, `renameTrack`, `removeTrack`, `moveTrack`, `cancelMenu`,
`commit` qui compte les pas d'une session), `model/mutations.ts` (`addTrack` à
une position, `moveTrack`).

### Masquer appartient au Jour ; le marqueur est livré ; un Jour garde au moins une Track

**Décision : masquer est une propriété d'une paire (Jour, Track), atteinte par
un sous-menu « Afficher/masquer des pistes » du menu de la bande, qui RESTE
OUVERT sur une coche (256, 259, suivant 217). Une Track masquée laisse un
marqueur hachuré « +N » à la fin de la ligne des Tracks de ce Jour (258).**

*Pourquoi.* Le format masque une paire ; il n'y a pas de drapeau au niveau de la
Track, et la tranche n'en invente pas. Cocher trois Tracks sur un Jour est la
même forme que cocher trois Responsables sur une activité : la mécanique existe
et est testée. Le marqueur n'est pas optionnel : le sous-menu le dit à qui va
voir, le marqueur est ce qui fait aller voir — le cas décisif est le fichier
envoyé à un co-chef, un mercredi étroit sans rien qui dise pourquoi. Il est dans
la cellule, donc ne crée aucune colonne (une colonne réservée à l'en-tête
désaccorderait la bande et le corps, qui partagent un gabarit) ; il est en
mode édition seulement, dans un champ à lui (`hiddenMarkers`), à l'invariant
gradué `show ≡ print` strict, `edit ⊇ show` additif.

*Écarts de l'essai.* (1) Le marqueur n'affiche que le **nombre** (« +1 »), les
noms sont dans l'infobulle. (2) « Masquer sur tous les jours » est **supprimé**
(inutile), et la décision 259/le billet qui le prévoyaient sont dépassés. (3)
**Un Jour garde toujours au moins une Track** : la dernière affichée est cochée
d'un cadenas, non modifiable (le store refuse aussi) ; le modèle, lui, accepte
toujours un Jour sans Track — un fichier existant peut en porter un, et le
plateau le signale comme avant. Les Tracks masquées restent des cibles de dépôt
impossibles, comme tranché en 27 : il n'y a pas de colonne où déposer.

*Portée.* `store.setTrackHidden`, `menu.ts` (`visibilityMenus`, `locked`),
`menu-ui.ts` (cadenas SVG monochrome), `board/layout.ts` (`HiddenMarker`),
`board/paint.ts`.

### Le Jour fantôme vit dans un champ à lui et n'entre jamais dans `columns`

**Décision : un Jour fantôme gris, étroit, à chaque extrémité du camp, en mode
édition seulement ; il n'est jamais une colonne ; cliquer n'importe où dessus
ajoute un Jour de ce côté (257).**

*Pourquoi — le seul risque entre tranches.* La note 34 disait que le fantôme
« occupe une colonne » ; la 35 interdit à toute affordance de changer la
`column` de ce que le document contient. Les deux ne tiennent que si le fantôme
est dans un champ à lui (`BoardLayout.phantomDays`, absent en mode montrer). Et
`measure` de la tranche 2 **lit les rectangles réels** des éléments
`.board-col` pour bâtir les arêtes des métriques : un fantôme rendu comme une
colonne ordinaire serait mesuré comme une autre et décalerait d'un cran
« quelle colonne est à cet x », posant chaque geste une colonne à côté dès qu'un
fantôme est à l'écran — un « le glisser est parfois faux » sans rien qui
désigne les fantômes. Donc : dans le corps les fantômes sont des **frères** de
`.board-cols` dans la ligne flex, dans la bande ils prennent deux colonnes du
gabarit propre à la bande ; `measure` ne lit que `.board-col` relativement à
`.board-cols`. Quiconque touche aux métriques doit garder cela : un test
(`tests/days-ends.test.ts`) fixe l'arithmétique côté données, l'essai à la main
le reste. Apparaître ou disparaître compte comme un changement de forme
(`shapeOf`), et un Jour ajouté devant dit au repeint de garder le même Jour à
l'écran (`carriedColumns`).

*Écarts de l'essai.* Le « + » est dans la partie planning, centré dans la zone
visible **sous** la bande et immobile au défilement vertical (une coordonnée
collante en %, lue contre la hauteur du défilant, plus la demi-bande) ; les
fantômes sont deux fois plus larges ; la bande a ses fantômes vides, sans « + ».
Un clic droit sur un fantôme ouvre un menu du camp (Jours, format de date,
Tracks), pas celui d'une Track qui n'est pas là. Ils ne sont pas des cibles de
dépôt dans cette tranche.

*Portée.* `board/layout.ts` (`PhantomDay`), `board/paint.ts`, `style.css`,
`main.ts` (`addDayAt`, `shapeOf`), `tests/days-ends.test.ts`.

### Des Jours seulement aux extrémités ; ajouter devant déplace la date de début

**Décision : « Ajouter un jour » et « Supprimer un jour » sont des sous-menus
« au début / à la fin », « le premier / le dernier » ; on n'insère ni ne supprime
au milieu (257). Ajouter au début recule `startDate` d'un jour, et supprimer le
premier l'avance d'un : chaque Jour garde sa date (250).**

*Pourquoi.* `insertDay(doc, 0)` laisse volontairement `startDate` en place
(« une date est une position ») : insérer devant redaterait tout le camp et les
activités du lundi deviendraient celles du mardi. D'où `insertDayAtStart` et
`removeDayAtStart`, **une seule mutation** chacune, donc une entrée d'annulation
— deux appels laisseraient l'annulation re-dater le camp. La numérotation est
déjà sûre : `Numbering.anchorDayId` existe « pour que les Jours d'avant-camp ne
décalent pas tous les numéros » (un test le fixe : le Jour ajouté devant porte
-1). Supprimer un Jour non vide annonce le **nombre** de ses activités ; un Jour
vide part sans un mot — une alerte à chaque fois apprendrait à passer outre.
**Supprimer l'unique Jour est refusé** (entrées désactivées, le modèle lève),
délibérément et comme pour la dernière Track : un planning a toujours de quoi
planifier.

*Portée.* `model/mutations.ts`, `store.ts` (`addDay`, `removeDay`,
`dayActivityCount`), `menu.ts` (`dayMenus`).

### Deux écarts délibérés entre cette tranche et les autres

- **Retirer un champ pose une question simple, sans nombre ; retirer un Jour dit
  combien d'activités partent (262 contre 251).** Un champ est plus léger qu'un
  jour d'un camp : la question simple suffit. Retirer une Track, elle, dit le
  nombre d'activités, comme un Jour.
- **La bande reste `nowrap` là où la boîte d'activité s'enroule et se tronque
  (248 contre l'échelle livrée à la tranche 1).** Une cellule de bande est une
  étiquette, pas un texte.

### Deux menus

**Décision : le menu du **coin** (la colonne des noms de lignes) est celui des
champs ; le menu de la **bande** est celui de la structure (266, 267).** Le coin
offre « Ajouter un champ journalier » / « Ajouter un champ de piste » partout, et
sur le nom d'une ligne : renommer (en place), restreindre les valeurs, monter,
descendre (désactivés aux bouts de LEUR liste : la bande dessine tous les champs
de Jour puis tous ceux de Track, jamais entremêlés), retirer. La bande offre,
partout sur sa surface, la largeur de la colonne sous le pointeur, les Tracks du
Jour, les verbes Jour, le format de date et « Modifier les pistes ». Les verbes
Jour, que la liste finale de Julien omettait en disant « si je n'oublie rien »,
sont dans la bande : la 257 était explicite et détaillée, elle prime.

*Écarts de l'essai.* Le coin ouvre par la **largeur de la colonne des heures**
(l'ancienne version montrait la largeur de la première Track) ; avec une seule
Track, le coin n'offre plus « champ de piste » et le menu d'une activité plus
« Étendre à toute la journée » (« Contracter » reste, pour réparer une activité
déjà étendue) ; **une seule Track n'a plus de ligne de Tracks**, nommée ou non
(cela renverse la règle du rendu de 2026-09 : omise seulement pour une Track
unique *sans nom*) — le nom se change dans la boîte de dialogue. Les libellés
français de la tranche sont ceux de Julien : « champ journalier », « champ de
piste », « Modifier les pistes », « Afficher/masquer des pistes ».

*Portée.* `menu.ts` (`cornerMenu`, `trackMenu`, `campMenu`), `menu-ui.ts`
(`locked`, rangée numérique : le titre puis le nombre et l'unité sur une ligne),
`main.ts` (`shapeMenu`, `doFieldAction`).

### Écarts : ce qui a été construit autrement que le journal

- **Entrée est en deux temps dans une cellule**, comme dans la fiche : avec la
  liste ouverte elle choisit, la suivante écrit ; Tab fait les deux. Un clic
  ailleurs écrit ce qui est tapé comme le ferait Tab (premier résultat, ou nom
  créé), il n'abandonne pas.
- **Tab dans une ligne de noms de Track marche de dessin en dessin** (la même
  Track à droite compte), et une cellule de nom de Track s'ouvre à l'endroit où
  l'on a cliqué : chaque dessin est sa propre cible.
- **Le sélectionné du champ de saisie garde la couleur du texte** (le défaut du
  navigateur le rendait gris sur bleu en thème sombre).
- **Une cellule de nom de ligne se renomme depuis le menu du coin**, par le même
  éditeur en place : un clic sur un nom de ligne ne fait rien. Un nom vide est
  ignoré.
- **`commit` compte les pas d'une session de menu** pour tout (c'était le seul
  basculement de la tranche 1) : une série de n'importe quelles modifications
  entre `beginMenu` et `endMenu` est une entrée — deux nombres tapés dans un même
  menu aussi.
- **Les types de champ dans la boîte de « nouvelle ligne »** disent « texte
  libre / un responsable / une équipe » ; dans le menu : « Texte libre /
  Responsables / Équipes/groupes ».

### Ce que la tranche suivante est le plus susceptible de contredire

- **Un Jour sans Track est toléré par le modèle et refusé par l'interface** : si
  une tranche veut s'en servir (un Jour « de repos »), c'est le plancher du
  store et du menu qu'il faut rouvrir, pas le modèle.
- **Le fantôme n'est pas une cible de dépôt** : les indices de dépôt de la note 34
  l'attendent ; ils devront passer par `phantomDays`, jamais par `columns`.
- **Le « + » collant** repose sur un pourcentage de coordonnée collante lu contre
  le défilant ; si le plateau change de conteneur, le recalculer.

### Reporté, pour qui reprend

- Le ruban (date de début, réglages de l'axe, zoom), les champs du planning
  (note 249), les trois éditeurs dédiés (un Responsable créé depuis une cellule
  n'a pas de nom), la feuille des raccourcis (Tab le long d'une ligne y entre),
  la bibliothèque d'activités, le collage entre documents, puis le mode
  téléphone, le PDF et la collaboration.

**Portée :** `picasso/src/cell.ts`, `store.ts`, `menu.ts`, `menu-ui.ts`,
`main.ts`, `board/header.ts`, `layout.ts`, `paint.ts`, `model/fields.ts`,
`model/mutations.ts`, `style.css`, `locale-fr.ts`, `dev/sample-camp.ts`.

## 2026-11-13 — Les touches du Board sont une table, et la feuille des raccourcis la lit

Tranche du ruban, ticket 02. La feuille des raccourcis devait « ne pas pouvoir
dériver » (note 278) ; or les touches sans bouton (annuler, le presse-papiers,
`D`/`E`/`C` + flèches…) vivaient dans une chaîne de `if` de `main.ts`, et la
feuille dans une liste tapée à côté : deux choses à tenir égales à la main.

- **`picasso/src/keymap.ts`** (pur, dans le projet sans DOM) : chaque ligne de
  `KEYMAP` porte sa règle (`match(touche, lettres tenues)` → des *intentions*,
  données) et les lignes que la feuille imprime, chacune avec une touche
  d'exemple. Un test repasse chaque exemple dans la règle de sa ligne : changer
  une règle sans la feuille, ou l'inverse, casse un test.
- **`main.ts` n'a plus de règles de touches** : il fabrique un `KeyPress` depuis
  l'évènement (seul endroit qui connaît la cible : champ, bouton), puis exécute
  les intentions ; la première que le store *prend* supprime la touche du
  navigateur. Le repli « `E` + → refusé = marcher » est une seconde intention
  dans la liste, pas un cas de plus dans la chaîne.
- **`commands.ts` lit la même table** : le raccourci d'une commande est
  `bindingOf(id)`, et la feuille ajoute les lignes sans commande.
- **Écarts de comportement, voulus** : `Ctrl+D` ne « tient » plus `D` (c'est le
  marque-page du navigateur) ; sous `D`+`E` tenus ensemble, un `E`+→ refusé ne
  retombe plus sur le déplacement. Backspace figure désormais dans la feuille.
- **Hors table** : les touches de la fiche et des cellules d'en-tête, contextes
  modaux qui arrêtent leurs touches avant le Board (note 154) ; leur feuille
  éventuelle sera une seconde table du même genre, pas un cas de celle-ci.

**Portée :** `picasso/src/keymap.ts`, `commands.ts`, `main.ts`, `tests/keymap.test.ts`,
`tests/commands.test.ts`, `docs/architecture.md`.

## 2026-11-13 — Le ruban, la coque, les panneaux et les blocs

Tranche du ruban (tickets 01 à 12). Le journal est
`.scratch/picasso-ruban/notes.md` (décisions 271–325) ; ce qui suit est ce qu'il
faut savoir avant de rouvrir l'une d'elles.

- **Un ruban, pas une barre de menus** (271) : une table de commandes
  (`commands.ts`) que lisent le ruban, la feuille des raccourcis et — par
  `keymap.ts` — le clavier ; les groupes se replient par l'arithmétique des
  largeurs mesurées. Une seule rangée de plus (la première : titre, bascule de
  mode, état enregistré, annuler / rétablir / enregistrer).
- **Une zone de messages** : l'app ne parle plus par des rangées de la page. Un
  message persiste (✕) ou s'efface ; les dialogues portent les questions.
- **Panneau et bloc** : un **panneau** est la zone autour du Board, un **bloc**
  ce qu'il contient. Le journal les a employés à l'envers pendant trois tours ;
  `CONTEXT.md` fixe le sens.
- **Disposition** : en Édition, **sans mode** (la décision 305 a été amendée le
  2026-11-14 : un mode à armer était une étape de trop) — le titre d'un bloc se
  prend et se glisse (atterrissage pur `landBloc`, trois blocs au plus par
  panneau ; un rectangle bleu plein suit la main et un autre marque la place ; un
  panneau vide devient une zone de dépôt le temps du glissé), une poignée de
  taille par panneau, un ✕ au bout de chaque titre qui masque ; **une entrée d'annulation par dépôt,
  coche ou redimensionnement** (306), pas une pour la visite.
- **Notes** : une seule note par planning, rendue par un sous-ensemble de
  markdown dont la sortie est un arbre de données — **jamais** de HTML brut ni
  de `innerHTML` : un picasso est un fichier qui s'écrit lui-même et voyage.
- **Pas de « Mettre à jour » dans Fichier** (323) tant que la clé de signature
  est celle de Bento (`docs/RELEASING.md`). Aide est un bouton inerte vers une
  page externe à venir ; À propos est vif, son lien est une navigation, pas un
  `fetch` (voir l'en-tête de `kernel/src/net.ts`).
- **Gradations d'échelle** : une échelle de corps et une de densité nommées dans
  la feuille de style ; les teintes ne changent pas.

### Écarts : ce qui renverse ou confirme une décision antérieure

- **La règle du bloc vide, à l'écran** (298) — *renversée*. Le 2026-09-26, un
  bloc sans rien à lister n'était pas dessiné (une légende vide n'explique
  rien). À l'écran, tout bloc affiché se montre, vide ou non : un bloc où l'on
  écrit doit être visible précisément quand il est vide, et son absence doit
  vouloir dire « je l'ai déplacé ». **Sur papier la règle stricte demeure**
  (299) : un cadre vide imprimé passe pour une erreur. `boardBlocks` porte le
  drapeau de surface ; c'est le seul endroit qui le sait.
- **Les places par défaut des blocs** (300) — *renversées* : À propos en haut,
  Responsables à droite, Légende en bas, Notes masquées (à droite, jamais
  imprimées) ; avant, tout en bas. Choix de Julien. `show` (écran) et `printOn`
  (papier) sont indépendants (301) : masqué à l'écran ne veut pas dire absent du
  papier.
- **`place` implique l'orientation** (296) — *proposé au renversement, a
  survécu*. Un champ `flow` par panneau (trois blocs côte à côte dans un panneau
  de gauche) a été refusé : en haut ou en bas la disposition naturelle est une
  rangée, sur un côté une colonne. Aucun changement de format ; à ne pas rouvrir
  sans cas nouveau.
- **Le mode d'ouverture** (281) — *renverse la moitié* d'une décision que
  `mode.ts` appelle « une propriété de sûreté, pas un confort » : un fichier
  s'ouvre **toujours en Lecture**, quelle que soit la dernière édition de cette
  machine ; la mémoire par document n'est plus un mode mais un **horodatage**
  (quand cet ordinateur a modifié ce document pour la dernière fois). Entrer en
  Édition pose une question si le document n'a jamais été modifié ici ou pas
  depuis 21 jours (Modifier ce fichier / une copie / Annuler). L'argument
  d'Excel, qui ouvre un classeur éditable et fait confiance à qui l'a reçu, est
  la raison ; la sûreté qui reste est la question, pas le mode.
- **Ne pas abolir le mode** (280) — le coût avait été mesuré : 64 références,
  `mode.ts`, et `tests/mode.test.ts`, qui n'existe que pour tenir l'invariant
  « la mise en page n'ajoute que » (le Board d'Édition contient celui de
  Lecture). Julien voulait d'abord supprimer le mode ; il a gardé les deux avec
  la règle ci-dessus. `openingMode` / `rememberMode` ne sont plus appelés mais
  restent, parce que leur test ne doit pas changer.
- **Des lignes et un pas alignés sur l'horloge** — une borne de grille hors de
  l'heure (06:10) ne décale plus les lignes : elles tombent sur les multiples du
  pas, seule la première rangée est plus courte ; un pas de moins d'une minute
  retombe sur l'heure.

### Reporté, pour qui reprend

- Les trois éditeurs dédiés (les boutons crayon des blocs Légende et
  Responsables et les trois `↗` de la fiche s'allument ensemble — 309), les
  limites passant minuit (317), la bibliothèque d'activités, le collage entre
  documents, l'impression (302 : `place` et `order` du papier), la
  collaboration (287 : une copie quitte la session), le mode téléphone.
- `printOn` n'a pas encore d'interface : le modèle et le format l'acceptent, mais rien dans l'app ne le change ; il viendra avec l'impression (302).
- Connu et laissé : la porte d'édition est indexée par `docId` ; un fichier
  dupliqué hors de l'app en partage l'horodatage.

**Portée :** `picasso/src/commands.ts`, `keymap.ts`, `gate.ts`, `messages.ts`,
`about.ts`, `steps.ts`, `chrome/*`, `board/bloc-landing.ts`, `board/markdown.ts`,
`board/blocks.ts`, `board/paint.ts`, `model/view.ts`, `store.ts`, `main.ts`,
`style.css`, `locale-fr.ts`.

## 2026-11-15 — Les éditeurs dédiés : l'éditeur d'équipes (ticket 01)

Journal : `.scratch/picasso-editors/notes.md` (326–351). Ce que le code fait et
qu'une reprise pourrait contredire :

- **Un glisser a deux sens dans une liste.** Entre deux lignes : un *réordonnancement*.
  Centré sur une ligne (moitié centrale de sa hauteur) pendant `MERGE_DWELL_MS`
  = 0,5 s : une *fusion*. Un glisser rapide, ou relâché avant le délai, réordonne
  vers l'intervalle le plus proche. Le seuil vit dans `board/list-drop.ts`
  (pur, testé) ; le DOM ne fait que mesurer les lignes et dire depuis combien de
  temps le pointeur y repose.
- **La fusion ne demande pas confirmation** (341, risque accepté) ; elle est
  annoncée par un message transitoire (342) qui nomme les deux entrées et le
  nombre d'activités réaffectées. Le survivant garde son nom, sauf s'il est vide.
- **L'ordre alphabétique réordonne le document** (349) — `localeCompare('fr')`,
  sans tenir compte des accents ni de la casse — jamais une simple vue.
- **Un nom d'équipe vide ou déjà pris à l'identique est refusé** (351), par le
  store, avec la secousse et l'anneau d'alarme dans le dialogue.
- **Le dialogue est la session du dialogue des Pistes** (327) : `beginMenu` /
  `endMenu`, une seule entrée d'annulation, Annuler défait la visite. Le glisser
  y est écrit aux pointeurs (et non en `draggable`) parce qu'il faut la position
  du pointeur à l'arrêt ; celui des Pistes reste en `draggable`.
- `list-drop.ts` sait déjà *ajouter comme membre* et *refuser* : le ticket demande
  l'arithmétique complète, les tickets suivants n'activent que leurs cas.

## 2026-11-15 — Les éditeurs dédiés : l'éditeur de catégories (ticket 02)

Journal : `.scratch/picasso-editors/notes.md` (332, 333, 348, 351).

- **Un dialogue de liste, deux sortes** : `chrome/list-dialog.ts` est le dialogue
  des Teams du ticket 01 rendu générique (`ListKind` : ses mots, ses verbes sur
  le store) ; `chrome/list-kinds.ts` dit ce qu'est une équipe et ce qu'est une
  catégorie. Le ticket 04 y ajoutera les Responsables.
- **Pas de fusion pour une Catégorie** (333) : `ListKind.merge` est absent, et
  `dropOnRow` est appelé avec `merge: false` — le glisser ne fait que réordonner.
- **`removeCategory` cascade** (332) : les activités perdent leur Catégorie (donc
  couleur et numéro), les entrées de bibliothèque qui la nomment disparaissent ;
  l'avertissement donne les deux comptes.
- **La palette** (`CATEGORY_PALETTE`, douze couleurs) est dans le modèle : une
  nouvelle Catégorie prend la première non portée, puis la palette recommence
  (351). Le store n'écrit qu'une couleur `#rrggbb` ; aucune n'est refusée pour
  son contraste, la pastille montre l'encre que `inkOn` calcule.

## 2026-11-15 — Les éditeurs dédiés : préfixe et numérotation (ticket 03)

Journal : `.scratch/picasso-editors/notes.md` (346, 347).

- **Renversement, tel que consigné en 347** : le préfixe d'une Catégorie ne
  dépend plus de sa numérotation. `computeActivityPrefix` rend le préfixe seul
  quand il n'y a pas de numérotation (et `null` quand il n'y a ni l'un ni
  l'autre) ; la pastille de la légende porte le préfixe qu'il y ait ou non un
  décompte. Les trois tests qui figeaient l'ancienne suppression
  (`model.test.ts`, `board-blocks.test.ts`) ont été changés exprès, leurs titres
  ou commentaires nomment le renversement ; `board-activities.test.ts` gagne le
  cas du préfixe seul sur une boîte. Un préfixe vide vaut aucun préfixe.
- **Le sous-formulaire** est dans le dialogue des Catégories, sous la liste, pour
  la ligne sélectionnée (`ListKind.detail`). Le préfixe est un champ à part ;
  Numérotation / Décompte / « Compter à partir du » n'apparaissent que lorsqu'une
  méthode est choisie. Le jour de départ n'est écrit que s'il n'est pas le
  premier : l'absence veut dire « le premier jour ».

## 2026-11-15 — Les éditeurs dédiés : l'éditeur de responsables (ticket 04)

Journal : `.scratch/picasso-editors/notes.md` (334–337, 340, 343–345).

- **`Responsible.isTeam`** renverse la règle du 2026-09-26 : le drapeau décide,
  non les membres, de sorte qu'une équipe vidée reste une équipe (supprimer son
  dernier membre aussi). `upgradePlanning` lit `isTeam = members.length > 0`
  quand le drapeau manque, **à toute version** (le drapeau est arrivé sans
  changer de version) ; un fichier d'une version plus récente reste intact.
  `addResponsible` et `setResponsibleMembers` posent le drapeau dès qu'il y a
  des membres.
- **Un dialogue, deux sections** (336) : `ListKind.sections`, personnes puis
  équipes. Le glisser d'une personne sur une équipe l'y ajoute sans délai (la
  personne reste dans sa liste ; déjà membre : rien) ; équipe sur personne :
  refusé, anneau d'alarme et secousse ; dans une section : réordonner ou
  fusionner (délai de 0,5 s), comme pour les Teams.
- **Écart au ticket** : « une équipe sur une équipe est permise » est tenu par
  le sélecteur « Ajouter un membre… » du formulaire de l'équipe (qui propose
  personnes *et* équipes), non par le glisser : dans la section des équipes un
  glisser est déjà un réordonnancement ou une fusion, et le rendre aussi un
  ajout de membre aurait mis deux sens sur le même geste.
- **La fusion** garde le survivant, remplit ses champs vides (abréviation, nom,
  rôle) depuis le perdant, réunit les membres de deux équipes (sans jamais
  rendre une équipe membre d'elle-même), re-pointe activités, équipes et
  cellules d'en-tête ; elle refuse personne↔équipe et soi-même.
- **Nom** : exigé pour créer, jamais pour fermer — une entrée sans nom est
  marquée « nom manquant » et se corrige dans le formulaire, qui refuse seulement
  de *vider* un nom. Un nom identique à un autre est refusé (209).
- Le compteur sur le bloc et la case à cocher sont le ticket 05.
- **Limite connue, en descendant de version** : un fichier enregistré par ce
  build avec une équipe vidée de ses membres garde `isTeam`, qu'un build plus
  ancien ne connaît pas et lira comme une personne. C'est la limite ordinaire
  d'un champ additif.

## 2026-11-15 — Les éditeurs dédiés : les compteurs et les six boutons (ticket 05)

Journal : `.scratch/picasso-editors/notes.md` (329–331, 350).

- **`view.responsibleCounts`**, optionnel, absent = faux, sans changement de
  version : une donnée du document, car le bloc s'imprime. La case est au pied
  du dialogue des Responsables, et nulle part ailleurs. Le compte est direct
  (`responsibleUsage`, la même fonction que l'avertissement de suppression),
  écrit en toutes lettres, un zéro montré. `ResolvedView.responsibleCounts` est
  toujours un booléen ; `ResponsibleEntry.count` est `null` quand le drapeau est
  éteint.
- **Les six boutons** : le crayon des blocs Légende et Responsables ouvre le
  dialogue des Catégories / des Responsables ; les trois `↗` de la fiche valident
  la fiche (`commitEditor`, une entrée d'annulation) puis ouvrent le dialogue,
  sans rouvrir la fiche ; la sélection reste, `Entrée` la rouvre.

## 2026-11-15 — Les trois éditeurs, après le premier essai à la main

Remarques de Julien, appliquées dans `chrome/list-dialog.ts` (réécrit) et `style.css` :

- **Les listes s'éditent là où elles sont** : plus de barre de boutons au-dessus ;
  chaque cellule est un champ, une **ligne vide en fin de section** crée, le ✕ et
  les flèches (traits fins, SVG) n'apparaissent que sous le pointeur ou au clavier
  (`:focus-within`), le tri est un petit « a ⇄ z » au-dessus de la liste. Les
  Responsables deviennent un tableau (abréviation, nom, rôle, compte), élargi ;
  les membres d'une équipe sont des pastilles sous sa ligne, avec leur ✕.
- **Le formulaire des Catégories ne change plus de hauteur** : préfixe,
  numérotation, décompte et « compter à partir du » sont toujours là, grisés tant
  qu'ils n'ont rien à dire.
- **Les dialogues** : texte et boutons plus petits pour tous (`.picasso-dialog`).
- **Les `↗` de la fiche** sont plus foncés et réagissent au survol ; **les trois
  boutons de la bande Activité** s'allument (ils manquaient à `WIRED` de `main.ts`).

Deuxième passe sur les éditeurs (2026-11-15) : un clic n'importe où sur une ligne la
sélectionne ; la pastille d'une Catégorie montre son **préfixe** (rien s'il n'y
en a pas) et un préfixe tient en **5 caractères au plus** (`PREFIX_MAX`, demandé
par le champ et par le store, non vérifié dans un fichier déjà écrit) ; le
formulaire est un creux (ombre intérieure) entre la liste et les boutons ; les
Responsables ont deux régions défilantes, en-têtes fixes, les équipes prenant au
plus la moitié de la hauteur ; les champs sont étroits, le reste de la ligne
s'attrape ; un fantôme (le nom seul) suit le pointeur pendant un glisser ; dans la
fiche, la liste des responsables met les personnes d'abord, puis un filet, puis
les équipes de responsables. « Équipe de chefs » devient « équipe de responsables ».

Troisième passe (2026-11-15) : le délai de fusion passe de **0,5 s à 0,3 s**
(`MERGE_DWELL_MS`, qui corrige les entrées de ce journal qui disent 0,5 s) ;
les trois champs d'une ligne de Responsable ont chacun une largeur plancher et un
plafond, et suivent le texte le plus long du camp (un rôle long se lit en entier) ;
un conseil sous la liste des personnes (« glisser pour réordonner, fusionner deux
personnes ou ajouter une personne à une équipe ») disparaît dès que la liste défile.

Quatrième passe (2026-11-15) : le bloc des responsables liste les personnes puis les
équipes de responsables, chaque groupe dans l'ordre du document — l'ordre de
l'éditeur, une seule fonction (`responsiblesInOrder`) pour les deux. Planchers des
champs : abréviation 5 caractères (plafond 40, simple garde-fou : elle ne se coupe
pas), nom 16 (environ 60 % de son plafond de 26), rôle 8. L'en-tête partage la
police des champs pour son `ch` et réserve lui-même la gouttière des listes : ses
cellules restent sur celles des champs. La fiche d'activité prend le focus sans
faire défiler le plateau (`preventScroll`) : elle est déjà placée en vue.

## 2026-11-15 — Les trois éditeurs dédiés : écarts, renversements, risque accepté

Cette entrée coiffe les entrées de la tranche (tickets 01 à 05, ci-dessus) ; le
journal est `.scratch/picasso-editors/notes.md` (326–351). Ce qu'une reprise doit
savoir *avant* de décider à nouveau :

### Trois renversements

- **`isTeam` renverse « avoir des membres fait de l'entrée une équipe de
  responsables »** (2026-09-26). Cette règle ne peut pas exprimer une équipe
  vide, et Julien veut qu'une équipe vidée reste une équipe — y compris quand on
  supprime son dernier membre de la liste des personnes. Le drapeau décide ;
  `upgradePlanning` lit `isTeam = members.length > 0` quand il manque (jamais
  « faux », qui aurait rangé chaque Équipe Thème parmi les personnes), à toute
  version, puisque aucune n'a changé.
- **La règle du préfixe renverse la suppression de `blocks.ts`** (`prefix: c.numbering
  ? c.prefix : null`) : préfixe et numérotation sont indépendants, d'où le tableau
  à quatre cases — c'est la case « préfixe, pas de numérotation » qui compte : toute
  boîte de la Catégorie porte une courte étiquette, et la pastille de la légende
  devient lisible sans décompte. Les tests qui figeaient l'ancienne règle ont été
  changés exprès, leurs titres nomment le renversement.
- **La décision 102 — « aucune opération n'est réservée au pointeur » — est
  *bornée*, non rompue.** Julien tranche qu'elle gouverne l'édition du planning,
  non ces dialogues : la **fusion n'existe qu'au glisser**, sans équivalent clavier
  (« Fusionner avec… » a été proposé puis écarté : deux chemins vers un acte
  destructeur sans confirmation doublent la surface où l'atteindre par accident).
  Le réordonnancement garde son jumeau clavier (flèches de ligne). Un lecteur qui
  verrait une opération pointeur seule dans ces dialogues pourrait croire à une
  dérive : c'est la portée écrite ici.

### Un risque accepté, nommé comme tel

**Une fusion ne demande pas de confirmation** (341). C'est le seul acte destructeur
de l'application que rien ne confirme, armé en reposant 0,3 s sur une ligne en
réordonnant. Le message transitoire (« X fusionnée dans Y — N activités
réaffectées ») est **toute** l'atténuation ; il est donc *porteur*, non décoratif :
si une tranche ultérieure le retire comme du bruit, le risque change de nature.
L'annulation (une seule entrée) est le filet.

### Écarts au ticket, tels que construits

- Le délai de fusion est de **0,3 s** (0,5 s au ticket), à la main.
- **Équipe sur équipe** : permis par le sélecteur « Ajouter un membre… » (qui
  propose personnes et équipes), non par le glisser, qui y est déjà réordonner ou
  fusionner.
- La pastille d'une Catégorie montre son préfixe (cinq caractères au plus), et le
  formulaire de numérotation est toujours là, grisé — le dialogue ne change pas de
  hauteur.
- Les listes s'éditent là où elles sont (ligne vide pour créer, ✕ et flèches sous
  le pointeur) ; les Responsables sont un tableau à deux régions défilantes.

## 2026-11-15 — Un cinquième bloc : la légende des Teams ; les groupes du ruban glissent

- **`teams`** rejoint `VIEW_BLOCKS` (en dernier : l'ordre des blocs existants ne
  bouge pas). Par défaut **masqué**, à **droite**, jamais imprimé ; on
  l'allume dans la liste Blocs du ruban. Il liste les Teams dans l'ordre du
  document, avec le compteur quand `view.responsibleCounts` est actif, et son
  crayon (en Édition) ouvre l'éditeur de Teams. Comme la légende et les
  Responsables il se remplit seul : sans Team, il n'est pas dessiné. Aucun
  changement de version : le champ est additif et optionnel.
- Un groupe du ruban qui s'ouvre ou se replie **glisse** (largeur animée 180 ms,
  contenu rogné, sans reflux du texte pendant le glissé ; ouvrir un groupe à la main
  le marque comme le plus récemment utilisé, pour que ce soit un autre qui cède) ; pas à la construction, pas avec `prefers-reduced-motion`.
  Purement visuel : l'arithmétique de repli utilise déjà les largeurs finales.

## 2026-11-15 — Éditeur de Responsables : quatrième retouche à la main

- Le délai de fusion revient à **0,5 s** (`MERGE_DWELL_MS`) : 0,3 s était trop court.
  Renverse la « troisième passe » ci-dessus.
- Le fantôme du glisser est centré sous le curseur.
- Colonnes : Abréviation et Nom gagnent 2 caractères, Rôle en perd 4 (l'éditeur garde sa largeur).
- Les membres d'une équipe s'alignent à 1,5 rem (une tabulation), non plus à 6,4 rem.

## 2026-11-20 — Impression et PDF : l'aperçu est la surface d'impression

Décisions **352 à 383**, journal : `.scratch/picasso-print/notes.md` ; spécification et
tickets : `.scratch/picasso-print/`. Tranche réservée par Julien au 2026-11-08, appelée
le 2026-11-15 avant la bibliothèque d'activités.

- **Un aperçu qui est le papier** (352–354). Un mode — le Board et ses panneaux cèdent
  la place à des *feuilles*, le ruban et la première rangée restent — et **le même
  peintre sert l'écran et l'imprimante** (`board/paint-sheets.ts`, alimenté par
  `layoutBoard` et par `board/print.ts`). Pas de second document, pas d'iframe.
- **Le papier dans le fichier** (367–369) : `view.paper` (A1–A5, orientation, quatre
  marges en mm), `view.print` (répétitions, ajustements, échelle, en-tête et pied de
  page, panneaux de papier, annexe). Rien ne bouge de version.
- **Deux icônes, quatre états** (363–366) ; « échelle des jours » est une cause dans un
  état et un effet dans trois, grisée quand elle est calculée ; un avertissement sous
  50 %, jamais un refus. Les Jours par feuille sont **remplis**, jamais choisis.
- **Une page grille** (358–362) ; jamais de coupure dans un Jour ; une activité à
  cheval est sur les deux feuilles ; la bande se répète vers le bas, l'axe vers la
  droite ; feuilles vers le bas puis vers la droite.
- **Les blocs sur le papier** (376–379) : un panneau de papier propre (`paperPlace`,
  taille propre) et `printOn`, ou l'annexe — exclusifs ; un bloc vide est écarté du
  papier ; la zone « Non imprimé » liste `printOn: 'none'` ; un glissé vers elle et
  « Retirer du papier » sont **une seule action du store**.
- **Le PDF est la boîte du navigateur** (382).

### Écarts

- **Retrait de `architecture.md` §6.** Les deux dessins que ce dépôt avait écrits —
  l'iframe cachée de Bento et le DOM vivant — sont écartés ; §6 est **réécrit**, non
  annoté, pour qu'un lecteur ne construise pas l'iframe, qui reste le **plan de
  réserve** non construit.
- **Les décisions 356 et 357 ont été suivies à la lettre, mais l'état de l'aperçu vit
  dans le shell** (`main.ts`), non dans `store.ts` comme la spécification le disait :
  c'est un état de lecteur, jamais d'historique. Le store ne porte que les actes
  (`setPaper`, `setPrint`, `setBlockPrint`, `placeBlocOnPaper`, `addAnnexe`,
  `removeAnnexe`, `placeBlocOnAnnexe`), chacun une entrée d'annulation.
- **`view.paper` / `view.print`** : la spécification disait « `view.paper` porte aussi
  les ajustements » ; la construction les a mis dans `view.print`, à côté, pour que
  `paper` ne soit que du papier.
- **L'en-tête et le pied de page** ont d'abord été trois champs fixes (le titre, deux
  textes libres ; la date, rien, « feuille x/y »), puis — à la demande de Julien, lors de
  la reprise à la main — **six champs libres**, chacun avec ses jetons, sa police, sa
  taille, son gras/italique/souligné et sa couleur, édités **à l'endroit où ils sont** (une
  fenêtre contextuelle au clic) et non dans le panneau. Aucun fichier n'ayant été
  distribué, l'ancienne forme (`headerTexts`) n'a pas de couche de compatibilité.
- **Glisser des blocs** : le DnD natif du navigateur, non les gestes à la main du
  Board — beaucoup moins de code pour un geste rare ; le fantôme et le surlignage sont
  ceux du navigateur, complétés par une zone en pointillés qui dit où le bloc tomberait.
- **L'origine de l'annexe est la boîte des marges**, l'en-tête et le pied de page
  s'y superposent : changer l'en-tête ne retire jamais un bloc en silence.
- **Retirer l'annexe ne perd rien** : ses blocs gardent leur `printOn` et reviennent sur
  les feuilles de la grille.
- **La zone « Non imprimé » liste aussi un bloc réglé pour s'imprimer mais vide**
  (une note sans texte), grisé et en pointillés : sinon il n'est ni sur le papier ni dans
  la liste, et se perd de vue. `unusedBlocs` reste exactement `printOn: 'none'`.
- Le fond de l'aperçu et du ruban tournent très lentement dans le spectre (un tour en
  vingt minutes) ; un détail d'ambiance sans effet sur le papier.

### Un risque accepté, nommé comme tel

**Changer le format du papier retire les blocs de l'annexe qu'il laisse hors de la
feuille** (378). Les millimètres ne se remettent pas à l'échelle, et un bloc dont le coin
haut-gauche n'est plus sur la feuille est retiré du papier — déclenché par une liste
déroulante. Soulevé comme une perte de données silencieuse et **réaffirmé** par Julien (« si
le bloc quitte la feuille, c'est le problème de l'utilisateur »). L'atténuation est
**porteuse**, non décorative : le changement de papier **et** les retraits qu'il cause sont
**une seule mutation** (`setPaperKeepingAnnexe`), donc **une seule entrée d'annulation** — un
`Ctrl+Z` rend le papier et tout l'agencement. Un test l'épingle
(`tests/annexe.test.ts`, « A PAPER CHANGE AND THE REMOVALS IT CAUSES ARE ONE UNDO ENTRY »).

### Conçu, puis écarté

- **Un mode « feuilles à assembler »** qui supprimerait le mobilier et réduirait les marges
  intérieures au plancher (362) : « la feuille peut être découpée ».
- **Des fractions plutôt que des millimètres, et des repères d'alignement plutôt que la
  grille de 5 mm** (377) : les millimètres entiers sur une grille de 5 font que toute
  coordonnée stockée est un entier.
- **« N jours par page » comme réglage** (365) : deux nombres pour une échelle, dont l'un
  perdrait en silence.
- **Une bibliothèque PDF côté client** (382) : 200 à 500 Ko dans un fichier qui promet d'en
  être un, pour un PDF moins bon que celui du navigateur.

### Non fait (tranche suivante, ou jamais)

La passe d'impression à la main de toute la tranche — un vrai tirage à chaque format et
orientation, les quatre états d'ajustement, un picasso 4 × 2 assemblé, les marges au
plancher, l'annexe sous un changement de format, les couleurs sans « graphismes d'arrière-plan »,
un thème sombre qui imprime clair, les compteurs des Responsables et les quatre combinaisons
préfixe/numérotation lus sur le papier — **n'a pas été faite par l'agent** : aucun navigateur ne
lui était accessible. Elle est à Julien.

## 2026-11-20 — Impression : ce que la passe à la main a changé

Suite de l'entrée « Impression et PDF » ci-dessus (qu'on n'édite pas) : la passe d'impression
de Julien a eu lieu et il en est satisfait ; elle a ajouté ou renversé ceci.

- **Renverse « tout bloc vide est écarté du papier » (379, 298) pour la note seule** : la
  note vide **atterrit** sur une feuille avec son titre et rien dessous — un chef qui la
  dépose la voit là et l'écrit ensuite. Légende, Responsables, À propos et Teams, qui se
  remplissent seuls, restent écartés tant qu'ils n'ont rien à dire. Un bloc réglé pour
  s'imprimer mais vide (hors la note) est **listé** avec les blocs non imprimés, grisé.
- **La zone se nomme « Blocs non imprimés »** ; elle accepte les blocs déposés depuis une
  feuille, et ses puces en sortent vers un bord de feuille ou l'annexe.
- **Les blocs se prennent par toute leur surface** (non par leur titre seul) ; au survol un
  liseré intérieur d'un pixel, que le rognage du panneau ne coupe pas ; une zone en pointillés
  dit le panneau où le bloc tomberait (en bleu clair même en thème sombre : la feuille est
  toujours claire).
- **Les panneaux de papier ont leur taille** (`view.print.panels`), tirés par le bord intérieur ;
  un panneau gardé pour la première feuille garde sa place sur toutes les feuilles pour que le
  planning ne soit pas décalé.
- **Sur le papier, les boîtes n'ont plus le relief de l'écran** (liseré lumineux, ombre portée) :
  il restait le filet d'un pixel de la décision 381, provisoire.
- **Le pied de l'aperçu** : à gauche les avertissements, **au centre un carrousel des feuilles**
  (clic = défilement jusqu'à la feuille, la feuille en vue est allumée ; l'annexe n'y est qu'un
  « A »), à droite le zoom d'écran sur deux rangées. Le récapitulatif est parti du pied de
  l'aperçu : il est sur le papier, dans le pied de page.
- **La porte du ruban dit « Fermer l'aperçu »** pendant qu'il est ouvert et reste active, même en
  Lecture ; « Orientation » suit « Imprimer… » et dit l'orientation du papier.
- Le ruban et le fond des feuilles font, très lentement, le tour du spectre (un tour en vingt
  minutes, par pas entiers).

## 2026-11-26 — Les annotations

Ce qui était la Catégorie « Texte » devient un objet : l'**annotation**. Spec et tickets :
`.scratch/picasso-annotations/` (grilling du 2026-11-25, cinq tickets).

- **Un objet à part, une liste à part.** `annotations` à côté de `activities` ; **format 3**.
  Une annotation a un Jour, une Piste facultative (absente = tout le Jour, comme une activité
  commune), un début, une fin, un `text` et un `align` (`left` par défaut ; l'alignement
  vertical est toujours en haut). Ni Catégorie, ni Responsable, ni Team. Elle ne quitte jamais
  son Jour et s'accroche à une Piste ou au Jour entier — jamais à plusieurs Pistes, pour éviter
  les bizarreries quand l'ordre des Pistes change.
- **Ouverture d'un fichier de version 2** (`upgradePlanning`, appelé à la lecture et à la
  restauration de l'historique) : les activités de Catégorie « Texte » (ce nom, couleur
  `transparent`) deviennent des annotations — même `id`, le `label` en `text` — et cette Catégorie
  est retirée, avec les entrées de bibliothèque qui la présélectionnaient. Aucun fichier des
  versions 1 ou 2 ne cesse de s'ouvrir.
- **« Texte » est un alias, plus une Catégorie.** Une entrée fixe « Texte → annotation » ferme la
  liste de Catégories de la fiche d'activité et le sous-menu Catégorie : choisie, elle transforme
  les activités en annotations (Responsables, Teams et Catégorie perdus ; annulable). Le menu d'une
  annotation offre « Transformer en activité » (le texte devient le nom).
- **Dessinée au-dessus, sans prendre de voie.** `layoutBoard` donne `annotations`, une liste
  **à côté** de `boxes` (écart avec la spec, qui disait « dans la même liste » : tout ce qui est
  indexé par activité reste intact) ; elles ne comptent dans aucune voie, donc une activité
  recouverte garde exactement sa boîte (testé). Sans boîte ni fond ; le texte est rogné à la boîte
  par un élément intérieur (les poignées dépassent de quelques pixels, comme pour une boîte). Un
  clic n'importe où dans leur rectangle les sélectionne et passe avant l'activité dessous ; leur
  cadre de sélection est dessiné un peu en retrait.
- **Création.** `T` : une ligne de haut, sur la ligne qui contient le **milieu** de l'activité
  sélectionnée (« au milieu » lu comme « la ligne du milieu », non comme une ligne exactement
  centrée) ; depuis une annotation, une ligne plus bas ; sans sélection ou avec plusieurs éléments,
  rien, et un message. **Un glissé de droite à gauche sur la grille vide crée une annotation**, de
  gauche à droite une activité ; le sens se décide **en direct** (contour pointillé dès que le
  pointeur passe à gauche du point d'appui, sans zone morte) ; la règle « un appui sans voyage ne crée
  rien » tient. « Nouvelle annotation ici » au menu de la grille vide.
- **La fiche d'annotation** : un champ texte, trois alignements (icônes, aussi larges que le champ),
  une croix en haut à droite. `Entrée` valide, `Maj+Entrée` fait un retour à la ligne, `Échap`
  abandonne. Un texte vide à la validation **supprime** l'annotation, et la sélection passe à
  l'élément précédent de la colonne, sinon au suivant, sinon à rien. Toute la fiche est une
  entrée d'annulation, la création comprise. **Pas de Ctrl+S dans la fiche.**
- **La hauteur grandit à la fermeture** : l'adaptateur mesure la hauteur du texte, la règle (pure,
  `grownEnd`) arrondit à la ligne supérieure, ne rétrécit jamais, et s'arrête au mur de la grille.
  Le `end` stocké reste la seule vérité. Pas de croissance sur plusieurs annotations.
- **Enchaînement, et un renversement.** `Ctrl+Entrée` valide et ouvre l'élément suivant de la
  planche, `Ctrl+Maj+Entrée` le précédent, **dans les deux fiches**, d'un type à l'autre.
  **`Maj+Entrée` ne chaîne plus dans la fiche d'activité** (il y valait « précédent ») : une touche,
  un sens. Le suivant est cherché avant l'écriture, pour qu'une annotation vidée n'empêche pas
  d'ouvrir la suivante.
- **Fiche sur plusieurs annotations** (`Entrée` sur une sélection d'annotations seules) : elle
  n'écrit **que ce qui a été touché**. Le texte reste éditable (un même texte à plusieurs endroits,
  « Réveil chefs »), montré « — » tant que les textes diffèrent ; l'alignement n'est allumé que si
  tous s'accordent ; une seule annulation ; pas d'enchaînement. Vider le champ ne vide pas les
  notes. Sur une sélection mixte, `Entrée` ouvre la fiche des activités.
- **Mêmes gestes que les activités** : déplacer, copier (Ctrl-glissé, `C`+flèche), redimensionner
  par le haut et le bas, basculer entre sa Piste et le Jour entier (bord latéral, `E`+flèche),
  couper, copier, coller, supprimer. Le lasso prend les deux sortes ; une sélection mixte se
  déplace comme un bloc ; Catégorie, Responsable, Team et l'alias n'agissent que sur les activités
  de la sélection. `Ctrl-clic` et `Maj-clic` font des sélections mixtes.
- **Flèches** : les annotations sont sur le chemin d'une colonne — par début, **une activité avant
  une annotation à début égal**, puis durée, puis id ; une annotation sur le Jour entier est sur le
  chemin de chaque colonne du Jour. Une annotation sur une Piste masquée ne s'atteint pas.
- **Impression** : découpée comme les activités (sur les deux feuilles d'une coupe, rognée, son texte
  sur chacune), peinte au-dessus, **en noir**. Les vignettes du carrousel restent « activités
  seules » : les annotations n'y figurent pas.
- **Aide** : « Nouvelle annotation » (`T`) et une section « Fiches » listant les touches des deux
  fiches. Le menu contextuel : « Nouvelle annotation ici » partout où « Nouvelle activité ici » est,
  et le menu d'une annotation (Éditer, Alignement, Transformer en activité, Couper, Copier, Coller,
  Étendre à toute la journée / Contracter, Supprimer).

### Écarts avec la spec

- Les annotations sont dans `layout.annotations`, non dans `boxes` (voir plus haut).
- Le menu d'une annotation propose l'alignement en **sous-menu** (trois choix, coché), non en trois
  entrées à plat.
- L'entrée « Étendre à toute la journée » n'est offerte que pour **un** élément.

### Non fait

La **passe à la main dans un navigateur** — le dessin des annotations, leurs poignées sous un doigt,
le clone d'un glissé, la fiche, l'impression et l'aperçu à 100 % et 300 % — **n'a pas été faite par
l'agent** : elle est à Julien. Les noms `activityId` / `data-activity-id` portent maintenant aussi des
ids d'annotation ; ils n'ont pas été renommés.

## 2026-11-26 — Annotations : la passe à la main est faite

Suite de l'entrée « Les annotations » ci-dessus (qu'on n'édite pas) : Julien a fait la passe à la main
dans un navigateur — le dessin, les poignées, le glissé, les fiches, l'impression — et **tout est bon**.
Elle n'a changé que ce qui est déjà consigné ci-dessus (la croix de la fiche en haut à droite, des
boutons d'alignement en icônes aussi larges que le champ, un seul cadre de sélection, le texte rogné
à la boîte, pas de `Ctrl+S` dans la fiche, la sélection gardée quand une annotation est vidée).

## 2026-12-01 — Ce que Bento a corrigé depuis le fork, et qu'on reprend

Le noyau de Picasso date du 16 août 2026 environ (les fichiers de `kernel/` étaient alors ceux de
Bento, `bento/main` d'alors). Depuis, Bento a corrigé plusieurs défauts de ce même noyau. Julien a
demandé le 2026-12-01 de reprendre ceux qui touchent Picasso, après lecture des diffs complets, pas
des seuls titres. Quatre changements ; tout le reste de ce qui a bougé chez Bento (identité,
annuaire de partage, applications natives, `launchQueue`, primitives `kernel/ui/`) ne concerne pas
un fichier qu'on ouvre depuis `file://`, et n'est pas repris. Chaque changement du noyau est
indiqué avec le numéro de la PR de Bento, pour qui voudra relire la discussion.

### 1. Une modification faite pendant l'écriture n'est pas « enregistrée » (Bento #579, adapté)

**Le défaut.** `run()` (`main.ts`) attendait l'écriture du fichier, puis appelait
`store.markSaved(result.doc)`. Or `markSaved` *remplaçait* le planning courant par le document
écrit et plaçait le point « propre » sur la pile : une modification faite pendant l'écriture (un
glissé, une frappe) était donc jetée du planning, ou — dans l'autre sens — comptée comme écrite
alors qu'elle ne l'était pas. C'est la course que Bento avait nommée dans #579 (« every app cleared
its dirty flag AFTER an async file write »).

**Ce qu'on a fait, et pourquoi pas la `SaveQueue` de Bento.** La `SaveQueue` de Bento copie le
document avant l'écriture et demande `isCurrent()` à l'accusé de réception. Chez nous, le magasin
est déjà une suite d'instantanés *immuables* (2026-10-07) : l'instantané envoyé est un objet qu'on
peut retrouver sur la pile par identité, sans copie. `markSaved(doc, sent)` prend donc, en plus,
le document dont l'écriture est partie (`store.doc` au début de `run()`) :
- si le planning n'a pas bougé, comme avant ;
- s'il a bougé, **le planning courant est gardé tel quel**, et le point « propre » va là où est
  `sent` sur la pile — dans le passé (la modification faite pendant l'écriture reste non
  enregistrée, et un Ctrl+Z la défait jusqu'à « propre »), dans le futur (un Ctrl+Z pendant
  l'écriture : « propre » revient au Ctrl+Y), ou **nulle part** si `sent` a été défait puis écrasé
  par une autre branche (honnêtement sale, comme `NEVER`, 2026-10-07).
Sans `sent`, le comportement ancien est inchangé (les appels des tests existants).

**Écart.** `modified` : le document écrit porte un nouvel horodatage ; quand le planning a bougé
entre-temps on ne le met pas dans le planning courant (il le sera à l'enregistrement suivant,
qui re-tamponne de toute façon). `onDisk` (ce qui est sur le disque, pour tamponner) garde, lui,
le document écrit.

Gardes : trois tests à la fin de `tests/editing.test.ts`.

### 2. Un fichier qu'un autre programme a changé n'est jamais écrasé (Bento #905)

**Le défaut.** Un picasso vit sur un disque, une clé USB ou un dossier synchronisé : d'autres
programmes y touchent (un tableur, un client de synchronisation qui fusionne deux copies, un
second onglet). `saveFile` écrivait par le handle tenu sans regarder, et remplaçait en silence
ce qui y avait été écrit entre-temps.

**Le mécanisme, repris tel quel** (`kernel/src/save.ts`, section « outside edits »). Le fichier
tenu porte une *empreinte* — `lastModified` et `size`, tels que le système de fichiers les
rapporte par `getFile()` — relevée après chacune de **nos** écritures, comparée avant la suivante.
Si l'une des deux a bougé : l'écriture n'a pas lieu, le handle cesse d'écrire
(`fileChangedOnDisk()`), les écouteurs d'`onFileChangedOnDisk` l'apprennent, l'écriture jette
`FileChangedOnDiskError`. L'application choisit : `readDiskVersion()` (le texte du disque, puis
`accept()`) ou `keepMineOverDisk()` (écraser une fois, exprès). Deux points qui sont les
subtilités de Bento et qu'on garde :
- **on compare à ce que le disque a répondu après notre écriture, jamais à l'horloge** : certains
  systèmes de fichiers arrondissent l'heure (FAT à 2 s) et une empreinte tirée de l'horloge
  crierait au loup à chaque enregistrement ; le test simule un disque à 2 s ;
- **toutes les lectures et écritures du fichier tenu passent une à une** (`heldTask`) : une
  seconde écriture ne prend jamais la première pour une modification extérieure.

**Ce que ça ne voit pas** (écrit chez Bento, vrai chez nous) : un handle dont `getFile()` ne
donne pas d'empreinte est écrit sans contrôle, comme avant ; une modification qui tombe entre le
contrôle et l'écriture est perdue, comme avant ; les écritures vers un fichier qu'on vient de
faire choisir (premier enregistrement, copie) ne sont pas contrôlées, le sélecteur ayant déjà
demandé. L'historique IndexedDB (le *live head*, 2026-10-18) n'est pas concerné.

**Ce qu'on a adapté.**
- Pas de `launchQueue`, pas de handle mémorisé : Picasso n'obtient un handle que par le sélecteur
  (premier enregistrement) — la baseline est prise juste après cette écriture.
- `FsFileHandle.getFile` est maintenant dans le type ; `adoptFileHandle` (jamais appelé par
  l'appli aujourd'hui) prend la baseline à l'adoption.
- `applyUpdateInPlace` (`update.ts`) vérifie le fichier **avant** d'écrire la copie de secours :
  une copie de secours à côté d'une mise à jour refusée ne ferait qu'induire en erreur.
- **L'interface est de Picasso** (`main.ts`, `askDiskChanged`, `loadDiskVersion`) : un message
  persistant et une fenêtre à trois voies — *Annuler* (rien ne change ; le prochain
  enregistrement redemande, le noyau refusant tant qu'on n'a pas choisi), *Charger la version du
  disque*, *Garder la mienne et remplacer*. Charger la version du disque la lit comme à
  l'ouverture (`planningFrom`, donc validée et mise à niveau), la prend comme planning en **une
  étape annulable** (`restoreDoc`, puis `markSaved` : c'est l'état du disque, donc propre), si bien
  qu'un Ctrl+Z rend le travail du leader. Un fichier illisible ou invalide n'est pas chargé et le
  dit.

**À reprendre avec la collaboration en direct** (Julien, 2026-12-01). Quand deux personnes
éditent à la fois et que l'une enregistre, un changement du fichier sur le disque est **voulu**,
pas une intrusion : ce sera le même mécanisme, avec une règle de plus (« ce changement vient de
la session de synchronisation : on le prend comme baseline sans demander »). Il ne faut pas poser
la fenêtre ci-dessus devant un enregistrement qui vient d'un pair. C'est une tâche de la tranche
de synchronisation ; le noyau offre déjà `keepMineOverDisk()` et `readDiskVersion().accept()`
pour cela.

Gardes : `kernel/src/disk-change.test.ts` (disque fictif à 2 s : pas de fausse alerte sur nos
écritures, détection, refus persistant sans réessai, un seul événement, « garder la mienne »,
« charger celle du disque », fichier disparu, handle sans empreinte, handle neuf). **La passe dans
un navigateur n'a pas été faite par l'agent** : le dialogue et la lecture de la version du disque
(`main.ts`) sont à essayer à la main — enregistrer, modifier le fichier avec un éditeur de texte,
enregistrer de nouveau.

### 3. Jamais de NUL brut dans un fichier enregistré (Bento #1028)

Là où l'enregistrement écrit du texte du document *hors* du JSON échappé — le `<title>` et
l'aperçu —, un U+0000 est écrit U+FFFD, ce qu'un navigateur en montre de toute façon. Le bloc de
données n'a rien à faire : le JSON échappe les caractères de contrôle. Pourquoi : `outerHTML`
écrit le NUL brut dans le titre ; un nom d'activité collé depuis un tableur peut en porter un ;
et un hôte ou une porte qui refuse tout fichier contenant un NUL brut ne reconnaîtrait plus la
propre sauvegarde de l'auteur. Le titre du planning est le seul texte du document qui sorte du
JSON aujourd'hui (l'aperçu n'est pas fourni par Picasso, mais le correctif y est aussi, pour le
jour où il le sera). Garde : `noNul` dans `disk-change.test.ts`.

### 4. Les surcharges de développement ne se lisent plus depuis un stockage partagé (Bento #520, #423)

- **`sharedStorageOrigin()`** (`net.ts`) : vrai sur `file://` et sur une origine opaque, où
  `localStorage` et IndexedDB sont partagés par tous les fichiers locaux. `picasso-update-url`
  (`update.ts`) et `picasso-sync-url` (`sync/online.ts`) ne sont lues que si elle est fausse : sans
  cela, un fichier local malveillant pouvait y poser une valeur et détourner le *prochain* picasso
  ouvert vers un serveur hostile (la signature empêche une fausse mise à jour, pas la
  rétrogradation ni le détournement). Le développement passe par `localhost`, une vraie origine,
  donc `npm run dev` ne change pas. Gardes : `kernel/src/origin.test.ts`.
- **`AppConfig.publicKeyJwk` et `.syncHost`**, facultatifs : le jour où Picasso a sa paire de clés
  et son relais, ils se règlent par `configureApp()` au lieu de se faire en patchant le noyau.
  Absents, comportement inchangé — **la clé embarquée est toujours celle de Bento**, voir
  `docs/RELEASING.md` : générer la paire reste à faire avant toute première distribution, et
  `publicKeyJwk` est l'endroit où la mettre.

### Écarts, et ce qu'on n'a PAS repris (et pourquoi)

- **Les poignées de fichier mémorisées entre deux ouvertures** (Bento #533, #696) : désactivées
  par Bento lui-même sur `file://`, qui est notre cas d'usage (IndexedDB y est partagé par tous
  les fichiers locaux : un handle y serait une capacité d'écriture lisible par un autre fichier).
  Inerte chez nous tant que Picasso ne se sert pas d'une vraie origine. À reprendre alors, avec
  ses gardes (clé = `docId` + nom de fichier ; pas de reconnexion sans nom).
- **« Enregistrer une copie » qui ne déplace pas l'éditeur** (`'copied'`, #705) : le choix de
  Picasso est inverse et assumé (2026-10, le copie armée *devient* le document, avec son
  identité et son historique).
- **`recoveryLooksOlder`** (#705) : la restauration de Picasso est plus stricte (le contenu doit
  partir *exactement* du fichier ouvert, 2026-10-18).
- **Ne pas écrire `collab` dans l'historique** (#520) : l'historique de Picasso
  (`history.ts`) écrit le document entier, `collab` compris — champ opaque, que rien ne remplit
  encore. Le jour où la synchronisation le remplit (clés de la salle, clés privées), il faudra le
  retirer *avant* d'écrire dans IndexedDB (partagé entre fichiers sous `file://`) et le reprendre
  du fichier ouvert à la restauration, comme Bento. Ne pas le faire maintenant : ça touche le
  hachage de contenu de l'historique, et il n'y a encore rien à protéger. **À faire en tête de
  la tranche de synchronisation.**
- **Le relais et `kernel/src/sync/`** : plusieurs corrections chez Bento (un *fork* renvoie son
  instantané aux pairs qui arrivent ensuite #608, la présence survit à un onglet en arrière-plan
  #534, un envoi de blob par ressource #955…). Pas lues en détail ici : c'est la tâche suivante.

## 2026-12-02 — Avant la synchronisation : ce qu'on a ajusté, et ce qu'on a seulement écrit

Julien a demandé une revue de ce que Bento a fait de la synchronisation depuis le fork, et d'ajuster
le code existant « en sachant qu'il va changer ». La revue est dans `docs/collab-design.md`, section
« Avant de brancher » (quinze points, dont plusieurs sont des **décisions à prendre avant d'écrire**,
pas des détails : l'annulation, la forme du document, ce que le fichier partage). Ce qui a été
changé dans le code, parce que c'est petit, indépendant, et ne devient pas faux quand la
synchronisation arrivera :

- **Une restauration, un Ctrl+Z et « charger la version du disque » reprennent le contenu, jamais
  l'identité** — `docId` et `collab` du planning ouvert (`withLiveIdentity`, `history.ts` ;
  `underLiveIdentity`, `store.ts`). Pourquoi : chez Bento, annuler après « arrêter le partage » le
  rétablissait, annuler après « renouveler les clés » ramenait les clés révoquées, et une entrée
  d'historique déposée sous `file://` pouvait déplacer le fichier vers un salon de son choix (#605,
  #611). Aucun effet visible aujourd'hui : rien ne remplit `collab`. `history.restore` et `.take`
  prennent donc le planning ouvert en second argument.
- **L'historique n'écrit plus `collab` dans IndexedDB et son hachage de contenu l'ignore** — le
  point qu'on avait laissé ouvert le 2026-12-01. `collab` porte les clés du salon, IndexedDB est
  partagé par tous les fichiers locaux sous `file://`, et `collab.sync` change à chaque
  enregistrement : sans cela le bandeau de récupération s'offrirait à tort. Les entrées déjà
  écrites ne changent pas de hachage (elles n'ont pas de `collab`).
- **Deux corrections du moteur de présence reprises** (Bento #534, #608), additives sur le fil :
  une présence qui survit à un onglet en arrière-plan (TTL 75 s, battement au changement de
  visibilité, champ `away`) ; un *fork* hors ligne qui renvoie son instantané aux pairs arrivés
  ensuite.

**Ce qu'on n'a PAS fait, exprès** : la forme du document, l'annulation, l'adaptateur, le verrou
lecteur, l'`allowlist` par classe de champ, `heal`. Chacune dépend d'une décision que la revue
pose et que Julien doit prendre. Écrire un adaptateur « qui marche » avant, c'est mutater les
instantanés du magasin (point 1 de la revue) et le découvrir en production.

## 2026-12-13 — Nouveau picasso, identité du document, et « Mettre à jour » : la première release publiée

La douzième tranche, et la première qui **sort du dépôt** : `0.10.0` est signée, publiée sur
GitHub Pages, et un fichier `0.9.0` posé sur un disque s'est mis à jour tout seul depuis le canal
publié, planning, historique et identité intacts (passe à la main de Julien, 2026-12-13). Le log de
la tranche est `.scratch/picasso-new-and-update/notes.md` (décisions 384–422) ; la spec et les onze
tickets sont dans le même arbre.

### Écarts — ce que cette tranche renverse ou assume

- **« Enregistrer sous… » est retiré, pas câblé.** Il était dans la table des commandes depuis la
  tranche du ruban, mort, en attendant d'être branché. Le brancher aurait donné à deux fichiers d'un
  disque partagé le même `docId` — ce sur quoi l'historique, le garde-fou des 21 jours et (la
  tranche suivante) le salon de collaboration sont tous indexés. Fichier compte donc quatre
  commandes et pas cinq : *Nouveau picasso…*, **Enregistrer**, *Éditer une copie…*, *Historique…*.
  Ce que « Enregistrer sous… » aurait dû être, c'est « Éditer une copie… », qui frappe une identité
  neuve (décisions 402, 404, 416).
- **Le garde-fou ne demande plus « ce fichier ou une copie ? » mais « est-ce le même planning ou un
  nouveau ? »**, ce qui renverse les notes 280–286 de la tranche du ruban. La raison est un geste
  réel : un chef duplique un fichier dans son explorateur — c'est comme ça qu'un planning de camp a
  toujours été copié — et les deux fichiers revendiquent alors une seule identité. Trois réponses à
  la première personne, et pas deux (décision 405).
- **« Mettre à jour… » est dans Aide, pas dans Fichier**, ce qui renverse la note 323 de la tranche
  du ruban. Ce bouton agit sur le **programme**, pas sur le planning ; Aide est aussi l'endroit où
  l'on va voir quelle version on a (décision 393).
- **La vérification au lancement reste activée par défaut**, contre la lecture « rien ne part sur le
  réseau sans action explicite » du *Product philosophy* de `CLAUDE.md` — j'avais recommandé
  l'inverse, Julien a tranché autrement, et la décision 398 lui donne raison : c'est ce qui prévient
  un chef qui imprimerait depuis une version de plusieurs mois. Une vérification est un GET nu —
  aucun identifiant, aucune télémétrie — et elle se coupe dans À propos (décision 393).
- **La synchronisation asynchrone sort de la feuille de route** (décision 385) : le but est
  plusieurs chefs sur **le même fichier**, en direct, tant qu'il y a du réseau. Fusionner deux
  fichiers qui ont divergé n'est plus promis. `docs/collab-design.md` le dit maintenant dans ses
  non-objectifs, et **la machinerie hors ligne de `kernel/src/sync/` reste en place, dormante** :
  la décision est révisable, et jeter du code qui marche pour une préférence qui peut changer serait
  absurde.
- **La courbe de signature passe de P-256 à ECDSA P-384 / SHA-384** (décision 422, demandée par
  Julien le jour même de l'avis de la NSA du 2026-12-02, qui ne garde P-256 sur aucune de ses listes
  approuvées). Pourquoi pas mieux : un picasso vérifie sa propre mise à jour **depuis `file://`,
  sans dépendance**, donc le choix se limite à ce que WebCrypto implémente — ML-DSA n'y est dans
  aucun navigateur, et Ed25519, que le même avis omet, n'achèterait rien. **La clé embarquée de
  Bento a disparu** au lieu d'être remplacée : le noyau n'en porte plus aucune, et un build à qui
  `configureApp()` n'en donne pas **ne vérifie plus rien et le dit**. Le danger que `CLAUDE.md`
  signalait depuis la reprise est levé.
- **Quatre amendements venus des passes à la main de Julien**, tous dans `docs/` par ce texte et
  dans les Comments des tickets 03, 05 et 07 :
  - le dialogue d'identité a été **refondu sur ses mots** (2026-12-05) : première ligne = l'état du
    fichier avec le seuil en semaines, trois boutons empilés centrés avec rien entre eux, une note
    unique sous les trois disant ce qu'une identité emporte, et le nom demandé dans un **second**
    dialogue ;
  - la recommandation d'un navigateur Chromium se dit **à l'entrée en Édition**, une fois par
    session, et plus seulement à la création d'un fichier ;
  - le curseur d'Édition **dit pourquoi il ne bouge pas** quand l'historique propose un travail
    retrouvé : il renonçait sans un mot, ce qui a bloqué sa passe ;
  - une copie armée **refuse** la mise à jour au lieu d'en être avertie — une phrase ne suffisait
    pas, l'écriture partait dans le fichier original puis la session se disait enregistrée.

### Le risque assumé, nommé comme tel

**« Ce n'est pas un nouveau planning » suivi d'un enregistrement REMPLACE le fichier ouvert.**
C'est le but — un fichier dupliqué devient un planning à lui seul, sous une identité neuve — mais
c'est aussi la seule branche de l'application où un geste de lecture mène à écrire par-dessus le
fichier qu'on vient d'ouvrir. Les atténuations, et il n'y en a pas d'autres :

- le bouton le dit en toutes lettres (« Ce planning est déjà une nouvelle copie d'un autre
  planning »), et le dialogue de nommage qui suit porte la phrase « en enregistrant, vous
  **remplacerez** ce fichier », le mot en gras et en couleur d'alarme ;
- la question ne se pose qu'une fois, et seulement sur un fichier que **cette machine** n'a pas
  édité depuis trois semaines, ou jamais ;
- l'historique de l'ancien `docId` **n'est pas touché** (décision 407) : le travail d'avant reste
  récupérable sur cette machine, sous l'ancienne identité ;
- la troisième réponse — « ne pas modifier ce planning et éditer une copie » — est celle qui ne
  touche à rien, et c'est elle qui a le focus à l'ouverture du dialogue.

Ce qui n'existe pas, et c'est le risque : **aucune sauvegarde automatique du fichier avant ce
premier enregistrement**. Entre la ré-identification et la première écriture, la tête vive de
l'historique est déjà écrite sous la nouvelle identité alors que le fichier sur le disque porte
encore l'ancienne (ticket 05, `## Comments`) ; la première sauvegarde referme la fenêtre.

### Ce que la tranche a construit

- **`model/seed.ts`** (pur) : `newPlanningFrom` et `copyPlanningFrom` — toute la table de ce qui
  passe d'un planning au suivant, comme une fonction sur des données. Les réglages de papier,
  d'impression et d'affichage voyagent **toujours** ; les catégories, responsables, teams,
  définitions de champs et pistes sont **cinq cases décochées** ; les activités et les annotations ne
  passent que par la copie (décisions 410, 411). `withoutCollab` est exporté pour le seul chemin qui
  frappe une identité dans la coquille : l'enregistrement d'une copie armée (décision 408 — **aucune
  identité frappée n'hérite des clés**).
- **Deux portes, un seul flux** : `chrome/new-planning.ts` pose la question du travail non
  enregistré, le formulaire, le sélecteur de fichier, puis **cette fenêtre devient l'autre
  planning** — propre, en Édition, sans question d'identité sur un document qu'elle vient de
  frapper. « Éditer une copie… » est le même flux avec d'autres valeurs par défaut et une case
  « vider le planning » (tickets 03, 04).
- **Le garde-fou** (`gate.ts`, pur) et ses deux dialogues ; **`update.ts`** (pur) et
  `chrome/update.ts` : ce qu'un bouton de mise à jour dit, ce qu'une copie de secours s'appelle, où
  vont les « Nouveautés », et la notice qui ne s'efface pas quand un fichier a été écrit par une
  version plus récente (décision 399).
- **Une seule version dans le fichier** (décision 392) : `package.json` → `build.mjs` →
  `__PICASSO_VERSION__` → `configureApp({ version })`. Avant cette tranche, le noyau lisait un
  define que le build n'injectait jamais, comparait donc contre `'0.0.0'`, et **aurait accepté
  n'importe quel manifeste**. Un build qui ne sait pas se nommer refuse désormais tout.
- **Le sélecteur de langue** dans À propos (Français · English), retenu par machine, jamais dans le
  document (décisions 400, 401).
- **La fabrique** : `scripts/keygen.mjs`, `scripts/release.mjs` (construit, hache, signe, assemble
  — et **s'arrête**), `scripts/pages.ts` et ses tests, le site de `site/`, et `docs/RELEASING.md`
  réécrit de « ce qu'il reste à construire » en « comment publier ». Le bouton Aide, mort depuis la
  tranche du ruban, ouvre le site.
- **Le canal est Pages, et ne peut pas être Releases** (décision 387) : un asset de release
  redirige vers un hôte dont la réponse ne porte aucun `Access-Control-Allow-Origin`, et un fichier
  ouvert en `file://` a une origine opaque — le `fetch` meurt en CORS. **Et l'URL du manifeste est
  permanente** (décision 390) : un fichier ne peut être mis à jour qu'en atteignant l'adresse avec
  laquelle il est né, donc déménager le site est une release à soi seul, suivie d'une redirection
  éternelle.


## 2026-12-13 — Trois corrections : la langue, le clavier dans les listes, le titre

**La langue sort d'À propos** : son bouton dans le ruban (Aide, icône globe)
et son dialogue, « Langue de l'interface ». On cherche la langue sous son
propre nom. `about.ts` et ses tests ne bougent pas — seul l'endroit où le
picker s'affiche change.

**Les dialogues de listes se parcourent comme un tableur** (les trois à la
fois : c'est `chrome/list-dialog.ts`, générique). Tab longe les cellules puis
passe à la ligne, ligne vierge comprise ; ↑/↓ vont à la même colonne une ligne
plus loin, la colonne visée étant mémorisée le temps du déplacement ; Entrée
descend d'une ligne ; **Ctrl+↑/Ctrl+↓ déplacent la ligne et Ctrl+Suppr la
supprime** (choix de Julien). Deux choses à savoir avant d'y toucher : les
trois outils d'une ligne (↑ ↓ ✕) sont **hors de l'ordre de tabulation**, sans
quoi Tab s'arrête sur des boutons qui n'existent que sous le pointeur — d'où
les touches ci-dessus, seule façon de les atteindre au clavier ; et l'écoute
est **un seul `keydown` en phase de capture**, parce que chaque champ arrête
les touches qu'il a traitées et qu'un écouteur en bouillonnement ne les
entendrait jamais.

**Un clic dans le planning écrit le titre.** Le champ s'écrivait sur `blur`,
ce qui couvrait tout sauf le tableau : sa pression supprime son défaut pour
tenir le geste, donc le focus ne bougeait pas et le nom tapé était perdu. La
pression écrit le titre **et n'est que ça** — la règle déjà écrite au-dessus
pour une note en cours de frappe. Pas dans l'écouteur `pointerdown` global de
`window` : il tourne avant que le geste existe, et écrire repeint le tableau
sous la main.

## 2026-12-14 — Le trait de l'axe des heures, et les notifications

**Le trait qui montre la future largeur de l'axe se dessine contre l'axe qu'on
voit.** Deux suppositions fausses, toutes deux dans l'adaptateur DOM :
`grabEdge` posait `edgeX: 0` (« le bord droit de l'axe est là où les colonnes
commencent »), ce qui a cessé d'être vrai avec les **jours fantômes** — un
talon de Jour se tient entre les deux en Édition, donc `edgeX` vaut
`-largeurDuTalon` ; et l'axe est **`position: sticky`**, donc sur un planning
défilé il n'est plus où la mise en page l'a laissé et son trait ajoute le
défilement. Le trait d'une colonne de piste ne colle à rien et reste en espace
de contenu. C'est le danger inter-tranche annoncé le 2026-11-04 : non pas
`measure` qui lit le fantôme de travers, mais un bord qui faisait comme s'il
n'existait pas.

**Les notifications se voient** : un cran de plus sur l'échelle de type, un
contour de 2 px, un peu plus de marge, et surtout une **entrée en glissant
depuis la droite** (280 ms) — le mouvement attrape un œil posé sur le tableau,
un fondu non. Sous `prefers-reduced-motion` le message apparaît sans voyager.
CSS seul : l'élément est créé puis inséré, l'animation part toute seule.

## 2026-12-14 — Synchronisation, ticket 01 : deux répliques convergent sur les activités

*Tranche `picasso-sync` (spec et tickets : `.scratch/picasso-sync/`). Ce ticket pose
le banc principal de la tranche — la « salle de répliques » — et les fondations de
l'adaptateur. Rien n'est encore branché à l'application : `main.ts` ne connaît pas
`attachSync`. Décisions numérotées à partir de 423.*

**Décision 423 — l'adaptateur copie, puis remplace.** Le moteur ne sait que muter ; le
magasin ne laisse jamais changer un instantané. La session reçoit donc un *miroir* du
planning (`src/sync/wire.ts`) qu'elle mute à sa guise ; un lot distant donne, par
`fromWire`, un planning **neuf** que le magasin prend par `applyRemote` : état courant,
pas une entrée d'annulation, aucune pile touchée. Dans l'autre sens, chaque état local
est recopié dans le miroir (`toWire`) et la session le diffe contre son ombre. La forme
« fil » n'existe que sur le fil : le fichier et la mémoire gardent leurs tableaux. Le
noyau (`kernel/src/sync/`) n'est pas modifié.

**Décision 424 — la position d'une activité voyage d'un bloc.** `geo` = Jour, Piste,
début, fin, une seule valeur, un seul registre : un déplacement et un
redimensionnement simultanés donnent l'un des deux gestes entiers. Le reste (nom,
Catégorie, listes de Responsables et d'Équipes) a chacun son registre, donc deux
modifications de choses différentes survivent toutes les deux.

**Décision 425 — la suppression l'emporte, et ce qui reste orphelin disparaît en
silence.** C'est le moteur qui tranche la course ; `repairPlanning`
(`src/sync/repair.ts`) rétablit ensuite ce que la fusion a laissé invalide, par les
règles de suppression du modèle appliquées à des identifiants déjà partis. Aucun message :
la planche ne se remplit pas de commentaires sur les décisions des autres.

**Décision 426 — une réparation est déterministe.** Elle ne crée un identifiant que dans
un cas — il ne reste plus aucune Piste, ou plus aucun Jour — et le dérive du `docId`,
jamais d'un tirage. Deux répliques qui réparent en même temps font une seule chose ; la
réparation part comme une modification ordinaire (réécrite dans le miroir, puis
envoyée). Le planning que le magasin annonce est valide après chaque lot distant : le
banc le vérifie à chaque annonce.

**Décision 427 — le compteur de révision.** `store.revision` ne fait que croître : une
mutation locale, un undo, un redo, une restauration, un `markSaved` qui prend un autre
document, une application distante. Il servira (ticket 03) à dire si le document envoyé
à l'écriture est encore le document courant, là où l'identité dans la pile d'annulation
ne suffit plus dès que d'autres éditent.

**Ce qui n'est pas fait ici, exprès.** Les champs d'en-tête, la bibliothèque et ce que
`view` partage (papier, impression) voyagent comme valeurs entières ou pas du tout
(`view` reste local) en attendant le ticket 02 ; « enregistrer » sous des éditions
distantes est le 03 ; l'annulation par rebasage est le 04 — jusque-là, un undo après un
lot distant restaure bien un instantané périmé, et c'est la raison pour laquelle le banc
n'annule pas ; la présence et la salle dérivée sont le 05. L'adaptateur vit dans son
propre projet TypeScript (`tsconfig.sync.json`, avec le DOM et les types de node)
parce que la session du noyau veut `window` et un `BroadcastChannel` : le projet du modèle
reste sans DOM, comme l'impose 2026-09-09.

**Pourquoi un banc de répliques réelles.** Les tests parlent au magasin comme le fait le
shell (clic, touche), avec la vraie session et le vrai adaptateur, par un réseau factice
qui retarde, double, désordonne et coupe. Tout l'aléa vient d'une graine, y compris les
identifiants d'acteur et ceux que le modèle crée : un échec se rejoue. Les tests
d'atomicité et de réparation ont été vérifiés en cassant le code (valeur de position
éclatée ; réparation désactivée) : ils échouent.

## 2026-12-14 — Le relais de Picasso : éphémère, 24 heures, cinq compteurs

*Ticket 06 de la tranche de synchronisation (`.scratch/picasso-sync/`). Les numéros de décision se
donneront quand le `notes.md` de la tranche sera écrit.*

**Décision :** `server/sync-worker/` devient le relais de Picasso, construit et essayé en local
(`wrangler dev`), **pas déployé** (ticket 10).

- **Éphémère.** Le journal chiffré et le dernier instantané chiffré d'une salle disparaissent **24 heures
  après la dernière connexion** (Bento : 30 jours d'inactivité). Chaque connexion repousse l'échéance de 24
  heures pleines ; une salle où quelqu'un est connecté n'expire pas (l'alarme se reprogramme) ; l'échéance
  repart quand la dernière personne s'en va. Les messages ne repoussent plus rien.
- **Plafond d'octets** par salle : 8 Mio de journal (Bento : 96). Un instantané remplace les opérations qu'il
  couvre, rend leurs octets et est admis même dans une salle pleine. **Ajout :** un instantané dont `q`
  dépasse le dernier numéro émis est ignoré — il aurait caché à tout nouvel arrivant les opérations
  suivantes.
- **Salles non signées** : tout nom qui ne commence pas par `w`. Le chemin signé est inchangé. **Le contrat
  pour le ticket 05 :** les salles dérivées du fichier portent le préfixe `d`, sinon un hash commençant par
  `w` serait pris pour une salle signée.
- **Cinq compteurs par jour (UTC)**, dans un second objet durable `Stats` : salles ouvertes (une salle compte
  une fois par jour où elle sert), pic de personnes simultanées dans une salle, salles par taille (1, 2, 3, 4,
  5+), trames, octets. Rien d'autre n'entre : `Stats.record` copie ces champs et ignore le reste ; aucun
  identifiant de fichier, aucune adresse, aucun pseudonyme, et un test le vérifie. Lecture par
  `GET /stats` avec un secret `STATS_TOKEN`, route fermée sans lui. Journalisation coupée dans
  `wrangler.toml`. Historique borné à 400 jours.
- **Retraits :** les routes et le stockage de blobs (R2) de Bento — Picasso n'a pas d'assets, `/b/…` répond
  501 — et le domaine `sync.bento.page`. Le Worker s'appelle `picasso-sync`.
- **Le second siège de test** est `server/sync-worker/src/relay.test.ts` : `Room` et `Stats` sur un
  stockage en mémoire, une horloge et des sockets factices (`new Room(state, env, { now, byteCap, stats })`,
  `room.join(url, socket)`). `npm test` et `npm run typecheck` l'atteignent.

**Pourquoi :** le fichier est la capacité, le relais n'est qu'un facteur : il n'a aucune raison de garder
quoi que ce soit plus d'un jour après le départ des gens, et des statistiques d'usage (la collaboration
sert-elle ?) ne demandent que des nombres. Un compteur qui ne peut pas contenir d'identifiant par
construction vaut mieux qu'une promesse de ne pas en mettre.

**Écarts / risques assumés :** Cloudflare voit les adresses à sa frontière — limite de la plateforme,
dite dans `security.md`. Un fichier rouvert plus de 24 heures après le départ de tout le monde ne retrouve
pas de journal (voir les points de la spec sur le rattrapage). « Salles ouvertes » compte des salles-jours,
pas des salles distinctes : le relais ne garde volontairement rien qui permette de dédupliquer au-delà du
jour. **Non vérifié ici :** le déploiement ; l'expiration réelle (24 h) n'a été vue que sur horloge factice.
`wrangler dev` a été essayé : deux clients échangent des trames, un client tardif reçoit le journal, `/stats`
exige son secret.

**Ajouts que le ticket 06 ne demandait pas** (dits ici pour qu'on puisse les contester) :
- **`GET /stats`**, protégée par le secret `STATS_TOKEN` (fermée — 404 — sans lui) : des compteurs que personne ne
  peut lire ne servent à rien, et il fallait un chemin de lecture qui ne passe par aucune salle.
- **Conservation des compteurs : 400 jours** (`STATS_KEEP_DAYS`), élagage à chaque écriture : un historique
  borné par construction plutôt que par une discipline ; la valeur est arbitraire, un peu plus d'un an pour
  comparer deux étés.
- **Un instantané dont `q` dépasse le dernier numéro émis est ignoré** : sinon un client (ou un bogue) qui
  l'envoie cache à tout nouvel arrivant les opérations suivantes, et la salle est cassée pour la journée.

## 2026-12-15 — Synchronisation, ticket 03 : enregistrer sous des éditions distantes

*Décisions 440–449. Spec et ticket : `.scratch/picasso-sync/`. Points 6, 10 et 12 de
`collab-design.md`.*

**Décision 440 — « non enregistré » est une différence de contenu, plus une position dans
la pile.** Le magasin garde `saved`, le planning que le fichier tient (celui ouvert, puis
celui que le dernier enregistrement a envoyé). `dirty` compare `store.doc` à `saved` sur
le contenu : `modified` est mis de côté (un enregistrement l'estampille), l'ordre des clés
aussi, et un `collab` hérité n'est pas du contenu — il est celui de la session. Le `docId`
compte : une nouvelle identité (« c'est un nouveau planning ») rend le fichier non enregistré, puisque l'enregistrement suivant le remplace. Le résultat est calculé une fois par couple de documents. Une édition distante
rend donc le fichier non enregistré en Lecture comme en Édition, et `beforeunload` suit
sans y toucher.

**Décision 441 — `markSaved(doc, sent, sentRevision?)`.** Le compteur de révision du 427
est le chemin court : si rien n'a bougé depuis le début de l'écriture, le planning est pris
pour ce qui a été écrit. Sinon (une édition, un undo, un redo, un lot distant) le fichier
tient `sent`, l'écran reste ce qu'il est, et il est propre exactement quand il dit encore
la même chose que `sent`. Le paramètre est facultatif : sans lui, la comparaison de contenu
décide seule, et `markSaved(sent, sent)` de la mise à jour reste valable tel quel.

**Décision 442 — `savedAt`, `NEVER` et la sauvegarde/restauration de `savedAt` par les
menus disparaissent.** Tous les tests de saleté existants passent sans changement : revenir
par undo à l'état enregistré est propre parce que le contenu égale celui du fichier, un état
annulé puis écrasé reste sale parce que son contenu n'est plus nulle part. Conséquence
assumée : une édition qui ne change rien au contenu ne rend plus sale.

**Décision 443 — la garde « fichier modifié sur le disque » : le contenu égal à l'écran est
la nouvelle baseline.** Une règle de l'application, pas du noyau (`kernel/` n'est pas touché ;
`FileChangedOnDiskError` et ses trois choix non plus). Quand le noyau refuse une écriture,
`main.ts` lit la version du disque et la passe à `diskEqualsScreen` (`src/disk-same.ts`,
pur) : si elle se lit comme l'écran (`modified` ignoré, identité comprise) elle est adoptée
(`accept()`, `markSaved`, historique) sans fenêtre ni écriture ; illisible, invalide ou
différente, la fenêtre habituelle. **La règle du point 10 (sur-ensemble de `collab.sync`)
est remplacée** : il n'y a plus d'état de synchronisation dans un fichier.

**Décision 444 — un fichier enregistré ne porte rien de la synchronisation.** Le miroir de
l'adaptateur n'est jamais écrit ; `store.doc` n'a ni clé, ni salle, ni état du moteur
(testé sur des répliques d'une salle). Un `collab` hérité déjà dans un fichier traverse les
lots distants intact (testé) et ne compte pas pour « non enregistré ».

**Décision 445 — `setDirty` de l'hôte reste un point d'ancrage vide**, avec la raison écrite :
la saleté se déduit du contenu, pas d'un drapeau que la session lèverait — un lot distant qui
laisse le planning tel qu'il était n'a rien à enregistrer.

**Écarts et limites.** (1) `undo` après un lot distant restaure encore un instantané
périmé (ticket 04) : l'écran peut alors redevenir égal au fichier, et il est dit propre,
ce qui est vrai de ce qu'il montre. (2) Le noyau n'a pas bougé ; `tests/disk-same.test.ts` et
`tests/sync-saving.test.ts` sont les seuls ajouts d'essais (le second dans le projet
`tsconfig.sync.json`, donc exclu de `tsconfig.json`). (3) `FileChangedOnDiskError` levée par
une mise à jour sur place (`checkFileOnDisk` de `update.ts`) n'applique pas la règle :
seule la voie d'enregistrement le fait. (4) Le passage navigateur de la boîte « fichier
modifié » et de l'adoption reste à faire à la main.

## 2026-12-15 — Synchronisation, ticket 05 : une salle qui vient du fichier, et la présence

La salle est nommée par le fichier lui-même ; un picasso qui s'ouvre dit qu'il est là et
n'applique rien. Le ticket est celui où le projet **renverse deux règles, par écrit**.

**Décision 450 — renversement : `docs/PLATFORM.md` §5 (« le fichier sauvegardé est la
capacité, des identifiants créés à la création mais dormants »).** Le fichier ne porte plus
ni clé ni nom de salle. Ils se **dérivent** du `docId` : le nom, `d` + SHA-256 de
`picasso/sync/room-name/v1\n<docId>` ; la clé, SHA-256 de `picasso/sync/room-key/v1\n<docId>`
(WebCrypto, asynchrone ; `picasso/src/sync/room.ts`). Raison : la règle ancienne obligeait à
créer et à partager une salle ; la tranche veut que deux personnes qui ouvrent le même fichier
tombent d'elles-mêmes dans la même salle, sans cérémonie et sans rien d'écrit dans un fichier
qu'on imprime ou qu'on envoie. Le fichier reste la capacité (qui a le `docId` a la clé) : c'est
écrit dans `PLATFORM.md` §5 et `security.md`, et c'est la raison de la présence seule (452). Le
nom commence par `d` : le relais (ticket 06) lit un `w` comme une salle signée.

**Décision 451 — renversement : « rien ne part sur le réseau sans action explicite » (*Product
philosophy*, `CLAUDE.md`).** Ouvrir un picasso contacte maintenant le relais, sans qu'on ait
rien demandé. Raison : on ne peut pas dire « un autre utilisateur a ouvert le même fichier »
sans l'avoir cherché. Ce qui remplace la règle, et tient lieu de garde-fou : (a) le relais ne
voit qu'un nom haché, un jeton, des trames chiffrées et l'IP — jamais le planning ni le
`docId` — et un test échoue si le `docId` part autrement que haché ; (b) à l'ouverture, **présence
seule** : rien d'entendu n'est appliqué, rien de sortant n'est un document ; (c) l'hôte est celui
de Picasso, jamais Bento (455) ; (d) **À propos le dit** (`NETWORK_NOTICE`, `about.ts`, traduit)
— c'est la contrepartie de la règle perdue. `CLAUDE.md` garde l'ancien énoncé : à reformuler par
la session principale à la fusion de la tranche.

**Décision 452 — la porte de présence est un module pur, `src/sync/gate.ts`.** Seuls `hello`,
`p` et `bye` passent, **en entrée comme en sortie**, tant que `accept()` n'a pas été appelé
(l'appel est celui de la boîte de dialogue du ticket 07 ; `PlanningSync.gate.accept()`).
Une trame de document ou d'opérations reçue avant est ignorée ; ce que ce poste enverrait
(`need`, `ops`, `snap`) n'est pas envoyé non plus, sinon le journal d'un poste partirait chez un
inconnu. À l'acceptation, la porte fait redire `hello` pour que les autres répondent. Le
`onSnap` et le `onReady` du relais sont gardés de la même façon (`sync/relay.ts`).

**Décision 453 — la porte se pose sur la session sans éditer le noyau.** Les trames du
canal local (`BroadcastChannel`, ouvert par la session elle-même) et celles de tout transport
ajouté passent par `this.onFrame` et `this.send` de l'instance : `installGate` **masque ces deux
méthodes privées sur l'instance**. Aucun changement dans `kernel/`. Le prix : on s'appuie sur
deux noms privés ; `installGate` vérifie qu'ils existent et lève aussitôt sinon, et chaque test
de la salle construit une session, donc un renommage casse bruyamment — jamais une porte
qui laisse tout passer en silence. Si un troisième besoin apparaît, la réponse sera un crochet
rétrocompatible dans la session, pas plus de masquage.

**Décision 454 — la version du format voyage dans chaque trame (`fv`), et une version
différente est refusée entière.** Pas seulement dans le `hello` : l'estampille est posée par la
porte sur toute trame sortante, et toute trame entrante dont `fv` n'est pas celui du poste — ou
est absent (une construction qui ne le dit pas) — est ignorée *avant* la session, quel que soit
son type : ni document, ni opération, ni présence. Ce qui est gardé : *qu'il y a eu* un pair
d'une autre version (`gate.mismatch()` : `update-me` s'il parle un format plus récent,
`update-them` sinon), et la marque de la première rangée le dit (`syncMark`). Un `bye` l'efface.
`fv` est au niveau de la trame, pas dans la charge de présence du noyau (`slide`/`sel` sont
figés sur le fil) : le noyau n'a donc pas bougé.

**Décision 455 — l'hôte est celui de Picasso, un nom qui ne se résout pas encore.**
`PICASSO_RELAY_HOST = 'wss://sync.picasso-relay.invalid'` (`room.ts`), passé à `configureApp`
dans `main.ts` ; le ticket 10 en change la valeur, c'est la seule ligne. `relayHost()` **refuse
de répondre** si l'application n'a rien configuré (au lieu de retomber sur `DEFAULT_SYNC_HOST`,
qui reste Bento dans le noyau, inchangé) et ne renvoie jamais cette valeur par défaut. `.invalid`
(RFC 6761) : jamais Bento par accident, jamais un domaine qu'un tiers pourrait enregistrer.
Le nom évite `picasso.invalid`, que le test d'`about` interdit dans les sources (c'est la
garde de l'ancien canal de mise à jour).

**Décision 456 — une salle injoignable est un état, pas une erreur.** `SyncStatus.relay`
(`off`, `connecting`, `open`, `closed`) suit l'état du transport ; `syncMark(relay, mismatch)`
dit ce que la première rangée affiche : rien tant qu'on se connecte (une marque qui clignote à
chaque ouverture apprendrait à l'ignorer), « Collaboration en direct injoignable » à `closed`,
et une version qui ne correspond pas **l'emporte** sur un réseau en panne. Le transport du
noyau réessaie de lui-même. Aucune boîte de dialogue.

**Décision 457 — ce qui n'est pas branché, exprès.** `main.ts` n'appelle ni `attachSync` ni
`joinRoom` : la boîte de dialogue qui appellerait `accept()` est le ticket 07, la marque dans
la rangée et les pastilles des autres sont le 08. Un picasso construit d'ici ne contacte donc
encore rien ; seuls `configureApp({ syncHost })` et le texte d'À propos sont en place. **À
propos annonce déjà le contact avec le relais** : il décrit ce que la tranche fera, et
la tranche ne se livre pas sans le brancher — à relire si le ticket 07 devait glisser.
**Ce texte n'est vrai qu'une fois le ticket 07 fait** (il demande à `main.ts` de rejoindre la salle) ; d'ici là, un picasso construit ne contacte rien. Le ticket demandait ce texte ici : il est écrit, et c'est la tranche, pas le ticket, qui le rend exact.

**Décision 458 — le test du `docId`.** Dans la salle de répliques : toutes les trames que le
réseau factice a portées, tout ce que le transport du relais a reçu (adresse, clé, nom) et
toutes ses trames sont fouillés pour le `docId` ; il ne doit apparaître nulle part. Vérifié en
cassant le code (le `docId` passé au transport à la place du nom : le test échoue).

**Décision 459 — ajouts que le ticket ne demandait pas, à relire.** (a) `AttachOptions` sur
`attachSync` (`accepted`, `formatVersion`) : la production ouvre non acceptée, le banc ouvre
accepté pour que les tests du ticket 01 restent ce qu'ils étaient ; (b) `Net.sent` dans le
banc, le journal de ce que le relais verrait ; (c) la traduction française de trois marques ;
(d) `tsconfig.json` exclut `gate.ts`, `relay.ts` et deux tests de plus (ils veulent le DOM),
`tsconfig.sync.json` inclut `relay.ts`.

**Revue (2026-12-15).** (a) La `hello` que la session émet pendant sa construction part sans
`fv` : un pair l'enregistre « sans format » puis l'efface en entendant la `hello` estampillée que
l'adaptateur envoie aussitôt après avoir posé la porte ; aucune des deux n'est livrée comme document,
et un test le fige. (b) `relayHost()` ne lit plus la réponse du noyau : l'hôte de l'application est
la seule source ; la surcharge `picasso-sync-url` n'est lue que depuis une vraie origine et ne peut pas
nommer Bento (testé, `file://` compris). (c) `base64url` de `room.ts` est gardé : le `b64u` du noyau
n'est pas exporté, et le noyau reste intact.

**Écarts.** Le ticket disait « deux onglets du même fichier se voient par le canal local » :
c'est vrai de la session du noyau (`BroadcastChannel`, `session.peers()`), que la porte laisse
passer pour la présence ; le banc n'a qu'un faux transport (le `BroadcastChannel` y est un
leurre), le test est donc fait par ce faux transport, comme demandé. Le vrai canal local n'est
pas essayé sans navigateur : à la passe de Julien.

## 2026-12-15 — Synchronisation, ticket 02 : toutes les listes, et ce qui est partagé

*Tranche `picasso-sync`, suite du ticket 01. Décisions 430 à 439. Rien n'est encore
branché à l'application (c'est le travail des tickets 05 et 07) : tout ce qui suit est
vérifié par la salle de répliques et par le magasin, pas dans un navigateur.*

**Décision 430 — toutes les listes à identifiants voyagent comme des nœuds.** Aux sept
genres du ticket 01 s'ajoutent la bibliothèque (`library`) et les trois listes de
champs d'en-tête (`dayfield`, `trackfield`, `planningfield`) : plus aucune liste
d'objets à identifiants ne voyage comme une valeur entière, donc plus aucune ne perd,
en silence, ce que l'autre vient d'y ajouter. La bibliothèque n'est pas dans la
demande du ticket (aucune interface ne l'édite encore) ; elle est dans la liste parce
que la laisser en registre entier aurait été le seul reste du défaut qu'on retire, et que
c'est une ligne. Le fichier et la mémoire gardent leurs tableaux.

**Décision 431 — la règle de fusion du contenu d'un champ : une cellule, un registre.**
Un champ de Jour ou de Piste porte ses valeurs dans `content`, une table (Jour →
valeur ; Jour → Piste → valeur). Sur le fil, chaque cellule est une propriété du nœud du
champ (`c:["<jour>"]`, `c:["<jour>","<piste>"]`) : deux personnes qui saisissent deux
cellules gardent chacune la leur ; deux qui saisissent la *même* cellule, la dernière
écriture gagne (la règle du reste des registres) ; vider une cellule la retire chez tous.
Le nom et le type du champ sont deux autres registres. Un champ de planning n'a qu'une
valeur (`content`), un registre comme les autres.

**Décision 432 — ce que `view` partage et ce qu'il garde.** `view` mêle deux choses. Le
*papier* est le planning : ce qui sort de l'imprimante doit être le même pour deux
animateurs. Voyagent : `paper`, `print` (répétitions, ajustements, échelle, en-têtes et
pieds, annexe, tailles des panneaux de papier), `dateFormat`, `responsibleCounts`,
`axisWidth`, `rowHeight`, `background`, et pour chaque bloc `printOn` et `paperPlace`.
Chaque réglage est un registre : `view:<nom>` pour un scalaire, `view:paper:<clé>` et
`view:print:<clé>` pour chaque clé de premier niveau, `view:bloc:<bloc>:<fait>` pour
`printOn` et `paperPlace`. Changer la taille du papier et l'orientation en même temps
garde les deux ; un même réglage modifié des deux côtés, le dernier gagne (`margins` et
`annexe` sont chacun une valeur). Restent à chacun : `show`,
`place`, `order` de chaque bloc et `panels` — *sa* disposition d'écran, que déplacer
chez l'un ne touche pas chez l'autre. `fromWire` fusionne la part partagée dans la
`view` locale (le même objet si rien n'a changé) ; la liste blanche est dans
`src/sync/shared-view.ts`, dans l'application et non dans le noyau. Le zoom, le thème
clair/sombre et le mode Lecture/Édition ne sont pas dans le document : ils ne voyagent
pas, et un test fige la liste exacte des clés du fil. Le thème du *planning* (`theme`,
couleurs) voyage déjà depuis le ticket 01 : c'est le camp, pas le confort du lecteur.

**Décision 433 — un point faible connu du papier : `paperPlace` absent.** Tant qu'un
bloc n'a pas été placé sur le papier, `paperPlace` est absent et se lit comme sa place
*à l'écran* (`resolveView`) : deux animateurs qui ont disposé leur écran autrement
imprimeraient ce bloc dans deux panneaux. Non traité : cela suppose d'écrire `paperPlace`
dans le fichier sans que personne l'ait choisi, ou de changer la lecture ; à reprendre
si un animateur le constate. Un bloc placé sur le papier (la planche d'impression le fait
à chaque dépôt) est partagé comme il faut.

**Décision 434 — « ajouter un Jour en tête » avec d'autres présents n'est pas bloqué
(point 7).** `startDate` et l'insertion du Jour sont deux registres indépendants, donc
l'un seul qui ajoute en tête donne, chez tous, les mêmes dates qu'avant pour les Jours
existants. Deux qui ajoutent en tête *en même temps* : les deux Jours restent, mais
`startDate` n'est qu'un registre et ne recule que d'un jour — les Jours d'origine ont
une date de plus que ce que chacun voyait. Ce n'est pas un état invalide et les
répliques s'accordent ; c'est le coût accepté plutôt que d'interdire le geste, et un test
le dit. Un changement de `startDate` pendant qu'un autre ajoute en tête : le dernier
écrit gagne, sans erreur.

**Décision 435 — les coches de Responsables et d'Équipes : au pire une perdue.**
`responsibleIds` et `teamIds` d'une activité sont chacun une valeur entière (ticket
01). Deux personnes qui cochent deux personnes différentes en même temps : l'une des deux
coches est perdue, jamais les deux, et jamais une valeur invalide. Un test le fige.
Éclater la liste en un registre par élément (qui ne perdrait aucune coche) reste possible
plus tard ; la liste est courte, la collision rare, et la perte se voit.

**Décision 436 — supprimer une Catégorie suit la règle de la suppression locale.** Une
Catégorie supprimée à un endroit pendant qu'un autre la donne à une activité : après la
fusion l'activité n'a plus de Catégorie et n'est pas supprimée (`repairPlanning`, ticket
01) — exactement ce que fait `removeCategory` en local. Idem pour un Responsable ou une
Équipe cochés.

**Décision 437 — l'audit de ce qui dépendait de l'ordre d'un tableau.** Deux répliques
peuvent tenir les mêmes activités dans deux ordres tant que le moteur n'a pas tout
rangé ; rien de ce que voit une personne ne doit en dépendre. **Changement assumé, y
compris pour quelqu'un qui travaille seul :** l'ordre de création n'est plus connu du
planning. Une égalité (même colonne, mêmes heures) se départage par des clés de contenu
— le nom, puis la Catégorie, puis seulement l'identifiant (`src/model/order.ts`) — et
non plus par l'ordre dans lequel on a créé les activités. Exemple : « Veillée » créée
avant « Atelier », tous deux de 20 h à 21 h dans la même colonne : « Atelier » est
désormais à gauche, et reçoit le numéro de rang le plus petit s'ils sont de la même
Catégorie numérotée. Deux activités identiques en tout (même nom) restent départagées
par identifiant, arbitrairement mais pareil partout. Lu un par un :

| Lecture | Était | Est |
|---|---|---|
| Voies d'activités simultanées (`assignLanes`, via `layoutBoard`) | égalité départagée par l'ordre de la liste | `layoutBoard` parcourt les activités **par nom, Catégorie, identifiant** : plus aucune égalité ne dépend de la liste |
| Rapport « hors des heures » (`outOfBounds`) | égalité jour + heure : ordre de la liste | jour, heure, colonne, identifiant |
| Ordre de dessin / `layout.boxes` | ordre de la liste | nom, Catégorie, identifiant (bandes d'abord) |
| Lasso (`hitRect`) et sa tête (`nearestBox`) | ordre de `boxes` | idem : donc indépendant de la liste |
| Marche des flèches, `Ctrl+Entrée` (`columnPath`, `chainTarget`) | heure, annotation, durée, identifiant | heure, annotation, durée, nom, identifiant |
| Numéro d'une activité (`computeActivityPrefix`) | égalité d'heure : « ordre du document » | nom, Catégorie, identifiant |
| `N` après plusieurs activités qui finissent ensemble (`lastEnding`) | la première de la liste | le nom le plus petit, puis l'identifiant |
| Ordre des Jours, des Pistes, des Catégories, des Responsables, des Équipes, des champs | l'ordre du tableau | **inchangé, voulu** : c'est le contenu (le moteur range chaque genre par position, et deux ajouts simultanés donnent un ordre commun) |
| Ordre des `ids` d'une sélection, d'une fiche, du presse-papiers | l'ordre de la liste | inchangé : propre à une personne, jamais écrit ; un collage crée de nouveaux identifiants |
| Suggestions de noms | clé distincte puis tri total | inchangé |

Un test (`order-independence.test.ts`) met le même planning, plein d'égalités, sous sept
ordres et compare la planche, les numéros, le lasso, la marche, la chaîne et `N`.
Deux tests existants lisaient dans l'ordre de la liste des résultats dont l'ordre n'est
plus celui-là : ils lisent maintenant par colonne ou triés ; un troisième supposait
que deux activités identiques prennent les voies dans l'ordre de la liste.

**Décision 438 — ce que devient ce qu'on a en main quand un lot distant arrive** (point
9). La logique est dans le magasin et pure (`src/remote.ts`, appelée par `applyRemote`) ;
le DOM n'a rien à décider. Un **geste** dont le sujet a disparu (les activités qu'on déplace
ou dont on tire un bord, la Piste d'une création ou d'une largeur) est annulé — rien
n'était écrit —, et il l'est aussi quand les *colonnes* de la planche ne sont plus celles
sur lesquelles les mesures ont été prises (un indice de colonne dirait autre chose) ;
`store.gesturing` repasse à faux. Une **fiche** (activité ou annotation) reste ouverte :
`editor.removed` / `note.removed` nomme les sujets supprimés ; la fermer n'écrit que sur
ceux qui restent (le code écrivait déjà par `alive`) et ne lève rien. Une fiche ouverte par
une création n'est plus « annulable par Échap en revenant au cliché » dès qu'un lot distant
est passé (`created` retombe à faux) : **Échap n'enlève plus l'activité créée** une fois un lot
distant arrivé — la carte se ferme et l'activité reste, parce que restaurer un cliché périmé
effacerait le travail des autres. C'est le territoire du ticket 04 (annulation par rebasage),
et ce garde-fou n'attend pas. Une **cellule** dont le
Jour, la Piste ou le champ n'existe plus est fermée. La **sélection** perd les identifiants
disparus ; la tête et l'ancre passent à ce qui reste sélectionné ; le **curseur de colonne**
va sur le Jour et la Piste qui se tiennent à la place de ceux qui sont partis.

**Décision 439 — le banc.** Le test aléatoire du ticket 01 (`sync-room.test.ts`, `step`)
joue maintenant aussi les ajouts et suppressions de Catégories, de Responsables, d'Équipes
et de champs, les coches, la saisie de cellules, les annotations, le papier et le
déplacement des blocs ; 14 graines (60 essayées une fois, sans échec) ; l'égalité des
répliques (`content`) ne compare de `view` que la part partagée ; le test **affirme** que
tout ce qui a été créé dans les listes et jamais supprimé par personne est là à la fin. Vérifié en cassant le code :
champs en valeur entière, `view` partagé en entier ou pas du tout, `layoutBoard` dans
l'ordre de la liste, annulation de geste désactivée : chaque fois un test échoue.

**Ajouts hors demande.** La bibliothèque comme genre de nœud (430) ; la correction d'un
défaut trouvé en chemin, `store.addField('planning', …)`, qui lisait le dernier champ de
la mauvaise liste et levait (**correctif hors ticket**, épinglé par un test) ; `store.gesturing` (en lecture seule) pour que le DOM sache
qu'un geste a été annulé.

**Écarts.** La spec laissait les Catégories, Responsables et Équipes accepter d'abord une
perte « en le disant » : elle ne s'applique pas, ils voyagent. Le point 8 de
`collab-design.md` proposait une liste blanche par champ à la façon de Bento : elle est ici
dans `shared-view.ts`, pas dans le noyau.

**À essayer dans un navigateur (le DOM n'est pas testable ici).** Un geste en cours (déplacer,
tirer un bord, créer, lasso, tirer une largeur) quand l'autre supprime l'activité ou la Piste :
le clone disparaît, la capture du pointeur est rendue (surveiller `store.gesturing`), la
planche se repeint, rien n'est écrit. Une fiche ouverte dont l'activité est supprimée par
l'autre : la fiche reste, l'avertissement (à dessiner : `editor.removed`, `note.removed`) est
visible, Entrée et Échap ferment sans erreur, la fiche ne s'ancre pas sur une boîte absente.
Une cellule fermée sous la main de celui qui tapait. L'anneau de sélection et le curseur après
qu'un Jour ou une Piste a disparu.

## 2026-12-16 — Synchronisation : deux reprises après la revue (papier des blocs, crochet de la porte)

*Ce journal est en ajout seulement : cette entrée corrige deux décisions des tickets 02 et 05
sans réécrire leur texte.*

**Décision 460 — le papier d'un bloc ne lit plus jamais l'écran de quelqu'un (reprend la 433).**
La décision 433 laissait un défaut connu : un bloc jamais posé sur le papier s'imprimait là où
l'écran de chacun le mettait, donc dans deux panneaux sur deux ordinateurs — contraire à
« nous imprimons la même chose ». Variante retenue : `resolveView` lit `paperPlace`, et à
défaut **le défaut du bloc** (légende en bas, responsables à droite, métadonnées en haut…),
jamais `place`. Rien n'est écrit dans le fichier. *Conséquence acceptée :* un fichier dont un
bloc a été déplacé à l'écran sans jamais toucher au papier peut s'imprimer à un autre endroit
qu'avant (la place papier ne suit plus l'écran). Trois tests qui figeaient l'ancien repli ont
été adaptés (`print`, `view` ×2) ; un test de la salle de répliques pose deux écrans
différents et vérifie que le papier est le même.

**Décision 461 — la porte passe par un crochet du noyau, plus par des méthodes masquées
(remplace le mécanisme de la 452).** `SyncSession` a une propriété facultative `frameFilter`
(`inbound(frame)` : faux = la trame est jetée avant lecture ; `outbound(frame)` : la trame à
envoyer, ou `null`). Non posée, rien ne change : c'est le cas de toute autre application. Posée,
elle voit toutes les trames sur tous les transports, y compris le canal local que la session
ouvre elle-même. Le changement du noyau est d'une quinzaine de lignes (surtout le commentaire), compatible, sans conséquence pour
un appelant qui ne s'en sert pas. `installGate` et son masquage de `onFrame` / `send` sont
supprimés : un changement futur du noyau ne peut plus laisser passer des trames en silence.

## 2026-12-16 — Synchronisation, ticket 04 : annuler en rebasant les piles

*Entrée en ajout seulement. Numéros 470 à 479.*

**Décision 470 — Ctrl+Z annule ce que *j'ai* fait, jamais ce qu'un autre a fait : on rebase
les piles à chaque lot distant.** `applyRemote` appelle `rebaseStacks` : ce que le document
courant a adopté est écrit dans **chaque instantané** de `past` et de `future` (et de la pile
mémorisée d'un menu). Aucune règle de conflit n'est rejouée sur un instantané : les valeurs
sont copiées. Annuler redevient alors une édition ordinaire — l'adaptateur compare l'état
restauré à l'état courant et envoie la différence comme n'importe quelle autre.

**Décision 471 — « ce qui a changé » se lit sur le fil, par nœud et par propriété
(`sync/rebase.ts`).** `remoteDiff(avant, après)` compare `toWire` des deux documents : nœuds
créés (avec leur prédécesseur du même genre), supprimés, propriétés changées par nœud (un
lieu est la seule propriété `geo`, une cellule d'en-tête la sienne), propriétés du document
(titre, grille, vue partagée…), genres réordonnés. `rebaseSnapshot` corrige le fil de
l'instantané, le relit par `fromWire` et le passe par `repairPlanning`. Une propriété
qu'un autre a changée *et que j'avais touchée* est donc, par construction, déjà égale dans
l'instantané : l'annulation la laisse. Le « après » est le document **réparé** que le magasin
reçoit : une réparation est une adoption comme une autre.

**Décision 472 — chaque instantané reste un planning valide : `repairPlanning` y est
rejoué.** Une suppression distante de Piste laisse, dans un instantané, une activité sur une
Piste qui n'existe plus ; le critère « tous les instantanés de toutes les piles de toutes les
répliques valides après chaque lot » l'exige. Ce n'est pas une règle de *conflit* rejouée
(les valeurs adoptées sont copiées) mais la mise en ordre déterministe déjà utilisée sur le
document fusionné. Le test aléatoire échoue dès la graine 13 si on la retire.

**Décision 473 — annuler la création d'une activité que d'autres ont éditée depuis la
supprime, avec leur travail ; Ctrl+Y la remet avec leur travail.** Pas d'exception : c'est le
prix d'une annulation qui ne fait que « revenir à ce que j'avais ». Un test le fige, redo
compris (l'instantané de la pile de rétablissement reçoit, lui aussi, les lots suivants).

**Décision 474 — dire ce qu'une annulation a laissé : `store.lastStepLeft`.** À la rebase, pour
chaque pas de la ligne du temps (`past[i]` → `past[i+1]` → présent → `future` …), on note sur
l'instantané restauré les propriétés que *mon pas* avait touchées, qu'*un lot distant* a
changées ensuite, et dont la valeur restaurée différait de la valeur adoptée
(`Snapshot.shadowed`). `undo()`/`redo()` posent leur nombre dans `lastStepLeft` (0 sinon, et
toujours 0 seul). Le magasin ne dit rien de plus : la coque lit `lastStepLeft` juste après
l'appel et, s'il est positif, dit `undoLeftMessage(n)` (« Annulé, sauf N modifications que
quelqu'un d'autre a faites depuis », transitoire, traduit). Compté en propriétés, non en
objets : « 2 modifications » peut être une seule boîte.

**Décision 475 — seul, rien ne bouge.** `remoteDiff` rend `null` pour un lot qui ne change
rien du fil, et la rebase sort aussitôt quand les deux piles sont vides : les instantanés
restent les mêmes objets, et les tests d'annulation existants passent sans changement. Le
coût d'une rebase est celui de `toWire` par instantané (cache par document, les documents
étant immuables) : cent instantanés au plus, un lot à la fois.

**Décision 476 — la sélection d'un instantané perd les identifiants qui n'existent plus dans
sa version rebasée.** Sinon l'annulation rendrait un anneau sur une boîte absente.

**Décision 477 — `stacksOf(store)` existe pour les tests.** Une fonction exportée (appuyée sur
une WeakMap, hors de l'interface `EditorStore`) rendant les documents des deux piles ; le banc
de la salle de répliques s'en sert pour valider chaque instantané à **chaque annonce** du
magasin. Non destinée à la coque.

**Décision 478 — `markSaved` et `dirty` n'ont pas bougé et restent justes.** « Non enregistré »
est une différence de *contenu* entre le courant et le fichier (ticket 03) ; rebaser les
instantanés ne les touche pas, et l'annulation étant une édition ordinaire, elle rend le
document sale ou propre selon son contenu.

**Décision 479 — reste ouvert, et dit.** (a) Le `created = false` posé par `withRemoved` sur
tout lot distant (ticket 02) n'est pas repris : un Échap sur une fiche tout juste créée ne
supprime plus l'activité si un lot distant est arrivé pendant qu'elle était ouverte. (b)
Le partage de structure entre instantanés n'est plus garanti après une rebase (coût
O(pile × document) par lot distant). (c) Ajouté sans que le ticket le demande : la traduction française du message, le
filtrage de la sélection (476) et la rebase de la pile mémorisée d'un menu ouvert.

*La coque est branchée* (`main.ts`) : un petit `step('undo' | 'redo')` lit `store.lastStepLeft`
et dit `undoLeftMessage(n)` ; la barre et la touche (`runKey`) y passent (le menu contextuel
n'a pas d'annuler). Rien n'en est visible tant que l'application n'est pas reliée à la salle
(ticket 07).

## 2026-12-16 — Synchronisation, ticket 07 : une seule question, et ce que chaque réponse fait

*L'application est enfin branchée : `main.ts` attache la réplique, rejoint la salle du fichier
(en Lecture comme en Édition) et pose la question. Le texte de la salle des dernières 24 heures
est un **crochet** pour le ticket 09, pas une fonction.*

**Décision 480 — un seul dialogue, bloquant, à deux réponses ; celui qui est déjà synchronisé n'est
jamais interrogé.** « Un autre utilisateur a ouvert le même fichier : voulez-vous synchroniser vos
modifications ensemble ? » — *Oui, synchroniser* (avec le pseudonyme, pré-rempli) ou *Non, faire de
ce document une copie*. Pas d'Échap, pas de croix : la question reste posée tant qu'on n'a pas
répondu, ou que l'autre n'est pas parti (le dialogue se ferme alors tout seul). Le groupe synchronisé
est l'ensemble de ceux qui ont dit oui : une personne déjà dedans n'est interrogée sur personne, c'est
l'arrivant qui choisit — un troisième qui refuse ne touche donc pas les deux autres (test).
*Écart avec l'énoncé :* le ticket dit « chacun des deux voit le dialogue » ; c'est vrai tant que
personne n'a accepté, et seulement alors.

**Décision 481 — la présence porte un cachet, pas le document.** Le noyau n'a qu'une chaîne libre
dans la présence (`slide`, « où est la personne », sans objet pour un planning) : l'application y
met un JSON `{h, o, a?, w?}` — empreinte du contenu **partagé** (ce que synchroniser échangerait :
`toWire`, donc sans `modified` et sans l'écran propre de chacun), moment d'ouverture, moment du
oui, « j'attends l'état de la salle ». Comparer des empreintes plutôt que des documents garde la
promesse de la porte : rien de ce que contient le fichier ne sort avant l'accord. L'empreinte est deux
FNV-1a de 32 bits et la longueur : une collision ferait taire une offre, jamais corrompre un
planning. Le pseudonyme est le `name` de la présence — la clé `picasso-author` que le noyau lit déjà.

**Décision 482 — le verdict « pareil / différent » est pris une fois par arrivée.** À la première
présence entendue d'un pair : contenus égaux → on ne demande rien, **et on ne demandera plus rien
pour cette arrivée**, même si l'un édite ensuite ; le départ du pair efface le verdict, son retour
est une nouvelle arrivée. *Conséquence acceptée :* deux personnes qui ouvrent le même fichier
identique ne sont pas synchronisées (le ticket : « rien n'est demandé ni fait ») — elles le seront
si l'une rouvre le fichier après avoir divergé. La décision pure est `src/sync/offer.ts`
(`decideOffer`), testée seule et à travers la salle de répliques pour **chaque combinaison**
présence × contenu × réponse de l'autre × ma réponse.

**Décision 483 — dire oui reprend l'état de la salle en repartant de lui.** Si quelqu'un de
synchronisé est là, mon `join()` pose `w` (j'attends) et ouvre la porte ; il me tend un *instantané*
(`snap`, le cadre que le noyau connaît : document + état du moteur) ; je le prends comme mon
planning (`fromWire` sur le miroir, `applyRemote` : pas une entrée d'annulation) et **je redémarre
le moteur sur cet état** — un fork de lui, sans journal à moi. Tant que j'attends, seule la présence
circule, dans les deux sens : ce que j'ai fait avant le oui ne part pas en réponse à un `need`
(défaut trouvé par un test), et ce que la salle dit n'est lu qu'après l'état. Si celui que j'attendais
part avant de répondre, je cesse d'attendre et mon fichier reste le mien. Ma version part dans
l'historique (`history.keep`, une entrée à elle, qu'aucune tête ne réécrit), avec le message
« Votre version est dans l'historique » — **sauf contenu égal**, où rien n'est remplacé ni dit.
Quand personne n'est synchronisé, mon oui garde mon fichier : le suivant qui dit oui le reprendra.
*Deux méthodes de la session sont rendues publiques, dans un petit commit noyau à part
(additif, rien d'autre ne change) :* `send` (tendre l'état à qui l'a demandé, dire au revoir) et
`attach` (repartir du miroir). `replica.ts` les appelle sans conversion ; les tests d'adoption et
de refus échouent le jour où l'une disparaît. Les `snap`
reçus par quelqu'un qui n'attend pas sont jetés : fusionner deux documents n'est pas ce que fait
cette application (décision 385).

**Décision 484 — deux « oui » au même instant : le plus tardif reprend le plus ancien.** Chacun
sans personne à qui reprendre, deux fichiers différents resteraient deux fichiers. Le cachet porte
l'heure du oui ; celui qui apprend qu'un oui plus ancien (puis, à égalité, un acteur plus petit) tient un
contenu différent attend à son tour et reprend. Seul celui qui a dit oui *dans cette session* sans
rien reprendre est concerné : une réplique qui a repris, ou qui est arrivée déjà acceptée (les bancs
d'essai), n'est jamais déplacée.

**Décision 485 — dire non fabrique une copie qui quitte la salle.** Dans l'ordre : au revoir à la
salle telle qu'elle est (le noyau déplace son canal de même machine **au moment** où le `docId`
change — un au revoir envoyé après irait dans une salle vide), transports du relais retirés, puis
la nouvelle identité (`copyPlanningFrom` : un nouveau `docId`, sans `collab`, titre suffixé « (copie) »,
**un pas annulable, non enregistré**), puis la chronologie de l'ancienne identité **copiée**
(`history.inherit` — jamais déplacée : deux onglets de la machine peuvent partager l'ancienne ; la
copie elle-même est son entrée la plus récente), puis la salle de la nouvelle identité, où la copie
est seule. Le mode n'est pas touché (Lecture reste Lecture). **La copie est ARMÉE, et non
« remplace-le-fichier »** (corrigé à la revue) : contrairement à « C'est un nouveau planning »
(2026-12-13, risque accepté, avertissement « saving replaces it »), un refus ne doit **jamais**
écraser en silence le fichier d'origine — c'est celui que les autres tiennent encore. Le
prochain enregistrement demande donc où ranger la copie, comme « Éditer une copie… », et la
barre dit « Copie — non enregistrée ». Son identité étant déjà la sienne (il fallait quitter la
salle tout de suite), cet enregistrement l'écrit telle quelle au lieu d'en frapper une seconde
(`docId !== onDisk.docId`), et n'efface pas d'historique. *Écart voulu avec
`becomeNewPlanning` :* la copie par refus **copie** la chronologie de l'ancienne identité (le
ticket et la spec l'exigent : on continue un travail dont on garde la trace), alors que
`becomeNewPlanning` ouvre une chronologie vide (notes 407 : un planning *nouveau*). Les deux
partagent un seul corps (`takeNewIdentity` dans `main.ts` : `copyPlanningFrom`, `restoreDoc`,
`docId`, `armed`, réouverture de l'historique).

**Décision 486 — le pseudonyme est à l'ordinateur, jamais au fichier.** Clé `picasso-author` (celle
que la présence du noyau lit : ce qu'un collègue voit est ce que cet ordinateur retient), pré-remplie
au dialogue, enregistrée au oui, refusée si vide (le champ tremble). Un test vérifie qu'il n'est dans
aucun octet du document. « Guest » (le défaut du noyau) vaut « pas de nom ».

**Décision 487 — le dialogue attend les mains.** `store.busy` (nouveau, lecture seule) : un geste, une
fiche, une note ou une cellule ouverts, **ou une visite de menu** (`beginMenu` / `endMenu`, qui
enveloppent aussi le dialogue des Pistes et les dialogues de listes), dans **tous** les modes
(`canEdit` en dérive : il y ajoute « mode Édition » et laisse la visite de menu, qui *est* de
l'édition ; `endMenu` annonce désormais, pour qu'une offre retenue soit redemandée). Côté
`main.ts`, l'offre regarde aussi, avant de paraître, un `<dialog>` modal ouvert et un champ de
saisie qui a le focus (titre, bloc Notes, cellule, champ de fiche), et se redemande à la
fermeture d'un dialogue et à la sortie d'un champ. L'offre est calculée sans cesse mais n'est
*montrée* que lorsque les mains sont libres ; retenue, si l'autre part entre-temps elle n'est
jamais montrée (test). Lecture comme Édition. *Reste pour la passe navigateur :* un Notes
en cours de frappe, le titre en cours de frappe, le dialogue des Pistes, un dialogue de liste et
le panneau Historique ouverts à l'arrivée de l'autre.

**Décision 488 — le crochet du ticket 09.** `decideOffer` accepte `journalDiffers` (seul, sans
personne dans la salle : le second texte, « un picasso de même identité a été modifié par d'autres ces
24 dernières heures… ») ; `OfferingDeps.journalDiffers` n'est branché par personne. Le texte est dans
le catalogue. Aucun rejeu de journal n'est écrit ici. Un cas que la 09 devra trancher : l'offre
« journal » n'a pas de pair à qui reprendre l'état, donc ce que *Oui* fait alors lui appartient.

**Décision 489 — ce que ce ticket ajoute sans qu'il l'ait demandé.** (1) `main.ts` branche
`attachSync`, `joinRoom` et la **marque de la première rangée** (⚠, `bar.setSyncMark`) : relais
injoignable (`.invalid` jusqu'au ticket 10), ou format qui ne correspond pas. (2) Le banc d'essai
accepte `plannings` : les fichiers *au moment de l'ouverture* peuvent différer — sans cela l'arrivée
n'a jamais deux contenus. (3) Le français des textes et des messages. (4) Des fichiers pures exclus
du projet sans DOM (`tsconfig.json`) et inclus dans le projet sync. *Non vérifié sans navigateur :* le
dialogue lui-même, le canal de même machine entre deux vrais onglets, le message à l'écran, la marque.

*Limite connue, à soumettre à Julien (la lettre de la spec, histoires 18 et 22, la veut ainsi) :
deux ouvertures de contenu identique ne demandent rien, donc **ne se synchronisent pas** ; et si
ensuite chacune édite de son côté, personne n'est plus jamais interrogé pour cette arrivée (le
verdict « pareil » est gardé jusqu'au départ de l'autre). Piste : redemander quand l'estampille de
contenu du pair change après un verdict « pareil » — l'offre revient alors, une fois, à la première
divergence ; elle coûte une interruption de plus et contredit un peu « une fois par arrivée ».*

*Écarts et ajouts hors ticket, une ligne chacun.* (a) « Dire oui sans autre pair déjà accepté
diffère l'adoption » : mon oui garde mon fichier et c'est le suivant qui reprend (décision 483).
(b) « Deux oui simultanés : le plus tardif reprend le plus ancien » (décision 484) : un mécanisme
que le ticket ne demandait pas. (c) La marque ⚠ de la première rangée et le câblage de `main.ts`
(`attachSync`, `joinRoom`, l'offre) : le ticket 05 les avait laissés ; sans eux rien n'apparaît.

## 2026-12-18 — Synchronisation, ticket 08 : se voir, et rester connecté

*Les anneaux, les bulles, la liste des présents et la marque « Déconnecté » : toute la logique est
en données pures, testée sans navigateur ; le DOM ne fait que les copier sur des nœuds.*

**Décision 490 — la couleur est un hachage de l'acteur, décalé à la collision, calculé par
l'application.** Le noyau (`actorColor`, huit couleurs, aucune gestion de collision) n'est pas
utilisé pour l'affichage ; `src/sync/peer-colors.ts` : une palette de **douze** teintes sombres (le
blanc doit se lire dans une bulle), un FNV-1a de l'acteur donne la case voulue, et si elle est prise
la suivante libre l'est. On sert les gens dans l'ordre d'arrivée (`o` du cachet, puis l'acteur) :
**un arrivant ne déplace jamais la couleur de quelqu'un qui était là**, et l'ordre de la liste ne
change rien (tests). *Le plafond que le ticket demandait de lire :* le relais n'en a **aucun**
sur les personnes (`room-full` est un plafond d'octets ; les compteurs s'arrêtent à « 5+ »). On
épingle donc « jusqu'à douze personnes, douze couleurs distinctes » ; une treizième répète une couleur
au lieu d'être refusée.

**Décision 491 — la sélection voyage par la présence, à chaque changement.** Le noyau ne poussait la
présence que sur ses `presenceEvents`, que l'application laissait vides : une sélection n'arrivait aux
autres qu'au prochain battement ou `hello`. `replica.ts` annonce maintenant `selection` quand les
identifiants sélectionnés changent (y compris quand un lot distant en retire un), et `presenceEvents`
le déclare. Le test avance **sans aucun hello** entre deux sélections : sans le câblage, il échoue.

**Décision 492 — qui est montré.** `PlanningSync.people()` : moi (`me`) et ceux qui ont dit oui
(`stamp.a`), **et rien du tout tant que moi je n'ai pas dit oui**. Un collègue qui n'a pas répondu
n'est pas dans le travail de la salle ; sa sélection ne s'affiche pas. Le pseudonyme est celui de la
présence (`picasso-author`), « Guest » s'affiche « Invité ».

**Décision 493 — anneaux et bulles : des données, `peers-on-board.ts`.** Un anneau par personne sur
chaque boîte sélectionnée ; **la bulle seulement sur la première boîte de la sélection dans l'ordre de
lecture** — le même que celui du chaînage Ctrl+Entrée, désormais `readingOrder(layout)` dans
`board/navigate.ts` (`chainTarget` de la boutique l'utilise : une seule lecture du tableau). Les
anneaux et bulles de plusieurs personnes sur une boîte s'empilent dans l'ordre d'arrivée (puis par
acteur : l'ordre est total, donc identique sur chaque écran). Ma propre sélection n'est jamais cerclée
d'une couleur de collègue. Une boîte qui n'est plus sur le tableau (supprimée, piste masquée) ne porte
rien, et une sélection qui n'en contient aucune ne porte pas de bulle.

**Décision 494 — rien du geste d'un autre avant le lâcher.** Vrai par construction (le noyau n'envoie
que le document, et le geste vit dans la boutique sans toucher le document) ; épinglé : pendant qu'un
glissement est en cours, rien d'autre que de la présence n'est envoyé, le tableau de l'autre ne
bouge pas, et le lâcher arrive. Seule la **sélection** du glisseur est visible (le clic qui l'a pris).

**Décision 495 — la marque « Déconnecté ».** `SyncStatus.wasOpen` (le relais a été ouvert depuis le
dernier `begin()`) distingue une chute d'un relais jamais atteint (⚠ inchangé). La marque dit alors,
en toutes lettres dans la première rangée, « Déconnecté — vos modifications partiront au retour » et
**reste dite pendant que le transport réessaie** (`connecting`) jusqu'à `open` : sans cela elle
clignoterait à chaque tentative. Un désaccord de format l'emporte toujours. `joinRoom` appelle
`status.begin()` : un autre salon (après un refus, une nouvelle identité) recommence à zéro, ce n'est
pas une chute. L'édition ne s'arrête pas ; au retour le noyau renvoie ce qui manque et la fusion suit
les mêmes règles (test : trois répliques, l'une coupée, deux renomment la même Piste, une déplace, une
autre déplace ; tout converge à l'identique et rien n'est perdu — le test de salle aléatoire des
tickets précédents coupe et reconnecte déjà au hasard).

**Décision 496 — fermer avant le retour ne perd rien, par construction, et c'est épinglé.** Le
fichier enregistré est le planning de la boutique, jamais le fil ; l'historique écrit la boutique.
Test : réplique coupée, éditée, puis le fichier qu'on écrirait contient le travail non parti, et
l'historique (écrit comme le shell l'écrit) le propose de nouveau à l'ouverture suivante.

**Décision 497 — la liste, les anneaux, le gris.** La liste est dans la première rangée, après la
marque ; elle n'apparaît qu'à partir de deux personnes. Un onglet en arrière-plan (`away` du noyau,
`document.hidden`) est **atténué (opacité 0,45), pas retiré**, avec une info-bulle. Les anneaux sont un
enfant `.board-peers` des boîtes (`pointer-events: none`, un `box-shadow` par personne) et les bulles
montent depuis le coin haut droit ; un battement qui ne dit rien de neuf ne touche à aucun nœud
(clé comparée). Aucune animation ni transition : « ne rien faire clignoter » est tenu en n'animant rien,
et il n'y a donc rien à réduire pour `prefers-reduced-motion`. Rien n'est peint sous un glissement local
(le nœud qui tient la capture du pointeur ne doit pas être touché).

**Décision 498 — ce que ce ticket ajoute sans qu'il l'ait demandé.** (a) Les colonnes de la boutique :
`readingOrder` est extrait de `chainTarget` (comportement inchangé, tests existants). (b) La palette à
douze, plus sombre que celle du noyau. (c) La liste affiche « (vous) » à côté de mon nom. (d) Trois
clés françaises : « Invité », « Qui est là », « onglet en arrière-plan ».

**Décision 499 — non vérifié sans navigateur.** Les anneaux et leur empilement visuel, la place des
bulles par rapport aux poignées et aux boîtes voisines (z-index), le gris de la liste, la ligne de la
première rangée qui s'allonge avec le texte de la déconnexion, la chute réelle d'un WebSocket
(`onclose` du relais) et le retour, et l'effet des anneaux sur un glissement local en cours.

*Amendements après la revue (même ticket, 2026-12-18).* **490 corrigée :** la couleur n'est plus
une fonction pure des présents mais une **mémoire** (`createColorBook`, `peer-colors.ts`) : une
couleur donnée est gardée tant que la personne est là, ni une arrivée ni un **départ** ne change celle
de quelqu'un d'autre ; la case libérée va à la prochaine arrivée. **Limite honnête :** deux écrans
s'accordent s'ils ont vu les mêmes arrivées et départs dans le même ordre ; un écran ouvert plus tard
voit tout le monde d'un coup et sert dans l'ordre d'arrivée, ce qui peut différer d'un écran qui a vu
quelqu'un partir. Il faut une collision de hachage *et* un départ : rare, et le coût est un collègue
en deux couleurs sur deux écrans (son nom dit qui c'est). Pas de négociation sur le fil. **Au-delà de
douze :** la treizième personne répète une couleur (celle de sa case de hachage), les douze d'avant
gardent la leur (test). **Palette :** douze teintes tenues dans une bande de luminance étroite — texte
blanc des bulles ≥ 4,5, anneau ≥ 3 sur le plateau clair (#fff, #fbfaf7) et sombre (#1a1917) — calculé
par un test (WCAG 2) ; la première palette échouait sur le sombre (violet, rose, indigo, bleu, gris).
**495 précisée :** la marque « Déconnecté » reste affichée pendant les tentatives de reconnexion
(`connecting`) jusqu'à `open`, et le texte français est vérifié par le catalogue. **494 précisée :**
les trames de **sélection** voyagent pendant un glissement : c'est de la présence, pas un changement
du document (test : seules des trames `p` partent, le document de l'autre ne bouge pas). L'indicateur
« away » est testé par le vrai chemin `visibilitychange` du noyau (faux `document`). Au relâchement
d'un glissement local, `paintPeers` repeint (il était sauté pendant la prise). Le fichier enregistré
est vérifié par `JSON.stringify` du planning estampillé : `serializeWith` du noyau a besoin d'un
document HTML analysé, absent des tests, et c'est sa seule transformation.

## 2026-12-18 — Synchronisation, ticket 07 : deux reprises (le pseudonyme borné, l'offre au passage en Édition)

**Décision 500 — un pseudonyme est borné et nettoyé là où il est LU, pas seulement là où on le tape.**
Question de Julien : « risque d'injection ? ». Non pour les balises : un nom ne s'affiche que par
`textContent`, jamais comme HTML. Les vrais risques étaient la **longueur** et les caractères
**invisibles ou directionnels**, qui permettent de se faire passer pour un autre (un `U+202E`
retourne ce qui suit ; un `U+200B` fait deux noms identiques à l'œil). Module pur
`src/sync/pseudonym.ts` : `cleanPseudonym` retire U+0000–001F, 007F–009F, 200B–200F, 202A–202E,
2066–2069 et FEFF, réduit les espaces, **coupe à 30 points de code** (pas en unités UTF-16 : un
émoji ou un accent n'est jamais cassé) et rend `''` s'il ne reste rien ; `peerName` y ajoute « Guest »
(affiché « Invité ») pour tout ce qui n'est pas un texte ou ne laisse rien. Appliqué : au champ du
dialogue (`maxlength`, qui compte en unités UTF-16 et peut donc couper un peu plus tôt ; le
nettoyage de la validation, lui, est exact), au stockage de l'ordinateur (lecture **et** écriture
du pré-remplissage), et surtout à **l'unique endroit où le nom d'un pair entre dans
l'application** (`peerViews` et `people()` dans `replica.ts`) : un pair hostile envoie ce qu'il veut
sur le réseau, la limite du champ ne le protège pas. Les consommateurs (anneaux, bulles, liste des
présents, dialogue) reçoivent des noms déjà nettoyés. Testé : 31 caractères coupés, émojis et accents
intacts, contrôles et bidi retirés, nom vide → « Guest », 10 000 caractères d'un pair → 30, y compris
à travers la salle de répliques.

**Décision 501 — la limite se lit sur la sortie, pas sur la saisie.** `people()` nettoie aussi *mon*
nom (lu du stockage) : un nom trafiqué dans le stockage de l'ordinateur ne passe pas non plus.

**Décision 502 — règle d'ÉTAT : en Édition, tout pair présent qui n'est pas synchronisé avec moi
est interrogé ; en Lecture, seulement s'il tient un contenu différent (REMPLACE la « limite connue »
des décisions 480–489, et la première formulation de cette décision, liée au seul passage).**
Règle de Julien : éditer à côté de quelqu'un sans travailler ensemble est la chose à éviter. Une
première version ne posait la question qu'au *passage* Lecture → Édition ; elle laissait deux cas
silencieux — « je suis déjà en Édition, contenu identique, l'autre arrive plus tard » et « les deux
ouvrent déjà en Édition » — où l'on édite sans synchronisation : le pire. `decideOffer` reçoit donc
le **mode** (obligatoire) et lit un état : un pair demande si son verdict est « différent » (pris
une fois par arrivée, comme avant) **ou** si je suis en Édition. Le passage Lecture → Édition n'a
plus rien de spécial : il change l'entrée, donc il interroge pour les pairs déjà là ; le retour en
Lecture retire la question des pairs au contenu identique. Une fois par arrivée et par pair : le
départ d'un pair efface son verdict, son retour est une nouvelle arrivée. Celui qui est déjà
synchronisé n'est jamais interrogé. **Un refus** fait de ce document une copie au `docId` neuf, qui
quitte la salle (décision 485) : celui qui revient ensuite s'annonce dans l'ancienne salle, où la
copie n'est plus — la salle est dérivée du `docId` (`room.ts`), et le canal de même machine est
renommé par le noyau au changement de `docId`. Le banc d'essai garde pourtant son réseau
branché ; le test coupe donc la copie pour figurer l'autre salle et vérifie qu'elle ne connaît
personne après le refus. Si le navigateur ferme le dialogue de lui-même (Chrome le fait à un
second Échap), `dismissed()` le remet tant que la question tient. Testé par la salle de
répliques sur présence × contenu × mode × acceptation de l'autre × ma réponse.
*Ce que cela ne règle pas :* deux fichiers identiques ouverts en Lecture et qui divergent
sans que personne n'entre en Édition — impossible, l'édition est ce qui fait diverger.

**Décision 503 — le nettoyage du pseudonyme est durci (complète 500).** Retirés aussi : les
étiquettes `E0000–E007F`, les sélecteurs de variation (`FE00–FE0E`, `E0100–E01EF`), les opérateurs
invisibles `2060–2064` et `206A–206F`, `061C`, `00AD`, `034F`, `180E`, les bourrages `115F`, `1160`,
`3164`, `FFA0`, `2800`, l'annotation `FFF9–FFFB`. **Choix pour les émojis :** `FE0F` est gardé après
un pictogramme et `200D` entre deux pictogrammes (une famille, un cœur gardent leur forme), retirés
partout ailleurs — au prix des drapeaux à sous-division (Angleterre…), qui reposent sur les
étiquettes. La coupe est par **grappe** (`Intl.Segmenter`, points de code à défaut) : jamais un
drapeau ni une famille en deux. Au plus **trois signes combinants** par lettre de base (sinon trente
points de code pouvaient être une lettre et vingt-neuf accents qui débordent sur l'interface). Le
nettoyage est idempotent (testé). Le champ du dialogue n'a plus de `maxlength` (il compte des
unités UTF-16, le plafond des grappes) : à chaque saisie (hors composition IME) la valeur est
plafonnée et débarrassée de l'invisible **sans toucher aux espaces**, à la fin d'une composition
de même, et nettoyée en entier à la perte du focus et à la validation. *Le noyau lit la clé
stockée BRUTE* pour sa présence sortante : une valeur trop longue ou piégée, stockée avant ces
limites, est réécrite nettoyée une fois au démarrage (`tidyStoredPseudonym`, testé) ; le noyau n'est
pas touché. *Duplication à signaler :* `chrome/bar.ts` refait un test sur `''` / « Guest » sur un
nom déjà nettoyé par `peerName` ; elle est inoffensive et hors de ce périmètre.

## 2026-12-18 — Synchronisation, ticket 08 : les pastilles et la palette vive

*Deux demandes de Julien après ses essais ; elles remplacent la liste « Qui est là » et la palette
sombre de l'entrée précédente.*

**Décision 510 — les présents sont des pastilles rondes tout à droite de la première rangée.** Chacune
est de la couleur de la personne et porte les **deux premières lettres** de son pseudonyme, en capitales
(`peer-badges.ts`, pur et testé) : coupées par caractère perçu et non par unité UTF-16 (un caractère
astral ou une lettre et son accent ne sont jamais coupés), les signes et espaces de tête sautés
(« J-P » → « JP »), un nom d'une lettre → une lettre, « Guest » / vide → « Invité ». Deux personnes de
mêmes initiales se distinguent par la couleur (la palette en donne deux différentes) et par la liste.
Sa propre pastille est montrée même seul dans la salle (dès qu'on a dit oui, pas avant). La zone est posée en absolu dans la place que la barre lui garde (`--peers-w`) : elle reste sur la rangée du titre même en fenêtre étroite, au lieu de passer à la ligne, et elle est au-dessus de la zone des messages. L'ordre est celui de la salle : soi d'abord, puis par arrivée.

**Décision 511 — la liste complète est flottante, au survol ou au focus clavier.** Une liste verticale
semi-transparente (`color-mix` sur `--bg`, flou d'arrière-plan) avec la puce de couleur, le **nom complet**
(« (vous) » sur soi, atténué si l'onglet est en arrière-plan). Elle est **en CSS seul** (`:hover`,
`:focus-within`), en position absolue sous la zone et **ancrée à droite** : elle ne décale rien, ne peut
pas déborder à droite, et une bande invisible comble l'intervalle pour que le pointeur passe de la
pastille à la liste sans la perdre. La zone prend le focus (`tabindex=0`) et son nom accessible liste les
noms. Les noms sont posés par `textContent`, toujours. **La règle du ruban qui se replie n'est pas
touchée :** le ruban est un nœud à part, sous la première rangée, dont la largeur ne dépend pas d'elle ;
les pastilles sont `flex: none` au bout de la rangée, donc prioritaires sur le titre, qui rétrécit.

**Décision 512 — palette vive, sans gris, attribuée dans l'ordre d'arrivée ; les couleurs sont
LOCALES à chaque écran.** *Renverse la décision 490 sur le hachage :* le n-ième arrivant prend la
première place libre d'une liste ordonnée (rouge, vert, violet, ambre, cyan, magenta, orange,
turquoise, indigo, citron vert, bleu, rose), de sorte que les trois premières personnes sont très
contrastées et que chaque place est loin de la précédente (test, ΔE de Lab). La couleur est **gardée
tant que la personne est présente** (`createColorBook`) : un départ ne change la couleur de personne,
et la place libérée va à la prochaine arrivée. **Julien a explicitement renoncé à l'accord entre
écrans** (la spec le voulait ; il préfère la simplicité et peu de code) : le livre est celui de
*cet* écran, deux écrans peuvent montrer un même collègue en deux couleurs, et **rien ne promet « la
même couleur partout »** ; les noms, les initiales et les anneaux disent qui est qui. Hachage et repli
supprimés : à partir de la treizième personne, les couleurs se répètent (place modulo douze). La
palette : douze teintes **vives, aucun gris** (test de saturation), chacune dans une bande de
luminance étroite — assez claire pour un anneau sur le plateau sombre (≥ 3), assez foncée pour un
anneau sur le blanc (≥ 3) — ce qui borne la vivacité du jaune et du citron, qui sont un ambre et un
olive ; chaque paire à ΔE ≥ 15. **Le texte d'une bulle est noir ou blanc selon la meilleure
lisibilité** (`inkFor`, pur, testé) : ≥ 4,5 avec l'encre choisie, calcul WCAG. **Majuscules des
initiales :** `toUpperCase`, indépendant de la langue de la machine (« ilker » → « IL » partout), fait
avant la coupe (« ß » → « SS » : deux lettres au plus), accent décomposé gardé avec sa lettre.

**Décision 513 — non vérifié sans navigateur.** Le rendu des pastilles et de la liste flottante sur les
thèmes clair et sombre, le flou d'arrière-plan, la bande de survol, le focus clavier, la place des
pastilles quand la rangée est étroite et que ses éléments passent à la ligne, et le vif des teintes
à l'œil (un ambre et un olive à luminance bornée ne seront jamais un jaune citron).

## 2026-12-18 — Synchronisation : essayer contre le relais local

Julien a lancé `wrangler dev --port 8787`, posé `picasso-sync-url` dans la console, rechargé, et ne
voyait pas de connexion.

**Décision 520 — ce qui a été mesuré, et la cause.** Contre un vrai `wrangler dev` (Node 22), le
script `picasso/tests/relay-live.integration.ts` joue `attachSync` + `joinRoom` + le vrai
`OnlineTransport` sur un vrai socket, deux clients, une salle dérivée `d…` : les deux passent à
`open`, se voient avant tout accord, et une modification de l'un arrive chez l'autre. Le relais de
Julien (8787, IPv4 et IPv6) accepte aussi une poignée de main avec un en-tête `Origin` de navigateur
(101) : pas de limite d'origine, pas de problème de chemin `/d/d…`, de jeton ni de date de
compatibilité. Le chemin « surcharge → URL » est juste (test unitaire, origine réelle). **Je n'ai pas
pu reproduire une panne de connexion** ; la cause la plus probable est que la connexion marchait **sans
rien montrer** : un relais ouvert n'affiche aucune marque (par construction), et le relais a
`observability` coupée, donc `wrangler dev` n'écrit presque rien. Ce qui restait possible côté
saisie : une valeur qui n'est pas exactement `ws://…` ou un fichier ouvert en `file://` (la surcharge
y est ignorée, exprès). Je n'ai pas pu essayer dans un navigateur (pas de pilote disponible ici).

**Décision 521 — `?relay=` : le moyen sans console.** `http://127.0.0.1:5173/?relay=ws://127.0.0.1:8787`
(`relayHost()`, `sync/relay.ts`). Lu **uniquement depuis une vraie origine** (jamais `file://`),
refuse tout ce qui n'est pas `ws://` ou `wss://` et tout hôte de Bento, est mémorisé sous la clé
`picasso-sync-url` (la même que la surcharge du noyau, non préfixée), si bien que le rechargement
suivant n'a plus besoin du paramètre ; `?relay=` seul l'oublie. Testé (origine réelle / `file://`,
Bento, schéma, oubli).

**Décision 522 — une trace discrète de l'état.** `main.ts` écrit `<html data-relay="connecting|open|
closed">` et une ligne `[picasso] relay: …` dans la console à chaque changement. La marque ⚠ de la
première rangée n'apparaît que sur `closed` (ou après une déconnexion) et disparaît dès `open`.

**Procédure d'essai, deux navigateurs.** (1) Node ≥ 22.19 : `cd server/sync-worker && npx wrangler dev
--port 8787`. (2) `cd picasso && npm run dev`. (3) Dans Chrome, ouvrir
`http://127.0.0.1:5173/?relay=ws://127.0.0.1:8787` ; dans Firefox, la **même adresse** et **le même
fichier** (même `docId` : charger le même picasso, p. ex. celui de l'exemple), car la salle vient du
`docId`. (4) Vérifier : console `[picasso] relay: open`, devtools → Réseau → WS : une connexion
`/d/d…`, trames `hello`/`p` ; pas de ⚠. (5) Chaque navigateur affiche l'autre dans la liste des
présents ; accepter l'offre des deux côtés, puis modifier une activité. Pour tester le ⚠ : arrêter
wrangler (le ⚠ « Déconnecté » apparaît) puis le relancer (il disparaît). Sans wrangler :
`RELAY=ws://127.0.0.1:8787 npx tsx tests/relay-live.integration.ts` sous Node ≥ 22 (hors `npm test`).

**Décision 523 — revue : `?relay=` est limité à la boucle locale.** Tel que livré (521), un *lien*
`…/?relay=wss://attaquant.example` aurait re-pointé la collaboration de l'application, pour de bon
(mémorisé), vers le serveur d'un inconnu : fuite silencieuse du hachage de salle, des tailles, de l'IP et
de la présence, ou déni de service. Désormais (`acceptableRelay`, `sync/relay.ts`) l'adresse n'est
retenue que si c'est un `ws://` ou `wss://` dont l'**hôte analysé** (`new URL`, pas une recherche dans la
chaîne) est `127.0.0.1`, `localhost` ou `[::1]`, sans identifiants ; elle est ramenée à schéma + hôte +
port. Le reste est ignoré : ni utilisé, ni mémorisé — et une valeur déjà présente dans `localStorage`
qui n'est pas locale n'est pas suivie non plus. Bento n'est pas sur la boucle locale, donc exclu par
construction ; un chemin qui dit « bento » n'est qu'un chemin. Jamais depuis `file://`. Remplace la
première phrase de 521 (« refuse tout ce qui n'est pas `ws://` ou `wss://` et tout hôte de Bento »).

**Décision 524 — la lecture n'écrit plus.** `relayHost()` n'a plus d'effet de bord ;
`adoptRelayFromAddress()` lit `?relay=` et mémorise, **une fois**, au démarrage (`main.ts`).

**Décision 525 — une puce, tant qu'un relais de développement est en service.** « Relais local :
connexion… / connecté / injoignable », l'adresse en infobulle (`relayChip`, pure, `sync/status.ts` ; le
dessin est `bar.setRelayChip`). Elle ne paraît que s'il y a une surcharge active : un relais de Picasso
qui va bien ne dit rien, et un relais de développement mémorisé ne peut plus s'oublier. La trace console
et `data-relay` ne se font que dans ce cas. `npm run test:relay` lance le script d'intégration (qui dit
quoi lancer s'il expire).

**Procédure mise à jour (Chrome + Firefox).** Node ≥ 22.19 : `cd server/sync-worker && npx wrangler dev
--port 8787` ; `cd picasso && npm run dev`. Ouvrir **`http://127.0.0.1:5173/?relay=ws://127.0.0.1:8787`**
dans Chrome puis dans Firefox, avec le même picasso (même `docId`). La puce « Relais local : connecté »
paraît dans la première rangée ; devtools → Réseau → WS montre `/d/d…`. Pour revenir au relais de
Picasso : `http://127.0.0.1:5173/?relay=`.

## 2026-12-18 — Synchronisation, ticket 09 : rattraper les dernières 24 heures

Qui ouvre un picasso **seul**, moins de 24 h après que d'autres l'ont modifié dans la salle,
se voit offrir leurs changements dans le même dialogue que le ticket 07 (le second texte, déjà
là : `offer.kind === 'journal'`). La décision reste pure (`decideOffer`) ; ce ticket construit
ce qui manquait derrière la couture `journalDiffers` : **rejouer le journal sur une copie**.

**Décision 530 — rejouer sur une copie, rien d'appliqué.** `sync/catchup.ts` *collecte* ce que
le relais rejoue à la première connexion (le dernier instantané, puis les lots d'opérations, puis
`ready`) par les crochets de `relay.ts` ; ce que la porte (`gate.ts`) n'applique pas avant le oui
n'est donc jamais appliqué, seulement lu. À `ready`, un moteur jetable est restauré de l'état de
l'instantané, nourri des opérations, et son document fil est transformé en planning par `fromWire`.
La comparaison est celle de l'offre vivante : `contentHash` (contenu partagé ; `modified` et l'écran
de chacun hors de la somme). Contenu égal : rien.

**Décision 531 — abstentions et échec sûr : jamais d'offre sur un doute.** Aucune offre si : la salle n'a vu
aucune opération (`q = 0` : l'instantané n'est alors que celui de qui a ouvert la salle en
premier — personne n'a rien modifié) ; aucun instantané n'est venu ; une trame du journal porte un
autre format (`fv`) ; l'état du moteur n'est pas celui de cette version. L'instantané est **estampillé** : `relay.ts` ajoute `fv` (le format du
planning) à l'état qu'il envoie ; un instantané sans `fv` ou d'un autre format n'est pas lu. Les données viennent de
quiconque détient le fichier : tout `throw` (rejeu, `fromWire`, hachage) donne « rien à offrir » avec une trace
discrète, jamais une exception dans l'offre ; un journal de plus de 5000 lots ou 50 000 opérations n'est pas
rejoué (`MAX_BATCHES`, `MAX_OPS`) ; un document d'instantané qui n'a pas de `nodes` en tableau non plus.

**Décision 532 — oui, seul : la copie devient l'état de la salle.** `PlanningSync.adoptReplay`
prend le document rejoué *et l'état du moteur* qui va avec (le chemin de l'adoption du ticket 07,
`takeRoomState`), puis la session repart de cet état : mes modifications suivantes se fondent sur
l'histoire de la salle et ne forment pas une seconde histoire (test : une troisième personne qui
arrive plus tard voit mon travail par-dessus le leur). L'ancienne version va à l'historique, avec
le message du ticket 07. Si quelqu'un a répondu entre-temps (`adopting`), c'est lui qui donne
l'état, pas le journal. Non, seul : copie, historique copié, comme au ticket 07 ; le journal de
l'ancienne identité n'est plus demandé.

**Décision 533 (révisée à la revue) — « ouvrir deux fois de suite ne demande que la première fois », à la lettre.**
La réponse (oui *ou* non) est retenue sur cet ordinateur, une entrée `localStorage` par `docId`
(`picasso-journal-answered-<docId>`, jamais dans le fichier) : l'empreinte (`contentHash`) de l'état de la salle
rejoué *au moment de la réponse*, calculée sur l'identité de la salle (pour qu'une copie, qui a un autre `docId`,
retrouve la même). Tant que l'état rejoué a cette empreinte, l'offre est sautée ; une salle qui a changé (quelqu'un
a travaillé depuis) la redemande ; un autre `docId` est indépendant. **Le compromis :** qui dit oui sans
enregistrer, puis rouvre l'ancien fichier, n'est plus redemandé tant que la salle n'a pas changé — l'historique
garde l'ancienne version et la récupération de l'autosave garde l'état adopté. (Ma première version ne retenait
rien et redemandait ; elle contredisait la ligne du ticket.)

**Décision 534 — un défaut du noyau trouvé en route, corrigé séparément.** `OnlineTransport` traitait
chaque enveloppe dans son propre `async` ; `ready` n'ayant rien à déchiffrer, il passait *devant* les
trames du rejeu encore en déchiffrement : `onReady(seen)` voyait un rejeu incomplet (et, ici, le journal
arrivait après la fin). Les enveloppes sont désormais traitées **dans l'ordre d'arrivée** (une file de
promesses). Rétrocompatible : seul l'ordre change. Commit à part, zone partagée.

**Décision 535 — 24 h.** Le journal disparaît côté relais 24 h après la dernière connexion (ticket 06) :
testé sur le vrai `Room` (horloge fausse) à 23 h (offert) puis 24 h (rien).

**Décision 536 — le banc.** `tests/sync-journal-rig.ts` : le vrai `Room` du relais, en mémoire, et le
vrai `OnlineTransport` (chiffrement, rejeu, instantanés) derrière un faux `WebSocket` ; un `Room` est
chargé par `require` (le relais est du JavaScript sans paquet, que Node lit en CommonJS).

**Décision 537 — ajouté sans que le ticket le demande.** `journalDiffers` devient un objet `journal`
(`differs`, `adopt`, `answered`) dans `OfferingDeps` ; `PlanningEngine` est exporté de `replica.ts` ;
trois fichiers ajoutés à l'exclusion de `tsconfig.json` (DOM-dépendants, vérifiés par `tsconfig.sync.json`).

**Décision 538 — non vérifié sans navigateur.** Le dialogue réel sur une vraie connexion, avec son texte français
« Un picasso de même identité a été modifié par d’autres ces dernières 24 heures, et votre version ne
correspond pas. Télécharger leurs modifications ? » (à lire tel qu'affiché) ; l'adoption seul envoie au plus deux
instantanés (le redémarrage de la session et son bonjour portent chacun l'état de la bifurcation) : inoffensif,
les autres ne lisent un instantané que s'ils attendent, le relais ne conserve que les lots d'opérations ;
la fenêtre où une présence arrive juste après `ready` (l'offre « journal » pourrait s'afficher un instant puis
laisser la place à « quelqu'un est là » : le dialogue est redessiné, jamais empilé) ; le relais local de
`wrangler dev`.

**Décision 539 — limite honnête.** Aucune offre ne vient d'un journal vide : quelqu'un qui édite seul,
sans jamais avoir dit oui à personne, n'envoie rien à la salle (la porte) et ne laisse donc rien à rattraper.

## 2026-12-18 — Adresse du relais : l'adresse locale, provisoirement, pour essayer sans réglage

Julien n'arrivant pas à pointer l'application sur son relais local par la console ni par `?relay=`,
il a demandé de **mettre l'adresse du relais locale directement dans le code**.
`PICASSO_RELAY_HOST` (`picasso/src/sync/room.ts`) vaut donc `ws://127.0.0.1:8787` — l'adresse
de `cd server/sync-worker && npx wrangler dev --port 8787`. La puce « Relais local » du ticket 05
s'affiche aussi dans ce cas (adresse de boucle locale par défaut, pas seulement par surcharge). Le
test de `room.ts` accepte, jusqu'au ticket 10, l'adresse locale **ou** le nom en `.invalid`.

**À rétablir au ticket 10** : remettre le nom qui ne se résout pas (`wss://sync.picasso-relay.invalid`) puis,
au déploiement, la vraie adresse ; retirer la tolérance du test. Tant que c'est fait, un fichier
construit **ne doit pas être distribué** : il tente de joindre un relais sur l'ordinateur de chacun.
Ce n'est pas une fuite (rien ne sort de la machine), mais ce n'est pas le comportement voulu.

## 2026-12-19 — Ticket 10 : l'hébergement du relais, décidé avec Julien

Le dossier de discussion (options, chiffres vérifiés avec leurs sources, ce qui n'a pas pu l'être) a été
supprimé du dépôt à la demande de Julien une fois la décision prise ; il reste dans l'historique git
(`git show a90624a1:docs/relay-hosting.md`). Julien a répondu aux six questions de son § 6 :

1. **Hébergeur : Cloudflare** (Workers et Durable Objects), tel que le relais est construit.
2. **Adresse : on commence sur l'adresse `workers.dev`** du compte, et on ajoutera le **domaine
   personnalisé** quand Julien aura pris son domaine (chez Cloudflare aussi) : une route
   personnalisée sur un sous-domaine dédié, pour pouvoir changer d'hébergeur un jour sans casser les
   fichiers distribués. *Conséquence à garder en tête :* tout fichier distribué tant que l'adresse est
   en `workers.dev` porte cette adresse ; on ne la change qu'en connaissance de cause.
3. **Le code du relais reste public, dans ce dépôt** (c'était « la seule décision de la session restée
   ouverte » de la spec) : il est aveugle par construction, et pouvoir le lire fait partie de la confiance.
   Le déploiement (compte, jetons, secrets) reste privé et hors du dépôt.
4. **Coût : le forfait gratuit au départ.** Julien ajoutera un moyen de faire des dons sur le site.
5. **Panne ou dépassement de quota : rien d'automatique, aucune promesse de disponibilité.** Le fichier
   reste entier. Julien analysera la charge la première année (les compteurs quotidiens servent à cela).
6. **`/stats` : lu par Julien seul** (le secret `STATS_TOKEN` ne sort jamais de chez lui).

**Ce qui reste, dans l'ordre :** Julien déploie lui-même (compte, `wrangler login`, `STATS_TOKEN`,
`wrangler deploy` : § 4 du dossier) ; il donne alors l'adresse ; un agent la met dans
`PICASSO_RELAY_HOST` à la place de l'adresse locale provisoire (et retire la tolérance du test),
essaie à deux navigateurs, et écrit `docs/RELEASING.md`, `CLAUDE.md` et `collab-design.md`.

**Mise en service, 2026-12-19.** Julien a déployé le relais (`wrangler deploy`, wrangler 4.176) sur
`https://picasso-sync.redliquidambar.workers.dev` ; ses vérifications `curl` répondent comme prévu.
`PICASSO_RELAY_HOST` vaut maintenant `wss://picasso-sync.redliquidambar.workers.dev` : l'adresse
locale provisoire, sa tolérance dans le test de `room.ts` et la clause « puce Relais local pour une
adresse locale par défaut » de `main.ts` sont retirées (essayer un relais local : `?relay=ws://127.0.0.1:8787`).
Wrangler a signalé que `workers_dev` et `preview_urls` valent « activé » par défaut : `wrangler.toml` les
dit maintenant explicitement (`workers_dev = true`, `preview_urls = false` — pas de seconde porte
publique sur les URL de prévisualisation) ; **à prendre en compte au prochain `wrangler deploy`**.
Le sous-domaine de compte fait partie de l'adresse, donc du dépôt public et de chaque fichier distribué :
c'est la conséquence connue du choix `workers.dev` (le domaine personnalisé la remplacera). **Julien a
changé ce sous-domaine le 2026-12-19, juste après le premier déploiement** : l'adresse ci-dessus est la bonne, et il a redéployé.
La documentation (`RELEASING.md`, `CLAUDE.md`, `collab-design.md`) est à jour. Reste à Julien l'essai à
deux machines, la coupure et le rattrapage des 24 h sur le relais déployé.

## 2026-12-19 — L'allemand : un troisième catalogue, en orthographe suisse

**Décision :** Picasso parle allemand. `picasso/src/locale-de.ts` traduit les **484 clés** du
catalogue français — c'est-à-dire toute l'interface —, `picasso/src/i18n.ts` l'enregistre sous
`de` et le sélecteur d'À propos offre un troisième bouton, « Deutsch ». Aucun code n'a changé :
c'est exactement ce que les notes 400 et 401 avaient prévu (« une entrée et un catalogue de plus,
et pas de code »), et le commentaire de `i18n.ts` qui annonçait cela au futur le dit maintenant au
passé.

Deux choix tranchés avec Julien avant la première ligne :

1. **Orthographe suisse : « ss », jamais « ß »** (Fusszeile, Grösse, ausserhalb, schliessen). Le
   public visé est scout et alémanique ; en Allemagne et en Autriche cette graphie se lit comme
   suisse, alors que l'inverse se lirait comme une faute en Suisse. Un test le tient
   (`tests/locale.test.ts`).
2. **Le vocabulaire du domaine**, en regard de [CONTEXT.md](../CONTEXT.md) : Track → **Spur**
   (jamais « Spalte », le reliquat de tableur que CONTEXT.md déconseille), Annotation →
   **Anmerkung** (« Notizen » est le bloc Notes et autre chose), planning → **Planung**, ruban →
   **Menüband** (le terme allemand d'Office), panneau → Bereich, bloc → Block, feuille → Blatt,
   annexe → Anhang, camp → Lager, historique → Verlauf. Le fichier le rappelle dans son en-tête,
   pour que la prochaine langue n'ait pas à le redécider.

**Pourquoi un test par-dessus :** `tests/locale.test.ts` est nouveau et garde quatre choses qu'un
catalogue peut perdre sans que rien ne casse — jusqu'à ce qu'un chef le lise : une clé traduite
dans une langue et oubliée dans l'autre, un `{placeholder}` tombé à la traduction (la phrase
affiche alors un trou), un `**gras**` dépareillé, et le « ß ». Il vérifie en plus que **chaque
`t('…')` littéral des sources est dans les deux catalogues** : ajouter une phrase à l'application
est désormais un travail à deux langues. Ce dernier point a trouvé la seule vraie lacune du
français — `'the document itself'`, le chemin affiché quand le validateur ne nomme aucun champ —
qui est maintenant traduite elle aussi.

**Portée :** `picasso/src/locale-de.ts` (nouveau), `locale-fr.ts` (une clé), `src/i18n.ts`,
`src/about.ts` (un commentaire qui citait l'allemand comme langue inconnue), `tests/about.test.ts`
(le sélecteur a trois rangées ; la liste des langues « non portées » passe à l'italien, et un test
de plus lit `i18n.ts` pour que la copie des choix ne puisse plus dériver du registre en silence),
`tests/locale.test.ts` (nouveau). **Aucune version de format n'a bougé** et rien de tout cela
n'entre dans un planning : la langue reste dans `localStorage` sous `picasso-lang`
(docs/PLATFORM.md §3).

**Deux conséquences à connaître :**

- **Le fichier construit passe de 456,5 ko à 486,1 ko** (+29,6 ko, +6,5 %). Le moteur du kernel
  sait déjà faire mieux — `registerI18n({ packed })`, où chaque clé anglaise est stockée **une
  fois** avec ses traductions par position, au lieu d'une fois par langue. À trois langues cela
  vaut la peine d'être mesuré ; à deux cela n'en valait pas. Ce n'est pas fait : Julien n'en a pas
  demandé.
- **Le site de téléchargement reste en français** (`scripts/pages.ts` lit `FR` et rien d'autre).
  C'est l'application qui a été traduite, pas la page de publication.

**Ce qui reste à faire à la main :** l'essai au navigateur. `npm run dev`, le sélecteur d'À propos
sur « Deutsch », puis un tour du menu, du Menüband, des trois éditeurs de listes, de la fiche et de
l'aperçu d'impression — l'allemand est plus long que le français presque partout, et c'est là, pas
dans un test, que se voit une étiquette qui déborde de son bouton.

## 2026-12-19 — Une table : la phrase anglaise stockée une seule fois

**Décision :** les catalogues par langue (`locale-fr.ts`, `locale-de.ts`) sont **supprimés** et
remplacés par **un seul tableau**, `picasso/src/locale.ts` : la phrase anglaise est la **clé de la
ligne**, chaque langue est une **colonne** (`LOCALES = ['fr', 'de']`, dans cet ordre), et
`'Close': ['Fermer', 'Schliessen']` est une ligne entière. C'est le format que Julien avait en
tête, et c'est celui que le kernel sait lire **depuis la reprise de Bento** sans que personne
l'ait jamais appelé : `PackedCatalogs` et `registerI18n({ packed })`. `src/i18n.ts` ne fait plus
qu'une ligne de branchement.

**Pourquoi :** clé = la phrase anglaise veut dire que la phrase anglaise est la clé **dans chaque
langue**. À deux catalogues, les 485 phrases anglaises étaient donc stockées deux fois — 14 ko —
et `deflate` ne peut pas les dédupliquer (fenêtre de 32 ko contre des catalogues qui en font
plusieurs centaines). Deux langues de plus auraient fait quatre copies. Mesuré :

| langues | avant (par langue) | après (table) | épargné |
|---|---|---|---|
| 2 | 62 ko | 48 ko | 14 ko |
| 3 | 93 ko | 65 ko | 28 ko |
| 4 | 123 ko | 81 ko | 42 ko |

Sur le fichier construit, **486,2 ko → 473,9 ko** aujourd'hui ; l'écart grandit à chaque langue.

**L'anglais n'est pas une colonne**, c'est la clé — et c'est de là que vient la seconde propriété
du format : **trois choses disent « pas traduit »** et valent toutes « affiche l'anglais » — un
`0` dans la case, une ligne plus courte que le nombre de colonnes, une clé sans ligne du tout.
Une traduction manquante ne casse donc jamais rien, elle rend une phrase en anglais. Conséquence
pratique, écrite dans l'en-tête du fichier : **une colonne peut être remplie avant d'être
déclarée** (une ligne plus longue que `LOCALES` n'est simplement pas lue), donc une traduction
peut atterrir en plusieurs fois et n'être allumée que complète.

**Le chemin `packed` du kernel n'avait aucun test** — et toutes les chaînes de l'application
passent désormais par lui. `kernel/src/i18n.test.ts` en a maintenant cinq : une colonne par
langue, les trois façons de dire « pas traduit », l'interpolation, l'`alias` (`de-AT` → la
colonne allemande), et qu'une inscription `packed` **ne laisse pas un catalogue simple répondre
en dessous** — celui-là valait d'être vérifié, le moteur gardant les deux formes dans deux champs
distincts. Aucune ligne du kernel n'a changé : c'est une zone partagée, et il n'y avait rien à y
corriger.

**Écart assumé :** `src/locale.ts` **n'importe rien**, pas même le type `PackedCatalogs`. Un
`import type` du kernel tirait `kernel/src/i18n.ts` — et donc `navigator` — dans le projet
compilé **sans DOM**, ce qui faisait échouer le typecheck du modèle. `PACKED` est donc exporté
sans annotation et c'est l'appel à `registerI18n` qui le tient à sa forme, structurellement. Un
catalogue est une donnée : il ne sait rien du moteur qui le lit, et c'est mieux ainsi.

**Portée :** `picasso/src/locale.ts` (nouveau, 485 lignes de table), `locale-fr.ts` et
`locale-de.ts` (supprimés), `src/i18n.ts`, `tsconfig.json` (un commentaire), les six tests et
`scripts/pages.ts` qui voulaient le français — ils appellent `catalogue('fr')`, la seule fonction
qui refait une carte à partir d'une colonne, et que l'application n'appelle jamais.
`tests/about.test.ts` **importe** désormais `LOCALE_CHOICES` au lieu d'en garder une copie (le
fichier ne touche aucun DOM, contrairement à `i18n.ts`), et vérifie que chaque colonne est un
choix et que l'anglais en est un sans colonne. `tests/locale.test.ts` est réécrit autour de la
table : « les mêmes clés dans chaque langue » n'est plus un test, c'est la forme qui le garantit.
`kernel/src/i18n.test.ts` (ajouts seulement). **Aucune version de format n'a bougé**, aucune
chaîne traduite n'a changé, et la langue reste dans `localStorage`.

**Pour ajouter une langue**, désormais : son code dans `LOCALES`, son nom dans `LOCALE_CHOICES`
(écrit dans sa propre langue — jamais traduit), une case par ligne. Rien d'autre, nulle part.

## 2027-01-01 — L'italien : une quatrième colonne, et ce que la table avait promis

**Décision :** Picasso parle italien. Les **485 lignes** de `picasso/src/locale.ts` ont chacune
une case de plus, `LOCALES` devient `['fr', 'de', 'it']`, `LOCALE_CHOICES` offre « Italiano », et
c'est tout : aucun code n'a changé, aucune version de format n'a bougé, et la langue reste dans
`localStorage` sous `picasso-lang` (docs/PLATFORM.md §3). C'est exactement ce que l'entrée
« Une table » du 2026-12-19 annonçait — « son code dans `LOCALES`, son nom dans `LOCALE_CHOICES`,
une case par ligne, rien d'autre, nulle part » — et la première fois que quelqu'un l'a fait.

**Le vocabulaire du domaine**, tranché avec Julien avant la première ligne, comme pour l'allemand
(CONTEXT.md donne l'anglais) :

1. **planning → programma**, son choix, contre « pianificazione » (administratif) et contre un
   « planning » gardé tel quel comme en français. Le risque assumé : « programma » peut se lire
   comme le contenu du camp plutôt que comme l'horaire ; c'est le mot qu'un chef scout dirait.
2. **Track → pista** — le cognat de « piste ». « Corsia » (la voie d'une route, d'une piscine)
   était l'autre candidat ; Julien ne parle pas italien et a laissé trancher. « Colonna » est
   écarté pour la même raison qu'en allemand et en français : c'est le reliquat de tableur.
3. **Team (de participants) → squadra**, son choix ; la liste s'appelle « Squadre/gruppi » comme
   le français dit « Équipes/groupes ». Et, **par conséquent**, l'équipe de responsables devient
   « **team di responsabili** » — l'emprunt, délibérément, pour que « squadra » reste aux
   participants. Les deux notions ne se confondent nulle part, ce que CONTEXT.md exige.
4. Le reste, fixé dans l'en-tête du fichier pour la prochaine langue : ruban → barra
   multifunzione, panneau → pannello, bloc → blocco, feuille → foglio, annexe → allegato, camp →
   campo, historique → cronologia, annotation → annotazione, fiche → scheda, bibliothèque →
   libreria, relais → **relay** (« relè » est l'appareil électrique). Annuler → « Annulla »,
   Rétablir → « Ripeti », ce qui laisse « Ripristina » à Restaurer seul.
5. **Le registre** : l'infinitif impersonnel partout où l'italien d'interface le fait
   (« Salvare prima la copia »), la troisième personne de politesse là où un possessif est
   inévitable (« il suo pseudonimo »). Ni « vous » ni « Sie » n'ont de traduction directe ici.

**Une règle typographique, et un test pour elle :** l'italien n'espace pas ce que le français
espace. `«{name}»` et non `« {name} »`, `Rimuovere la pista?` et non `… pista ?`, `{percent}%` et
non `{percent} %`. La faute vient toujours du même geste — traduire la case de gauche en gardant
ses espaces —, donc `tests/locale.test.ts` la refuse sur la colonne entière, comme il refuse le
« ß » dans l'allemande.

**Ce que ça confirme :** le fichier construit passe de **474,4 ko à 490,1 ko**, soit **+15,7 ko**
pour une langue entière. L'allemand, à l'époque des catalogues par langue, en coûtait **29,6**
— parce qu'il stockait une deuxième fois les 484 phrases anglaises. La table tient sa promesse :
une langue ne coûte plus que ses propres mots.

**Portée :** `picasso/src/locale.ts` (les 485 cases, `LOCALES`, `LOCALE_CHOICES` et un en-tête qui
dit maintenant le vocabulaire des trois langues et la typographie de chacune),
`picasso/tests/about.test.ts` (le sélecteur a quatre rangées ; la liste des langues « non
portées » passe de l'italien à l'espagnol, et `it-CH` rejoint `de-CH` — une **région** d'une langue
portée n'est pas cette langue quand elle vient d'un choix stocké, que rien n'élargit),
`picasso/tests/locale.test.ts` (la typographie italienne, et `catalogue('it')` relu). Le site de
téléchargement **reste en français** (`scripts/pages.ts` lit `FR` et rien d'autre) : c'est
l'application qui est traduite, pas la page de publication.

**L'essai au navigateur a été fait par Julien le 2027-01-01**, comme pour l'allemand, et il n'a
rien signalé — le sélecteur d'À propos sur « Italiano », puis le ruban, les trois éditeurs de
listes, la fiche, le menu contextuel et l'aperçu d'impression. C'est là, et pas dans un test, que
se serait vue une étiquette débordant de son bouton : « Barra multifunzione », « Squadre/gruppi »
et « Impostazioni di stampa » sont plus longs que leurs équivalents français, mais l'italien reste
à six caractères du français au pire, là où l'allemand allait bien plus loin.

## 2027-01-01 — Les tests du moteur de langues testaient la machine qui les exécute

**Le constat :** six des douze tests de `kernel/src/i18n.test.ts` échouaient, et un septième
passait **pour la mauvaise raison**. Trouvé en vérifiant la colonne italienne ; sans rapport avec
elle.

**La cause, mesurée :** les deux helpers du fichier (`reader`, `packed`) posaient un faux
navigateur par une affectation, `globalThis.navigator = { language }`.

- Sous **node 20** — le node de la machine le 2026-12-04, quand ces tests ont été écrits
  (`b6202b84`, `f69014e6`) — `navigator` n'existe pas du tout : l'affectation **créait** la
  propriété, et tout était vert.
- Depuis, node définit `navigator` comme un **accesseur en lecture seule** (`get` sans `set`).
  L'affectation ne lève rien : elle ne fait rien. Le moteur lit alors le `navigator.language`
  **réel** de la machine — `fr-CH` ici —, donc « a French browser reads French » passait sans
  rien prouver, et chacun des autres (`de-DE`, `de-AT`, `it-IT`, `pt-BR`, la chaîne vide)
  échouait.
- Le bascule date du passage **node 20 → 22 du 2026-12-18**, fait pour la tranche
  synchronisation (le vrai `wrangler dev`, décision 520) ; la machine est à 26 aujourd'hui, et
  garde un node 20 système à côté. Ce n'est donc pas la table des langues qui a cassé ces tests,
  c'est l'outil — et c'est resté silencieux un peu moins de deux semaines.

**Décision :** les tests sont **gardés** — ils couvrent le seul chemin par lequel passe désormais
chaque phrase de l'application (la table `packed`, l'alias, les trois façons de dire « pas
traduit », l'override stocké) — et c'est le **helper** qui est corrigé. Un `stub(name, value)` /
`unstub(name, before)` pose la valeur par `Object.defineProperty` (la technique que
`kernel/src/app.test.ts` employait déjà pour `localStorage`), **rend le descripteur d'origine**
plutôt qu'une valeur, et **vérifie que la pose a pris** : si un runtime refuse cela aussi, les
tests casseront bruyamment au lieu de tester la machine qui les exécute. Un test a été renommé au
passage : « a German or Italian browser » parlait d'un allemand et d'un italien que Picasso ne
portait pas — il les porte maintenant, et ce qui est testé est le silence du moteur devant une
langue que **l'inscription** n'a pas.

**Portée, et l'audit qui va avec :** `kernel/src/i18n.test.ts` seul (les douze passent ; 1391 au
total, typecheck compris). Les autres faux globaux du dépôt ont été vérifiés un par un contre ce
node : `location`, `self`, `document`, `indexedDB` et `window` n'existent pas côté node, une
affectation les invente ; `fetch`, `WebSocket` et `CustomEvent` sont des propriétés de données
inscriptibles ; `localStorage` a un `set`. **`navigator` et `crypto` sont les deux seuls
accesseurs sans `set`** — et `crypto`, personne ne l'affecte. Il n'y avait donc qu'un fichier à
corriger, mais la règle vaut pour le suivant : **un faux global se pose par `defineProperty`, et
on vérifie qu'il a pris.**
