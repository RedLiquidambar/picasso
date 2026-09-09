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
2. Les modifications hors ligne se fusionnent au retour de connexion —
   utile sur le terrain, sans réseau fiable.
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
