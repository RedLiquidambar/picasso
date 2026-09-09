# Le format de document `picasso/planning` — brouillon

*Ceci est un brouillon de démarrage, pas une spécification figée : aucun
code ne l'implémente encore. À challenger et ajuster en écrivant
`picasso/src/model.ts` — c'est le code qui fera foi une fois qu'il
existera, pas ce document (voir la règle « le code gagne » dans
[PLATFORM.md](PLATFORM.md)).*

## Le principe

Contrairement au modèle de Bento (des éléments positionnés en pixels
absolus sur des diapositives), un picasso est fondamentalement une
**grille horaire** : un axe temps vertical, un ou plusieurs axes
secondaires horizontaux (jours, groupes, lieux…), et des activités qui
occupent un rectangle dans cette grille. La position et la durée d'une
activité s'expriment en **unités de temps** (heure de début/fin), pas en
pixels — c'est ce qui permet à une même activité de se rendre correctement
que la grille soit affichée en pleine largeur sur un écran d'édition ou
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
      { "id": "d1", "date": "2026-07-01", "label": "Lundi" }
      // un panneau de grille par jour de camp
    ],
    "columns": [
      { "id": "c1", "label": "Grand jeu" },
      { "id": "c2", "label": "Louveteaux" }
      // colonnes parallèles À L'INTÉRIEUR d'un jour — groupes, lieux,
      // équipes... le sens exact est laissé à l'auteur du planning
    ]
  },

  "activities": [
    {
      "id": "a1",
      "dayId": "d1",
      "columnId": "c1",
      "start": "09:00",
      "end": "10:30",
      "label": "Grand jeu — chasse au trésor",
      "categoryId": "jeu",       // référence dans `library`
      "color": "#..."            // ou hérité de la catégorie si absent
      "notes": "Prévoir les foulards par équipe"
    }
  ],

  "library": [
    { "id": "jeu", "label": "Jeu", "defaultDurationMinutes": 90, "color": "#..." },
    { "id": "repas", "label": "Repas", "defaultDurationMinutes": 45, "color": "#..." }
    // bibliothèque d'activités standards, glissées depuis un panneau
    // vers la grille pour créer une activité pré-remplie
  ],

  "theme": { "background": "#...", "color": "#...", "accent": "#..." },

  "collab": null   // optionnel, additif — voir collab-design.md ; même
                    // forme que Bento (room/key/on/sync/writerPub/writerPriv)
}
```

## Questions ouvertes (à trancher avant/pendant l'implémentation)

- **Sémantique des colonnes.** `days` × `columns` couvre « plusieurs jours,
  chacun avec des tracks parallèles » — est-ce le bon découpage pour tous
  les usages (une seule journée d'activité vs un camp de plusieurs
  semaines) ? Faut-il autoriser des colonnes différentes par jour, ou un
  jeu de colonnes fixe pour tout le planning ?
- **Chevauchement.** Deux activités peuvent-elles se chevaucher dans la
  même colonne (ex. une activité optionnelle en parallèle) ? Si oui, il
  faut un sous-découpage horizontal au sein d'une colonne — sinon, une
  contrainte de validation au moment du glisser-déposer.
- **Mode téléphone : lecture ou édition limitée ?** Le besoin exprimé est
  « consulter le planning pendant les activités, édition limitée ». Est-ce
  une propriété du DOCUMENT (un champ `locked` par activité, à la Bento
  `readonly`), ou uniquement une adaptation d'interface (même document,
  UI tactile qui expose moins d'actions) ? Probablement la seconde option
  — pas de champ de format nécessaire — mais à confirmer avant de coder
  l'éditeur.
- **Bibliothèque d'activités : dans le fichier ou partagée entre
  fichiers ?** Le brouillon la met dans `library`, embarquée dans chaque
  planning (cohérent avec « un seul fichier »). Si Julien veut une
  bibliothèque personnelle réutilisée d'un camp à l'autre, il faudra un
  mécanisme d'import/export de la bibliothèque plutôt qu'un stockage
  externe — pas de backend, pas de compte.
- **Icônes d'activité.** Si la bibliothèque doit porter des icônes, suivre
  le principe Bento : icônes embarquées comme `data:` URI dans un
  `assets` top-level (voir comment `slides` le faisait), jamais chargées
  depuis une URL externe.

## Invariants à respecter dès l'implémentation (voir PLATFORM.md §3)

1. `format: "picasso/planning"` plus des champs **additifs et
   optionnels** — les anciens fichiers doivent s'ouvrir dans les shells
   futurs.
2. Les **identifiants (`id`) sont l'identité** — une activité déplacée
   garde son id ; les générateurs (import, IA) doivent émettre des ids
   déterministes.
3. Le JSON du bloc document reste échappé en `<`.
4. Un document auto-porteur ne va rien chercher à l'extérieur au moment de
   l'affichage (assets embarqués en `data:` URI).
5. Chaque document porte un `docId` stable — jamais dérivé du contenu,
   jamais régénéré à la sauvegarde.
