# Le format de document `picasso/planning` — brouillon

*Ceci est un brouillon de démarrage, pas une spécification figée : aucun
code ne l'implémente encore. À challenger et ajuster en écrivant
`picasso/src/model.ts` — c'est le code qui fera foi une fois qu'il
existera, pas ce document (voir la règle « le code gagne » dans
[PLATFORM.md](PLATFORM.md)). Ce brouillon reflète la session de
domain-modeling du 2026-09-06 (glossaire dans [CONTEXT.md](../CONTEXT.md),
décisions dans [DECISIONS.md](DECISIONS.md)) et remplace la version
précédente, challengée contre 5 picassos Excel réels de Julien.*

## Le principe

Un picasso est fondamentalement une **grille horaire** : un axe temps
vertical, et pour chaque **Jour** un ou plusieurs **Tracks** — des
timelines parallèles (groupe d'âge, patrouille, lieu... le sens est
laissé à l'auteur du planning). Contrairement à ce qu'on pourrait attendre
d'un tableur, **le nombre et le sens des Tracks varient librement d'un
Jour à l'autre** dans le même planning : un jour de rando n'a qu'un seul
Track quand un jour de camp de base peut en avoir trois (un par
patrouille) — confirmé en dépouillant les fichiers Excel de Julien. Un
Track n'a donc aucune identité qui traverse les Jours.

Une Activité occupe un rectangle dans cette grille : position et durée
s'expriment en **heures** (début/fin), pas en pixels ni en index de case —
c'est ce qui permet à une même activité de se rendre correctement que la
grille soit affichée en pleine largeur sur un écran d'édition ou
compressée sur un téléphone.

## Squelette proposé

```jsonc
{
  "format": "picasso/planning",
  "version": 1,
  "docId": "…uuid…",
  "title": "Camp d'été 2026",
  "modified": "2026-08-23T00:00:00.000Z",

  "grid": {
    "startTime": "07:00",       // borne haute de la grille horaire
    "endTime": "23:00",         // borne basse
    "slotMinutes": 15,          // pas d'aimantation pour le glisser/redimensionner
    "days": [
      {
        "id": "d1",
        "date": "2026-07-01",
        "label": "Lundi — rando",
        "tracks": [
          { "id": "d1-t1", "label": "Tout le camp" }
          // un seul Track ce jour-là
        ]
      },
      {
        "id": "d2",
        "date": "2026-07-02",
        "label": "Mardi — camp de base",
        "tracks": [
          { "id": "d2-t1", "label": "1B" },
          { "id": "d2-t2", "label": "2B" },
          { "id": "d2-t3", "label": "3B" }
          // trois Tracks parallèles ce jour-là — une patrouille chacun
        ]
      }
    ]
  },

  "activities": [
    {
      "id": "a1",
      "dayId": "d2",
      "trackId": "d2-t1",
      "start": "09:00",
      "end": "10:30",                // strictement après `start` — vérifié
      "label": "Constructions",     // texte libre SEULEMENT — voir Catégorie numérotée ci-dessous
      "categoryId": "AC",
      "responsibleId": "r1"
    },
    {
      "id": "a2",
      "dayId": "d1",
      "trackId": "d1-t1",
      "start": "20:00",
      "end": "24:00",                // une activité ne quitte jamais son Jour :
      "label": "Raid — départ",      // la suite est une SECONDE activité, sur d2
      "categoryId": "sport-camp"
    }
  ],

  "categories": [
    // taxonomie qui donne une couleur — distincte de `library` (voir plus bas)
    { "id": "AC", "label": "Activité créative", "color": "#...", "numbered": true },
    { "id": "VC", "label": "Veillée/soirée", "color": "#...", "numbered": true },
    { "id": "SC", "label": "Sport de camp", "color": "#...", "numbered": true },
    { "id": "repas", "label": "Repas", "color": "#...", "numbered": false }
    // pour une catégorie "numbered", l'id EST le préfixe affiché ("AC", "VC"...)
  ],

  "library": [
    // catalogue de préremplissage (nom + durée + catégorie par défaut),
    // glissé depuis un panneau vers la grille — jamais partagé entre fichiers
    { "id": "lib-constructions", "label": "Constructions", "categoryId": "AC", "defaultDurationMinutes": 90 },
    { "id": "lib-dejeuner", "label": "Déjeuner", "categoryId": "repas", "defaultDurationMinutes": 45 }
  ],

  "responsibles": [
    // liste organisée de personnes/équipes, éditable à la volée pendant
    // l'affectation d'une activité ou depuis un écran de gestion dédié
    { "id": "r1", "initial": "JG", "name": "Julien Gasser" }
  ],

  "theme": { "background": "#...", "color": "#...", "accent": "#..." },

  "collab": null   // optionnel, additif — voir collab-design.md ; même
                    // forme que Bento (room/key/on/sync/writerPub/writerPriv)
}
```

### Catégorie numérotée : le préfixe n'est jamais stocké

Pour une catégorie `numbered: true` (AC, VC, SC), le texte affiché devant
une activité (« AC 2.1 ») est **calculé à l'affichage/export**, jamais
stocké :

```
préfixe = `${category.id} ${rangDuJour}.${rangDansLaCatégorieCeJourLà}`
affiché = `${préfixe} ${activity.label}`
```

- `rangDuJour` = position 1-indexée du Jour dans `grid.days`.
- `rangDansLaCatégorieCeJourLà` = position 1-indexée de l'activité parmi
  celles de la même catégorie sur ce Jour, triées par heure de début.

`Activity.label` ne contient donc que la partie libre (« Constructions »,
pas « AC 2.1 Constructions »). Voir la décision et son raisonnement dans
[DECISIONS.md](DECISIONS.md) (2026-09-06).

## Détails d'implémentation restants

Pas des questions de design ouvertes — la session de domain-modeling les a
toutes tranchées (voir [CONTEXT.md](../CONTEXT.md) et
[DECISIONS.md](DECISIONS.md)) — mais des détails que seul le code tranchera
en pratique :

- **Légende catégories + responsables dans l'export PDF** : Julien a
  confirmé que la légende des couleurs de catégorie et la liste des
  responsables doivent apparaître à l'impression. Dérivable de
  `categories`/`responsibles` sans champ de format supplémentaire — mise
  en page à concevoir avec le reste de l'export PDF
  ([architecture.md](architecture.md)).

## Invariants à respecter dès l'implémentation (voir PLATFORM.md §3)

1. `format: "picasso/planning"` plus des champs **additifs et
   optionnels** — les anciens fichiers doivent s'ouvrir dans les shells
   futurs.
2. Les **identifiants (`id`) sont l'identité** — une activité déplacée
   garde son id ; un Track garde le sien même si son `label` change d'un
   Jour à l'autre ; les générateurs (import, IA) doivent émettre des ids
   déterministes.
3. Le JSON du bloc document reste échappé en `<`.
4. Un document auto-porteur ne va rien chercher à l'extérieur au moment de
   l'affichage (pas d'assets externes — pas d'icônes prévues pour l'instant).
5. Chaque document porte un `docId` stable — jamais dérivé du contenu,
   jamais régénéré à la sauvegarde.
