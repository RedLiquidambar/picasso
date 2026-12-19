# Collaboration en direct — design

*Le moteur décrit ici est **déjà implémenté** — repris tel quel de Bento
dans `kernel/src/sync/` (`crdt.ts`, `session.ts`, `online.ts`, `blobs.ts`)
et le relais dans `server/sync-worker/`. Ce document explique le design
pour pouvoir le brancher sur le modèle de document de Picasso ; il ne
décrit pas encore de code spécifique à Picasso, puisque `picasso/`
n'existe pas. Condensé et adapté du `collab-design.md` de Bento — la
section SSO/entreprise et l'historique détaillé des incidents ont été
retirés, hors sujet pour un outil de camp scout.*

## Objectifs et non-objectifs

**Objectifs**

1. Plusieurs personnes éditent le même planning en direct, tout le monde
   converge vers le même document sans qu'un serveur fasse autorité.
2. ~~Les modifications hors ligne se fusionnent au retour de connexion.~~
   **Hors route depuis le 2026-12-06** (décision 385, tranche « nouveau
   picasso, identité, mettre à jour ») : voir le non-objectif ci-dessous. Une
   salle qui perd le réseau et le retrouve converge toujours — c'est le CRDT
   qui le fait et rien ne le retire ; ce qui n'est plus promis, c'est de
   fusionner **deux fichiers** qui ont divergé chacun de leur côté.
3. **Le fichier reste la source de vérité au repos** : toute copie
   sauvegardée s'ouvre seule, pour toujours, sans savoir qu'elle a été
   collaborative.
4. Confidentialité par construction : le relais peut être aveugle (E2EE).
5. Tient dans le fichier — rien n'est chargé depuis le réseau à
   l'ouverture.

**Non-objectifs**

- Fusion caractère par caractère façon Google Docs à l'intérieur d'un même
  champ de texte (les notes d'une activité, par exemple) — dernier
  écrivain gagne par propriété, avec un chemin d'évolution propre si le
  besoin apparaît.
- Rendu serveur ou documents hébergés. Le relais est un tuyau, pas un
  domicile.
- **Fusionner deux fichiers divergents** — deux chefs qui ont chacun
  enregistré leur copie dans leur coin, et qu'on voudrait recoller après. Le
  but est **plusieurs chefs sur LE MÊME fichier, en direct, tant qu'il y a du
  réseau** ; sans réseau, le fichier vit sur un disque partagé et chacun ouvre
  la dernière version enregistrée (décision 385, demandée par Julien :
  « people are usually not expecting to have 2 documents saved in different
  place synchronised »). C'est aussi ce que la tranche de l'identité a rendu
  cohérent : plus aucun enregistrement, depuis l'application, ne produit deux
  fichiers portant la même identité.

  **La machinerie hors ligne de `kernel/src/sync/` reste en place et
  dormante** — journal compacté dans `collab.sync`, `fork`, `mergeSnapshot`,
  `heal`. Rien n'en est retiré : la décision est révisable, un éditeur de
  fusion reste possible plus tard, et jeter du code qui marche pour une
  préférence qui peut changer serait absurde. Même chose pour l'interrupteur
  hors ligne du kernel (`offlineEnabled`, `setOffline`) : aucune interface ne
  l'expose (décision 394), `startNetGuard()` tourne quand même pour qu'un
  `fetch` égaré soit attrapé plutôt que toléré.

## Le choix : un CRDT maison, pas Yjs

Bento a évalué Yjs (l'écosystème mûr, CRDT de texte réel) contre un moteur
maison façonné exactement pour son modèle de document. Le choix a été
le moteur maison, pour trois raisons qui s'appliquent tout autant à
Picasso : chaque activité a déjà un id global, les propriétés sont des
scalaires ou du JSON court, et l'ordre (des activités dans une colonne) se
résout par indexation fractionnaire sans avoir besoin d'un CRDT de
séquence complet. Les opérations restent du JSON lisible — le même
contrat « aller-retour IA » que le reste du format.

## Le modèle de document comme CRDT

- **Identité.** Chaque session de navigateur a un `actorId` aléatoire
  persistant. Chaque opération porte un timestamp de Lamport ; l'ordre
  total `(lamport, actorId)` résout tous les conflits.
- **Forme du document** (`DocShape`, `kernel/src/sync/crdt.ts`) — quatre
  choses que `picasso/` devra déclarer :
  - `parents` — la clé du document qui porte le tableau parent
    (`activities`, si le modèle reste plat ; ou `days` si les activités
    sont imbriquées par jour) ;
  - `children` — la clé qui porte le tableau enfant, ou `null` si le
    document est plat (probable pour un planning : une activité n'a pas
    de sous-éléments) ;
  - `text` — la propriété qui mérite une fusion caractère par caractère
    plutôt qu'un registre dernier-écrivain-gagne (probablement aucune
    pour un planning simple — les notes peuvent rester en LWW) ;
  - `maps` — les clés de niveau document fusionnées par CLÉ plutôt que
    comme une valeur unique (toujours `assets` et `blobs` ; Picasso peut
    ajouter `library` si la bibliothèque doit se fusionner entrée par
    entrée).
- **Opérations**, toutes en JSON : `set` (registre LWW par propriété —
  couvre déplacer/redimensionner une activité, changer son libellé),
  `ins`/`del` (créer/supprimer une activité, avec tombstone), `ord`
  (position fractionnaire — l'ordre au sein d'une colonne).

## Persistance : le fichier est un instantané, la salle est un journal

Le JSON du document dans le fichier est toujours l'**état fusionné
compacté** — un fichier n'a jamais besoin du journal d'opérations pour
s'ouvrir. Le format gagne un seul champ optionnel et additif :

```jsonc
"collab": {
  "room": "wss://…/d/<docId>",
  "key": "…",          // clé symétrique AES-GCM — capacité de LECTURE
  "on": true,
  "sync": { /* état CRDT compacté, pour qu'une copie hors-ligne fusionne au retour */ },
  "writerPub": "…",     // capacité d'ÉCRITURE (paire ECDSA), publique
  "writerPriv": "…"     // présent seulement dans les copies avec droit d'écriture
}
```

## Topologie et transport

```
éditeur ⇄ BroadcastChannel (même machine, gratuit, sans serveur)
éditeur ⇄ wss://<relais>  — Cloudflare Worker + un Durable Object par docId :
          authentifie le jeton de la salle, relaie des trames opaques,
          persiste des opérations chiffrées + un instantané périodique
```

**E2EE.** La clé de salle voyage dans le fichier lui-même (`doc.collab.key`)
— jamais envoyée au serveur, seul un hash prouve la possession. Les
trames sont chiffrées AES-GCM. Le relais stocke du texte chiffré ; une
réquisition n'obtiendrait que du bruit.

**Écritures signées.** Une paire de clés ECDSA distincte de la clé de
lecture sépare « peut lire » de « peut écrire » : une copie lecture-seule
est une copie normale avec la clé privée d'écriture retirée, et le relais
applique cette règle — ce n'est pas juste une case cochée côté client.

**Hors ligne.** Les opérations s'accumulent en IndexedDB par docId ; à la
reconnexion, échange de vecteurs de version dans les deux sens. Une copie
restée longtemps hors ligne fusionne comme n'importe quelle paire de
répliques — c'est tout l'intérêt du CRDT. **C'est le scénario le plus
important pour un camp scout sans réseau fiable** : le glisser-déposer
continue de marcher exactement pareil hors ligne, et la fusion se fait
au premier retour de connexion (même juste entre deux téléphones sur le
même WiFi local, sans internet — via BroadcastChannel si même appareil, ou
en pointant le relais sur une machine du réseau local plutôt que sur
internet).

## Malhonnêteté assumée

- **Surprises du dernier-écrivain-gagne** : deux personnes déplacent la
  même activité en même temps → une seule gagne silencieusement. Atténué
  par la présence (voir qui est sur le même jour) et la granularité par
  propriété (un changement de couleur et un déplacement survivent tous
  les deux ; seule une même propriété touchée en même temps se résout par
  récence).
- **Permanence des tombstones** : supprimer gagne sur une modification
  concurrente ; annuler la suppression est une nouvelle insertion (ce que
  fait un « annuler »).
- **Le relais voit des métadonnées** : horodatage, taille et nombre des
  trames, IP. Jamais le contenu.

## Ce qu'il reste à faire côté Picasso

- Choisir la `DocShape` du modèle `picasso/planning` (voir *Le modèle de
  document comme CRDT* ci-dessus).
- Écrire le `SyncHost` : document vide, réparation d'une vue pointant sur
  une activité supprimée ailleurs, où afficher la présence d'un
  collaborateur sur la grille.
- Réintroduire un crible de convergence (`node scripts/test-sync.ts` chez
  Bento — script retiré de ce dépôt, voir [RELEASING.md](RELEASING.md))
  avant tout changement dans `kernel/src/sync/crdt.ts`.

## Avant de brancher : ce que la revue de Bento a montré (2026-12-02)

> **Résolu (2026-12-14 à 2026-12-19, tranche `picasso-sync`).** Les quinze points ci-dessous ont été
> traités ou sont sans objet ; chacun porte, sous son texte, un bloc « Résolu » qui renvoie à l'entrée de
> `DECISIONS.md` qui l'a réglé (points 1, 4, 5 : ticket 01 ; 3, 7, 8, 9 : ticket 02 ; 6, 10, 12 :
> ticket 03 ; 2 : ticket 04 ; 14, 15 : ticket 05 ; 11, 13 : ticket 07). La conception reste valable ;
> le texte ci-dessous est gardé tel qu'il a été écrit avant de brancher.

*Revue des changements de Bento depuis le fork (`kernel/src/sync/`, le relais, et
les adaptateurs de ses quatre applications), faite avant d'écrire la moindre ligne de
synchronisation de Picasso. Ce qui suit n'est pas du code : c'est la liste de ce qui
cassera ou surprendra, avec l'endroit où Bento l'a appris. Le moteur n'a **jamais
tourné sur un `PlanningDoc`**; tout ce qui est écrit ici comme un fait sur le moteur
a été lu dans le code (`session.ts`, `crdt.ts`), pas observé.*

### A. Les risques d'architecture — à trancher avant d'écrire

**1. Le moteur mute le document en place ; le magasin de Picasso ne le permet pas.**
Toute la session travaille sur `store.doc` *muté* : `state.apply(store.doc, ops)`
(`session.ts` : application des opérations distantes), `store.doc.collab = creds`
(`enableSharing`), `store.doc.modified = …`, `stampInto(doc)` qui écrit
`collab.sync` dans le document à enregistrer, et le contrat `HostStore.commit(fn)` où
`fn` modifie le document. Le magasin de Picasso est une **suite d'instantanés
immuables partageant leurs parties** (2026-10-07, et un test pour le dire : « le
document est une valeur que le magasin remplace, jamais qu'il change »). Muter en
place un instantané, c'est corrompre ceux de la pile d'annulation qui partagent le
même tableau. L'adaptateur devra donc : copier avant d'appliquer (`structuredClone`
du planning, puis le remettre au magasin comme *un nouvel état hors de la pile
d'annulation*), et faire de `commit(fn)` « copier, appliquer `fn`, remplacer ». Un
planning tient en quelques dizaines de Ko : la copie par lot distant est sans
conséquence. Ce qu'il ne faut pas, c'est « faire marcher » en mutant et laisser le
test d'immuabilité tomber.

> **Résolu le 2026-12-14** (tranche `picasso-sync`, ticket 01) : l'adaptateur
> (`picasso/src/sync/replica.ts`) donne à la session un *miroir* du planning sous sa
> forme de fil (`wire.ts`), que lui seul possède ; un lot distant s'applique au miroir,
> `fromWire` en construit un planning **neuf**, et le magasin le prend par
> `applyRemote` — état courant, jamais entrée d'annulation. Aucun instantané déjà dans
> le magasin n'est touché (un test le fige). Voir `DECISIONS.md`, 2026-12-14.

**2. L'annulation.** Le magasin annule en *revenant à un instantané entier*. Avec des
éditions distantes dans l'état courant, revenir à l'instantané d'avant **efface le
travail des autres** — et le différ, qui compare ce nouvel état à l'ancien, en fait
des opérations qui partent chez tout le monde. Bento a tranché ainsi (type, 2026-10) :
une édition distante arrive par `touch()`, **jamais par `commit()`**, donc jamais
sur la pile d'annulation (« ⌘Z = annuler *ce que j'ai fait* »). Mais cela ne suffit
pas pour des instantanés entiers : après une édition distante, l'instantané de la pile
est périmé. Les pistes, du moins cher au plus cher : (a) l'annulation reconstitue le
document en rejouant le *diff inverse* de l'édition locale sur l'état courant (c'est
ce que dit `collab-design.md` de Bento : « inverse par acteur, le différ les produit
gratuitement ») ; (b) la pile se vide quand une opération distante arrive (simple,
mais vexant) ; (c) pas d'annulation pendant une session partagée. **C'est la
décision la plus lourde de la tranche** ; elle touche `store.ts`, ses 1013 tests, et
`markSaved` (point 6). Voir aussi `underLiveIdentity` (déjà fait, plus bas).

> **Résolu le 2026-12-16** (ticket 04) : une quatrième piste, **la rebase des piles**
> (`picasso/src/sync/rebase.ts`, appelée par `applyRemote`). À chaque lot distant, ce que
> le document courant a *réellement adopté* (différence des deux fils avant/après, par
> nœud et par propriété) est écrit dans **chaque** instantané des deux piles là où le
> nœud existe ; les créations distantes y sont ajoutées, les suppressions retirées, l'ordre
> d'un genre repris s'il a été changé ; aucune règle de conflit n'est rejouée, puis
> `repairPlanning` garde chaque instantané valide. Annuler redevient une édition ordinaire,
> envoyée par le différ : ce qu'un autre a changé depuis est déjà égal dans l'instantané et
> reste (`store.lastStepLeft` le compte au moment de l'annulation, `undoLeftMessage` le dit). Seul, rien n'est
> touché. Voir `DECISIONS.md`, 2026-12-16, décisions 470 à 479.

**3. La forme du document : un seul tableau « parent », et tout le reste en registres.**
`DocShape` désigne **un** tableau d'objets à identifiants (`parents`) fusionné objet
par objet, et au plus un niveau d'enfants. Tout autre clé de premier niveau est un
*registre dernier-écrivain-gagne pour la valeur entière* — ou, si on la déclare dans
`maps`, une table clé→valeur fusionnée par clé. `PlanningDoc` a **sept tableaux
d'objets à identifiants** : `activities`, `annotations`, `days`, `tracks`,
`categories`, `responsibles`, `teams` (et `library`, `dayFields`, `trackFields`,
`planningFields`). Si seules les activités sont `parents`, deux personnes qui
ajoutent chacune une Catégorie *en même temps* : l'une disparaît, sans bruit
(l'engine converge, c'est ce qui rend la perte silencieuse). Choix possibles : (a)
transformer les listes en tables par identifiant au moment du diff (le tableau reste
la forme du fichier et de la mémoire ; la table n'existe que sur le fil) ; (b) deux
niveaux (`days` → ce qu'il contient) — mais les activités ont un `dayId` et un
`trackId`, pas d'imbrication, et les Jours bougent ; (c) étendre le moteur à plusieurs
conteneurs. (a) est le moins invasif. **Les activités et les annotations ont besoin
de ça dès le premier jour** ; les Catégories/Responsables/Teams se
modifient assez rarement pour qu'on puisse d'abord accepter la perte, *mais en le
disant*.
L'ordre du tableau (`ord`, indexation fractionnaire) : chez Picasso l'ordre dans
`activities` est incidentel — la grille se lit par heure. Vérifier qu'**aucune** lecture
ne dépende de l'ordre du tableau (départage de deux activités à la même heure, ordre
de lecture de `Ctrl+Entrée`), sinon deux répliques afficheront deux ordres.

> **Résolu le 2026-12-15** (ticket 02) : tout ce qui est une liste d'objets à identifiants
> voyage comme des nœuds — les sept genres du ticket 01, la bibliothèque, et les trois
> listes de champs d'en-tête (`wire.ts`). Deux ajouts simultanés de Catégorie, de
> Responsable, d'Équipe, de Piste, de Jour, de champ ou d'annotation sont tous gardés (la
> salle de répliques, y compris son test aléatoire, le vérifie). Le *contenu* d'un champ
> est une propriété par cellule : deux cellules saisies à la fois, deux valeurs gardées.
> Aucune lecture de l'ordre d'un tableau d'activités ne subsiste (audit de `DECISIONS.md`,
> décision 437 : voies, numéros, lasso, `N`, rapport hors-heures). L'ordre des Jours, des
> Pistes et des listes de référence est du contenu, rangé par le moteur.

**4. Les propriétés d'un objet se fusionnent séparément — et un déplacement en a
plusieurs.** Une activité qu'on déplace change `dayId`, `trackId`, `start`, `end` ; une
qu'on redimensionne change `end`. Deux personnes, l'une déplace et l'autre redimensionne
la même activité : le résultat prend `start` de l'une et `end` de l'autre, soit une
activité peut-être *valide mais que personne n'a faite*, ou *invalide* (`end ≤ start`,
hors des heures du camp). De même `responsibleIds`/`teamIds` sont des listes **entières**
dans un registre : deux personnes qui cochent chacune un Responsable différent sur la
même activité, l'une est perdue. C'est le « dernier écrivain gagne » que le design
assume, mais il faut décider *quelles invariantes le réparateur (`heal`) rétablit* :
`end > start`, l'activité dans les heures de sa Piste, un `dayId`/`trackId` qui existe
encore.

> **Résolu le 2026-12-14** (ticket 01) : la position d'une activité ou d'une annotation
> (Jour, Piste, début, fin) est **une seule valeur** sur le fil (`geo`) : déplacer et
> redimensionner en même temps donne l'un des deux gestes entiers, jamais un mélange
> (un test avec une horloge truquée le montre, et échoue si on éclate la valeur).
> Les listes `responsibleIds` / `teamIds` restent des valeurs entières : deux
> personnes qui cochent en même temps, au pire l'une des deux coches est perdue —
> c'est la règle, elle est connue.

**5. Les invariants du modèle ne sont plus garantis par les mutations pures.** Aujourd'hui
chaque mutation du modèle les maintient (`validatePlanning` le vérifie à l'ouverture).
Une opération distante arrive *sans* passer par elles : une activité ajoutée sur une
Piste qu'un autre vient de supprimer, un Jour supprimé avec une activité ajoutée dedans,
une Catégorie supprimée qui est encore référencée, « un Jour garde au moins une Piste »,
un marqueur « +N » d'une Piste masquée. Le moteur sait faire une **cascade de
suppression** pour un parent (les enfants que le suppresseur *a vus*), pas pour ces
références croisées. À prévoir : passer `validatePlanning` après chaque lot distant et
**réparer** — et la réparation doit être **déterministe**. Bento l'a payé : un `heal()`
qui crée quelque chose avec un identifiant aléatoire fait que deux répliques qui
réparent en même temps créent *deux* objets, et le CRDT garde les deux fidèlement. Tout
identifiant créé par une réparation se dérive du contenu (`docId` + ce qu'on répare).

> **Résolu le 2026-12-14** (ticket 01) : `picasso/src/sync/repair.ts`, après chaque lot
> distant. Une activité sur un Jour ou une Piste disparus disparaît, en silence ; une
> Catégorie, un Responsable ou une Équipe disparus sont lâchés par ce qui les tenait,
> comme le fait la suppression locale ; le seul identifiant que la réparation crée (une
> Piste ou un Jour quand il n'en reste aucun) se dérive du `docId`. La réparation est
> réécrite dans le miroir et part comme n'importe quelle modification.

**6. `markSaved(doc, sent)` suppose que seul ce poste modifie `store.doc`.** Le correctif
du 2026-12-01 cherche `sent` *par identité* sur la pile. Une édition distante remplace
l'état courant hors de la pile : `sent` y est introuvable, et le document serait déclaré
sale à vie (ou propre à tort). Bento a le même nœud : sa « révision monotone » (#579,
`SaveQueue`) avance à **chaque** mutation, distantes comprises (« `store.revision`
advances on every mutation… and every remote apply, even while the space is already
dirty »). Il faudra une révision de ce genre, que l'édition distante incrémente, et
`isCurrent()` en lieu et place de la recherche sur la pile. Une édition distante *marque
sale* même quand le document l'est déjà.

> **Résolu le 2026-12-15** (tranche `picasso-sync`, ticket 03) : la recherche sur la pile
> est partie. Le magasin garde le planning que le fichier tient (`saved`) et « non
> enregistré » est une différence de **contenu** avec lui (`modified` mis de côté), donc
> une édition distante marque sale dans tous les modes, et un enregistrement fait pendant
> qu'elle arrive est propre si et seulement si l'écran dit encore ce qui a été envoyé.
> `markSaved(doc, sent, sentRevision)` : `store.revision` sert de chemin court. Voir
> `DECISIONS.md`, 2026-12-15, ticket 03.

**7. Les dates dérivées et « ajouter un Jour au début » (`startDate`).** Ajouter un Jour
en tête recule `startDate` pour que chaque Jour garde sa date (2026-11-04) : deux
registres (`startDate` et l'insertion du Jour) qui doivent bouger *ensemble*. Concurremment
avec un autre qui change `startDate`, ou qui ajoute aussi un Jour en tête, les dates des
Jours se décalent d'un jour, sans erreur. Ce n'est pas le même cas que les autres :
la bonne réponse n'est pas « le dernier gagne ». À décider (voir 5) : soit `startDate` ne
bouge plus quand on ajoute en tête (la date du Jour devient une donnée du Jour), soit
l'ajout en tête n'est pas permis pendant une session partagée.

> **Résolu le 2026-12-15** (ticket 02) : `startDate` et l'insertion du Jour sont deux
> registres indépendants et **rien n'est bloqué**. Un seul ajout en tête garde les dates
> de tous les Jours existants chez tous. Deux ajouts en tête simultanés gardent les deux
> Jours mais `startDate` ne recule que d'un jour : les Jours d'origine se décalent d'un jour,
> sans erreur, et les répliques s'accordent — coût accepté, un test le nomme.

**8. Ce que le fichier partage, et ce qu'il ne partage pas.** Tout champ de premier niveau
qui n'est ni `parents` ni dans `skipDoc` est **synchronisé**. `view` (largeurs, paper,
impression, disposition des blocs) et `theme` y sont : deux personnes qui règlent le
zoom du papier ou déplacent un bloc s'écrasent mutuellement. C'est peut-être voulu pour
le papier (c'est le document), probablement pas pour la disposition des blocs, que
chacun voudra à sa main. Bento a un mécanisme, la **liste blanche par classe de champ**
(`docfields.ts`, #683, #663, #687 : « un champ de premier niveau est synchronisé,
copié, ou propre au poste ») qui n'est pas dans le noyau de Picasso. À reprendre quand
on aura décidé champ par champ — **c'est un choix de produit, pas un détail** (et le
mode Lecture/Édition, le zoom, le thème clair/sombre vivent déjà hors du fichier : on
n'en parle pas ici).

> **Résolu le 2026-12-15** (ticket 02) : `view` est partagé pour ce qui fait le papier
> (`paper`, `print`, format de date, compteurs, largeur de l'axe, hauteur de ligne, fond,
> et `printOn` / `paperPlace` de chaque bloc) et reste propre à chacun pour sa disposition
> d'écran (`show`, `place`, `order`, `panels`) : `src/sync/shared-view.ts`. Le zoom, le thème
> clair/sombre et le mode ne sont pas dans le document. Point faible connu : un bloc jamais
> placé sur le papier suit la place de l'écran de chacun (décision 433).

**9. Un geste, une fiche, une cellule en cours pendant qu'une édition distante arrive.**
Le magasin tient `gesture`, `session` (la fiche), `noteSession`, `cell`, et `canEdit()`
refuse tout pendant ce temps. Une opération distante qui supprime l'activité qu'on
tient en main, ou qui change la Piste sous la fiche ouverte, doit être *appliquée quand
même* (on ne peut pas faire attendre les autres) : que devient le geste ? Bento a deux
crochets pour ça (`captureView` avant l'application, `clampView` après : « garder la
personne sur la même diapo *par identité* »). Chez nous : annuler le geste si son sujet
a disparu, garder la fiche ouverte mais l'avertir, ne jamais écrire dans un objet qui
n'existe plus. La sélection et le curseur de colonne se rattachent *par identifiant*,
comme `markSaved` le fait déjà.

### B. Le fichier, l'identité et la sécurité

> **Résolu le 2026-12-15** (ticket 02), côté magasin : `applyRemote` annule un geste dont
> le sujet a disparu ou dont les colonnes ont changé, garde une fiche ouverte avec
> `removed` (et n'écrit jamais dans ce qui n'existe plus), ferme une cellule dont la cible
> a disparu, et rattache la sélection et le curseur par identifiant (`src/remote.ts`).
> Le dessin de l'avertissement de la fiche et le rendu après un geste annulé sont du DOM,
> à essayer dans un navigateur.

**10. Le fichier change sous vos pieds — et c'est voulu.** La garde « fichier modifié sur
le disque » (2026-12-01) refuse d'écraser un fichier qu'un autre programme a changé. Avec
la synchronisation, un autre *poste* du même salon enregistre le même fichier (sur un
disque partagé, ou sa propre copie) : ce changement est **attendu**. À distinguer : un
enregistrement fait par un pair du salon (son `collab.sync` est un sur-ensemble du nôtre,
ou nos opérations sont déjà dedans) devient la nouvelle baseline sans demander ; sinon la
fenêtre actuelle. Le noyau a déjà `keepMineOverDisk()` et `readDiskVersion().accept()`.
Une fusion automatique à la lecture (« charger la version du disque » = `mergeSnapshot`
au lieu de remplacer) serait ici bien meilleure que le remplacement. Jusque-là, la fenêtre
reste correcte et sûre.

> **Résolu le 2026-12-15** (ticket 03) — **la règle de ce point est REMPLACÉE.** Il n'y a
> plus de `collab.sync` dans un fichier (le fichier ne porte rien de la synchronisation), donc
> « sur-ensemble du nôtre » n'a plus de sens. La règle est : un fichier changé sur le
> disque dont le **contenu égale l'écran** (`modified` ignoré, `docId` compris) devient
> la nouvelle baseline sans fenêtre ; tout autre changement garde la fenêtre et ses trois
> choix, inchangés. Dans la couche application (`picasso/src/disk-same.ts`, appelée par
> `main.ts` avant la fenêtre) : le noyau n'a pas bougé.

**11. L'identité d'un document n'est jamais celle d'un instantané.** Fait le 2026-12-02 :
une restauration de l'historique, un Ctrl+Z, « charger la version du disque » reprennent
le contenu, **jamais `docId` ni `collab`** du planning ouvert (`withLiveIdentity` dans
`history.ts`, `underLiveIdentity` dans `store.ts`). Raison, vérifiée chez Bento : sinon
« Ctrl+Z » après « arrêter le partage » le rétablit, après « renouveler les clés » les
clés révoquées reviennent (la révocation n'est effective que dans le fichier), et sous
`file://` (IndexedDB partagé) n'importe quelle page peut déposer une entrée portant le
salon de son choix. L'historique n'écrit plus `collab` dans IndexedDB (clés de lecture,
clé privée d'écriture) et le hachage de contenu l'ignore : `collab.sync` change à chaque
enregistrement, et sans cela le bandeau « travail récupéré » s'offrirait à tort.

> **Résolu le 2026-12-16** (ticket 07) : l'identité ne change que par **un geste de la
> personne**, jamais par la salle. Dire oui garde le `docId` (la salle est celle du
> fichier ; l'état de la salle remplace le contenu, pas l'identité) et met l'ancienne
> version dans l'historique (`history.keep`). Dire non fabrique une copie : un **nouveau**
> `docId`, sans `collab`, hors de la salle, et la chronologie de l'ancienne identité y est
> **copiée** (`history.inherit`, jamais déplacée : deux onglets de la machine peuvent
> encore travailler sous l'ancienne). Voir `DECISIONS.md`, 2026-12-16, décisions 480–489.

**12. Les verbes de partage ne sont pas des éditions.** Démarrer, arrêter, renouveler
les clés écrivent `doc.collab` : ce n'est pas annulable, mais cela **doit allumer le point
« non enregistré »** (chez Bento, dash l'avait oublié : fermer la fenêtre perdait la
révocation, sans avertissement — #597). « Renouveler les clés » est une révocation : elle
ne vaut que quand le fichier contient les nouvelles clés.

> **Résolu le 2026-12-15** (ticket 03) : sans objet pour Picasso. Il n'y a ni verbe de
> partage ni clé à écrire — la salle et sa clé se dérivent du `docId` — et un fichier
> enregistré depuis une réplique ne porte ni clé ni état du moteur (un test le fige) ; un
> `collab` hérité déjà dans un fichier est laissé tel quel, et ne compte pas dans « non
> enregistré » (session, pas contenu).

**13. Une copie en lecture seule ne s'édite pas, quelle que soit la façon dont elle est
arrivée.** Chez Bento, le verrou est **dérivé**, recalculé à chaque changement (`locked` =
rôle ≠ rédacteur), pas décidé à l'ouverture : charger, restaurer, annuler un remplacement
— tous passent par là, sans un chemin à oublier. Picasso a déjà Lecture/Édition ;
une copie « lecteur » est un troisième cas : **Édition impossible**, et un enregistrement
sans la clé privée d'écriture qui ne doit pas pouvoir dériver du salon sans le dire. Ses
éditions locales n'atteindraient jamais les autres, mais seraient écrites dans le
fichier. Les commits du moteur lui-même (qui écrit les images d'un pair) passent avec
`system: true`.

> **Résolu le 2026-12-16** (ticket 07), pour la part « copie » du point : il n'y a pas de
> copie en lecture seule. Refuser l'offre fait de ce document une copie **ordinaire** —
> modifiable, avec son identité et sa propre salle (où elle est seule jusqu'à ce que
> quelqu'un ouvre *ce* fichier) — et le message « Ce document devient une copie » le dit.
> Voir `DECISIONS.md`, 2026-12-16, décisions 480–489.

**14. Le relais, la clé, l'hôte.** Le relais est celui de Bento (`sync.bento.page`),
et `online.ts` lit encore Bento comme hôte par défaut. Posez `appConfig().syncHost`
(2026-12-01) *avant* de brancher, sinon un picasso d'un camp passe par l'infrastructure
d'un autre projet. Les surcharges de développement (`picasso-sync-url`) ne sont lues que
depuis une vraie origine. Pour tester : `wrangler dev` sur `server/sync-worker/`, avec
l'hôte pointé dessus.

> **Résolu le 2026-12-15** (tranche `picasso-sync`, ticket 05) : `configureApp({ syncHost })`
> reçoit `PICASSO_RELAY_HOST` (`picasso/src/sync/room.ts`, un nom en `.invalid` jusqu'au
> déploiement du ticket 10) et `relayHost()` (`sync/relay.ts`) **refuse** de répondre si
> l'application n'a rien configuré, au lieu de retomber sur Bento. Le noyau garde sa
> constante par défaut, intacte. Voir `DECISIONS.md`, 2026-12-15, décisions 450–459.

**15. Format et versions.** Le moteur marque les clés `format`/`version` comme jamais
synchronisées, mais **l'état CRDT stampé dans le fichier (`collab.sync`) est indexé par
identifiants** : un changement de format qui déplace des objets d'un tableau à l'autre
(le passage 2→3 des « Texte » en annotations l'a fait) laisse un état qui dit autre chose
que le document. Règle : une montée de format qui touche les identifiants ou les tableaux
**jette `collab.sync`** (le salon, lui, reste) et le dit, ou bien refuse de monter un
fichier dont un pair est resté à l'ancienne version. Deux postes à deux versions du
format dans un même salon est le cas à ne pas laisser se produire sans rien dire.

> **Résolu le 2026-12-15** (ticket 05) : toute trame sortante porte `fv`, la version du
> format du planning ; toute trame entrante dont `fv` diffère de celle du poste (ou
> qui n'en porte pas) est **ignorée entière** avant que la session la lise —
> `picasso/src/sync/gate.ts`. Aucun document ni opération ne circule donc entre deux
> versions, et la première rangée dit lequel doit mettre à jour. La montée de format qui
> jette `collab.sync` n'est pas nécessaire tant que l'état n'est pas écrit dans le
> fichier (il ne l'est pas : l'adaptateur donne à la session des identifiants vides).

### C. Reprises du noyau, déjà faites ou à faire au branchement

- **Fait (2026-12-02) :** présence qui survit à un onglet en arrière-plan (TTL 13 s → 75 s,
  battement immédiat au changement de visibilité, champ additif `away`) ; un *fork* hors
  ligne renvoie son instantané aux pairs qui arrivent *ensuite* (un second onglet sur la
  même machine, par `BroadcastChannel` qui n'a pas de rejeu). Deux changements isolés du
  noyau, additifs sur le fil (Bento #534, #608).
- **À reprendre en branchant :** le garde `text:false` de `toJSON` (Bento #500) — dormant
  tant qu'aucune propriété n'a `text` ; la liste blanche par classe de champ (#683, #687,
  voir 8) ; les corrections des blobs (#955, #552, #604, #509) **ne concernent pas Picasso
  aujourd'hui** (aucune image dans le document), à reprendre le jour d'une
  bibliothèque d'images ; l'identité d'une personne dans la présence (`bento/id`, #1007…)
  est un système propre à Bento, hors sujet.
- **Le crible de convergence** (`scripts/test-sync.ts` chez Bento) n'est pas dans ce dépôt
  et il est nécessaire *avant* le premier changement de `crdt.ts` : le document de Picasso
  n'est pas celui pour lequel le moteur a été éprouvé (point 3). À écrire sur `PlanningDoc`,
  pas seulement à reprendre.
- **La détection de ce qu'un hôte natif fait** (`launchQueue`, #650, #654, #749) n'a rien
  à voir avec la synchronisation.

### Ordre suggéré

1. Les décisions 2 (annulation), 3 (forme) et 8 (ce qui se partage) — chacune change le
   modèle ou le magasin, aucune ne se rattrape après coup.
2. Un banc de convergence sur `PlanningDoc` (deux répliques, des éditions concurrentes
   tirées au hasard, `validatePlanning` vrai à la fin).
3. L'adaptateur `SyncHost` (copie avant application, `heal` déterministe, `captureView` /
   `clampView`), BroadcastChannel seul d'abord — deux onglets, aucun serveur.
4. Le verrou « lecteur » et le point non enregistré des verbes de partage.
5. Le relais, avec `syncHost` posé.
