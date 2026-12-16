# Le format de document `picasso/planning`

*Ce document décrit le format **tel que le code le produit** :
`picasso/src/model/` l'implémente, et c'est le code qui fait foi (règle « le
code gagne », [PLATFORM.md](PLATFORM.md)). L'exemple complet ci-dessous a
été **généré par les fonctions du modèle** (seuls les ids ont été remplacés
par des noms lisibles), et `picasso/tests/format-doc.test.ts` vérifie à
chaque exécution des tests que `validatePlanning` l'accepte et qu'il montre
chaque champ d'un planning neuf. Glossaire : [CONTEXT.md](../CONTEXT.md) ;
le raisonnement derrière chaque choix : [DECISIONS.md](DECISIONS.md).*

**Ce qui est livré, ce qui ne l'est pas encore.** Tout ce qui est décrit ici
existe dans le modèle : types, fonctions de modification, calcul des
numéros et validation. Rien ne l'*affiche* encore — la grille (le Board),
l'éditeur, le mode téléphone et l'export PDF sont les tranches suivantes.
Aucun fichier `.picasso.html` n'a encore été distribué : le format peut
encore changer sans migration, et se fige à la première version publiée
(voir [Invariants](#invariants)).

## Le principe

Un picasso est une **grille horaire** : un axe du temps vertical, commun à
tout le planning, et pour chaque **Jour** des **Tracks** — des timelines
parallèles (patrouille, groupe d'âge, lieu : le sens est laissé à l'auteur).

**Le planning déclare la structure une fois, et chaque Jour dit ce qu'il en
utilise.** Les Tracks sont créées au niveau du planning et disponibles tous
les Jours : le `2B` de mardi *est* celui de lundi, donc une activité
déplacée d'un Jour à l'autre reste sur la timeline de sa patrouille. Un Jour
ne stocke que les Tracks qu'il **masque** : un jour de rando qui n'en
montre qu'une et un jour de camp de base qui en montre trois vivent dans le
même planning.

Une Activité occupe un rectangle dans cette grille, exprimé en **heures**
(début, fin) — jamais en pixels ni en index de case, pour qu'une même
activité se rende aussi bien en pleine largeur sur un écran d'édition que
compressée sur un téléphone.

## Exemple complet

Un camp de trois Jours dont un pré-camp, deux Tracks, un champ de chaque
sorte, une équipe de responsables et une Team :

```json
{
  "docId": "6f1c2e0a-3b7d-4c55-9a1e-2d8f4b7c9e10",
  "title": "Camp d’été 2026",
  "format": "picasso/planning",
  "version": 3,
  "modified": "2026-06-20T18:30:00.000Z",
  "grid": { "startTime": "07:00", "endTime": "23:00", "slotMinutes": 15 },
  "startDate": "2026-07-05",
  "days": [
    { "id": "day-pre", "hiddenTrackIds": ["track-2b"] },
    { "id": "day-1" },
    { "id": "day-2" }
  ],
  "tracks": [{ "id": "track-1b", "label": "1B" }, { "id": "track-2b", "label": "2B", "width": 18 }],
  "activities": [
    {
      "id": "act-1",
      "dayId": "day-pre",
      "start": "14:00",
      "end": "17:00",
      "label": "Montage des tentes",
      "trackId": "track-1b"
    },
    {
      "id": "act-2",
      "dayId": "day-1",
      "start": "09:00",
      "end": "10:30",
      "label": "Constructions",
      "categoryId": "ac",
      "trackId": "track-1b"
    },
    {
      "id": "act-3",
      "dayId": "day-1",
      "start": "09:00",
      "end": "10:30",
      "label": "Totems",
      "categoryId": "ac",
      "responsibleIds": ["resp-etheme"],
      "trackId": "track-2b"
    },
    {
      "id": "act-4",
      "dayId": "day-1",
      "start": "12:00",
      "end": "12:45",
      "label": "Déjeuner",
      "categoryId": "repas",
      "teamIds": ["team-lynx"]
    },
    {
      "id": "act-5",
      "dayId": "day-1",
      "start": "21:00",
      "end": "22:00",
      "label": "Feu de camp",
      "categoryId": "cdf",
      "responsibleIds": ["resp-nc", "resp-etheme"]
    },
    {
      "id": "act-6",
      "dayId": "day-2",
      "start": "20:00",
      "end": "24:00",
      "label": "Raid — départ",
      "categoryId": "ac",
      "trackId": "track-1b"
    }
  ],
  "annotations": [
    {
      "id": "note-1",
      "dayId": "day-1",
      "trackId": "track-1b",
      "start": "09:15",
      "end": "09:45",
      "text": "Penser aux gourdes",
      "align": "right"
    }
  ],
  "categories": [
    {
      "id": "ac",
      "name": "Activité créative",
      "color": "#e07a00",
      "prefix": "AC",
      "numbering": { "strategy": "day-number", "scope": "track", "anchorDayId": "day-1" }
    },
    {
      "id": "cdf",
      "name": "Conseil de feu",
      "color": "#8a2be2",
      "prefix": "CDF",
      "numbering": { "strategy": "camp-number", "scope": "day", "anchorDayId": "day-1" }
    },
    { "id": "repas", "name": "Repas", "color": "#5b8c2a" }
  ],
  "library": [
    {
      "id": "lib-constructions",
      "label": "Constructions",
      "categoryId": "ac",
      "defaultDurationMinutes": 90
    }
  ],
  "responsibles": [
    { "id": "resp-nc", "abbrev": "NC", "name": "Noémie Charrière", "role": "Chef de camp" },
    { "id": "resp-ml", "abbrev": "ML", "name": "Marie Lefèvre" },
    {
      "id": "resp-etheme",
      "abbrev": "EThème",
      "name": "Équipe Thème",
      "members": ["resp-nc", "resp-ml"]
    }
  ],
  "teams": [
    { "id": "team-lynx", "name": "Lynx" },
    { "id": "team-grizzly", "name": "Grizzly" }
  ],
  "dayFields": [
    {
      "id": "field-note",
      "type": "text",
      "name": "Remarque",
      "content": { "day-pre": "Arrivée des chefs" }
    }
  ],
  "trackFields": [
    {
      "id": "field-cdj",
      "type": "responsible",
      "name": "Chef de jour",
      "content": { "day-1": { "track-1b": "resp-nc", "track-2b": "resp-ml" } }
    }
  ],
  "planningFields": [
    { "id": "field-lieu", "type": "text", "name": "Lieu", "content": "Les Pléiades" },
    { "id": "field-coach", "type": "responsible", "name": "Coach", "content": "resp-ml" }
  ],
  "view": { "axisWidth": 8, "rowHeight": 1.6, "blocks": { "legend": { "place": "right" } } }
}
```

Les numéros affichés devant ces activités, calculés par
`computeActivityPrefix` et stockés nulle part : `Montage des tentes` (pas de
Catégorie), `AC 1.1 Constructions` et `AC 1.1 Totems` (compte par Track, à
partir de `day-1`), `Déjeuner` (Catégorie sans numérotation), `CDF 1 Feu de
camp`, `AC 2.1 Raid — départ`. Les dates des Jours sont `2026-07-05`,
`2026-07-06`, `2026-07-07`.

## La racine

| Champ | Contenu |
|---|---|
| `format`, `version` | `"picasso/planning"` et un entier ≥ 1. Un fichier d'une version **plus récente** s'ouvre quand même : le format est additif. |
| `docId` | uuid créé une fois, jamais régénéré (voir [Invariants](#invariants)). |
| `title` | Le titre du planning — une donnée, jamais traduite. |
| `modified` | Horodatage ISO 8601, posé à la sauvegarde (`touchModified`). |
| `grid` | L'axe du temps, commun à tous les Jours : `startTime`, `endTime` (`"HH:MM"`) et `slotMinutes`, qui a **deux sens à la fois** : le pas d'aimantation du glisser/redimensionner *et* la durée d'une ligne dessinée (une seule valeur, comme dans un tableur). L'interface propose 10, 15, 20, 30 min ou 1 h. Changer ce pas ne réécrit **aucune** heure d'activité : une activité à 15:45 garde 15:45 et se dessine à une demi-ligne. Par défaut 07:00–23:00 au quart d'heure. |
| `startDate` | Optionnel, `"YYYY-MM-DD"` : la date du premier Jour. Absent, le planning est **générique** et ses Jours n'ont pas de date. |
| `days`, `tracks` | Voir ci-dessous. |
| `activities`, `annotations`, `categories`, `library`, `responsibles`, `teams` | Les collections, chacune une liste d'objets à `id` unique dans la liste. |
| `dayFields`, `trackFields`, `planningFields` | Les champs d'en-tête. |
| `view` | Optionnel : l'intention de mise en page que le document porte. |
| `theme` | Optionnel : `{ background?, color?, accent? }`. |
| `collab` | Optionnel et opaque pour le modèle : sa forme appartient à la couche de synchronisation ([collab-design.md](collab-design.md)). |

Un planning neuf (`createPlanning(titre, { dayCount, startDate? })`) a ses
Jours, **une Track sans nom**, la grille par défaut, et toutes les
collections vides — rien d'autre n'est pré-rempli : le vrai point de départ
d'un planning est un planning précédent (tranche ultérieure).

## Jours et dates

`days` est une liste **ordonnée** de `{ id, hiddenTrackIds? }`. C'est la
position qui dit quel Jour est quand : **la date d'un Jour n'est jamais
stockée**, elle vaut `startDate` + sa position (`dateOfDay`). Déplacer un
camp d'un jour, c'est modifier `startDate` ; insérer un Jour (`insertDay`)
décale ceux d'après ; les ids, eux, ne bougent jamais. Un Jour n'a pas non
plus de libellé — un pré-camp est un Jour ordinaire, placé avant.

`hiddenTrackIds` liste les Tracks que ce Jour ne montre pas. Absent ou vide
= toutes visibles : c'est pour ça qu'une Track créée après coup apparaît
partout sans migration.

## Tracks

`tracks` est une liste de `{ id, label, width? }`, **jamais vide** — il y a
toujours un endroit où poser une activité, et la dernière Track ne peut pas
être supprimée. Le `label` peut être vide : un planning à une seule
timeline n'a pas à lui inventer un nom. Supprimer une Track supprime ses
activités et ses valeurs de champs ; la masquer sur un Jour ne supprime
rien.

`width` est la largeur de la colonne de la Track, en **largeurs de
caractère** (`ch`, l'unité d'Excel) de la police du Board, de 2 à 120.
Absente = la largeur par défaut ; elle n'est jamais écrite dans un
planning neuf, et une Track créée n'hérite jamais de celle de sa voisine.
Elle est la même sur tous les Jours. Une valeur nulle, négative, absurde
ou non numérique est signalée par la validation, au chemin
`tracks[i].width`, et la colonne se dessine à la largeur par défaut.

## Activités

| Champ | Contenu |
|---|---|
| `dayId` | Le Jour. Une activité ne quitte **jamais** son Jour : un raid qui passe minuit est saisi en deux activités, une par Jour. |
| `trackId` | Optionnel. Une Track du camp — n'importe laquelle, même masquée ce Jour-là : l'activité est gardée, simplement pas affichée. **Absent = activité commune**, qui concerne tout le Jour (repas, réveil) et se dessine sur toute sa largeur. |
| `start`, `end` | `"HH:MM"` ; `end` strictement après `start`, et `"24:00"` est une fin valide. Deux activités d'une même Track peuvent se chevaucher (activités parallèles ou au choix). |
| `label` | Le texte libre **seulement** — jamais le numéro calculé. Un numéro que Picasso ne sait pas calculer (« AdA 11.101 ») s'écrit dans le `label` lui-même, ce qui fait qu'aucun changement de Catégorie ne perd de texte. **Peut être vide** : une activité qu'on vient de créer n'a pas encore de nom, et c'est bien le nom vide qui est écrit — pas un texte de remplacement traduit, qui ferait entrer « Activité » dans le fichier d'un lecteur français et « New activity » dans celui d'un anglophone (PLATFORM.md §3). Un lecteur n'affiche alors **rien** à la place : la boîte est là, sans texte. |
| `categoryId` | Optionnel : la Catégorie (couleur et numérotation). |
| `responsibleIds` | Optionnel : qui **mène** l'activité — des personnes ou des équipes de responsables, dans l'ordre où on les a saisis. **Absent = personne**, jamais une liste vide ; un identifiant n'y figure qu'une fois ; aucun n'est « le premier » au sens d'un chef. |
| `teamIds` | Optionnel : quelles Teams **font** l'activité (la vaisselle de dimanche aux Lynx et aux Écureuils), mêmes règles. |

Un fichier de la version 1 portait un seul `responsibleId` et un seul `teamId` : à l'ouverture, chacun devient une liste d'un élément (`upgradePlanning`, appelé là où le fichier est lu) et la `version` passe à 2.

## Annotations

Du texte posé sur le planning, **sans boîte ni fond**, dessiné par-dessus les activités sans jamais changer la façon dont elles se dessinent. Ancrée comme une activité (un Jour, une Track ou tout le Jour), aimantée au pas de la grille, mais elle ne porte ni Catégorie, ni Responsable, ni Team. Elle remplace l'ancienne Catégorie « Texte ».

| Champ | Contenu |
|---|---|
| `dayId`, `trackId` | Comme une activité : **`trackId` absent = sur tout le Jour**. Une annotation ne quitte jamais son Jour. |
| `start`, `end` | `"HH:MM"`, `end` strictement après `start`. |
| `text` | Le texte, retours à la ligne compris. |
| `align` | Optionnel : `"left"` (défaut), `"center"` ou `"right"`. Verticalement, le texte est toujours en haut. |

Un fichier de la version 2 n'avait pas de liste `annotations` : à l'ouverture, ses activités de Catégorie « Texte » (ce nom, couleur `transparent`) deviennent des annotations — même `id`, le `label` pour `text` — et cette Catégorie est retirée (`upgradePlanning`). La `version` passe à 3.

## Catégories et numérotation

`categories` est une liste de `{ id, name, color, prefix?, numbering? }`.
Une Catégorie colore ses activités ; ce n'est pas un gabarit (ça, c'est la
Bibliothèque). Son `id` est un slug choisi (`repas`, `ac`) qui ne sert que
d'identité ; le texte affiché devant le numéro est `prefix`, modifiable sans
qu'aucune activité ne change de Catégorie.

`numbering` = `{ strategy, scope, anchorDayId? }`, absent = **pas de
numéro du tout** (l'activité affiche son `label`, tel quel — même si la
Catégorie a un `prefix`).

| `strategy` | Compte | Exemple |
|---|---|---|
| `day-number` | par Jour, en chiffres | `AC 6.2` |
| `day-letter` | par Jour, en lettres | `AC 6.B` |
| `camp-letter` | sur tout le camp, en lettres | `AC C` |
| `camp-number` | sur tout le camp, en chiffres | `CDF 9` |

- `scope` : `day` compte toutes les Tracks du Jour ensemble ; `track`
  recommence le compte sur chaque Track (deux patrouilles ont chacune leur
  « AC 6.1 »). Une activité commune compte alors avec la **première Track
  visible** de son Jour — celle sur laquelle elle est dessinée.
- `anchorDayId` : le Jour où le compte commence, pour que les Jours de
  pré-camp ne décalent pas tous les numéros. Absent, c'est le premier Jour
  du planning ; si ce Jour est supprimé, la Catégorie retombe sur le premier
  Jour. Une activité placée **avant** son Jour de départ affiche un numéro
  visiblement faux plutôt qu'un blanc : on remonte sans passer par zéro
  (`AC -1.1`, `CDF -1`, `AC -A`).
- L'ordre de comptage : par Jour, puis par heure de début, puis dans l'ordre
  du document. Après `Z` viennent `AA`, `AB`… Une activité sur une Track
  masquée compte quand même.
- **Le numéro n'est jamais stocké** : `computeActivityPrefix(doc, id)` le
  recalcule à chaque appel (`AC 1.1`, ou `1.1` pour une Catégorie numérotée
  sans `prefix`, ou `null`), pour la grille, le téléphone et le PDF — il ne
  peut pas être périmé après une réorganisation.

## Bibliothèque

`library` : `{ id, label, categoryId, defaultDurationMinutes }` — des
activités types qu'on glisse sur la grille pour préremplir une nouvelle
activité (`addActivityFromLibrary`). Une fois créée, l'activité ne garde
**aucun lien** avec son entrée. Embarquée dans le document, jamais partagée
entre fichiers.

## Responsables et Teams

`responsibles` : `{ id, abbrev, name, role?, isTeam?, members? }`.

- `abbrev` est l'abréviation choisie par le chef — pas forcément des
  initiales (`EThème`, `CdJ`). Il peut être **vide** quand le Responsable n'a
  qu'un `name` (un Responsable créé dans la fiche avec plus de trois lettres) :
  le board affiche alors le nom à sa place.
- `role` est le rôle de camp imprimé dans la liste des responsables.
- `isTeam` (`true`, absent pour une personne) fait de l'entrée une **équipe de
  responsables** : c'est le **drapeau** qui décide, non les membres, pour
  qu'une équipe vidée de ses membres reste une équipe. Ajouté sans changer la
  version du format : à la lecture, une entrée qui liste des `members` sans
  `isTeam` est lue comme une équipe.
- `members` (ids d'autres Responsables, jamais vide, sans doublon, jamais
  l'entrée elle-même) sont ceux d'une équipe de responsables, assignée à une
  activité exactement comme une personne. Les membres se
  lisent sur **un seul niveau** : un membre qui est lui-même une équipe
  s'affiche par son nom, sans être développé.

`teams` : `{ id, name }` — des équipes de **participants**, un nom et rien
d'autre. Distinctes d'une équipe de responsables (qui mène), et d'une
Track (même si son label nomme la même patrouille).

Les activités et les champs ne stockent que l'id : renommer une personne ou
une Team se voit partout. En supprimer une la désaffecte partout (activités,
équipes de responsables, valeurs de champs) plutôt que de refuser.

## Champs d'en-tête

Ce que l'application ne pouvait pas prévoir — un chef de jour, une
remarque, le lieu, le coach — est un **champ d'en-tête**. Trois listes,
selon ce que le champ décrit, chaque entrée `{ id, type, name, content }` :

| Liste | Décrit | `content` |
|---|---|---|
| `dayFields` | chaque Jour | map `{ [dayId]: valeur }` |
| `trackFields` | chaque Track, chaque Jour (un chef de jour par patrouille) | map `{ [dayId]: { [trackId]: valeur } }` |
| `planningFields` | le planning lui-même | une seule valeur, absente tant que vide |

- `type` ∈ `text` | `responsible` | `team`. Une valeur est toujours une
  chaîne : du texte, ou l'id d'un Responsable ou d'une Team — le chef de
  jour nommé dans l'en-tête est donc la même entrée que celui qui mène les
  activités.
- Une map plutôt qu'une liste : un Jour ne peut pas porter deux valeurs
  pour un même champ. La plupart des Jours n'ont pas de valeur, et c'est le
  cas normal — pas de clé.
- L'`id` d'un champ est unique sur les trois listes ; le renommer garde ses
  valeurs, le supprimer les emporte. Supprimer un Jour, une Track, un
  Responsable ou une Team retire ses valeurs de chaque champ.
- Le nom d'une Track n'est pas un champ : c'est son `label`.

## Le bloc `view`

L'intention de mise en page qui voyage avec le fichier, pour qu'un
co-chef lise le picasso tel qu'il a été conçu et que le PDF ne dépende pas
de qui a cliqué sur « imprimer ». Optionnel et **clairsemé** : le fichier
ne stocke que les choix faits ; `resolveView` applique les valeurs par
défaut à la lecture.

- **Aucune version du format n'a bougé** pour `isTeam` ni pour `responsibleCounts` :
  tous deux sont additifs et facultatifs, et un fichier qui n'en a pas s'ouvre tel
  quel (`isTeam` est lu depuis `members` quand il manque).
- `responsibleCounts` (booléen, absent = faux) : le bloc des responsables dit
  sur combien d'activités chaque entrée figure, en toutes lettres (« 0 activité »).
  C'est une donnée du document, non une préférence d'écran : le bloc s'imprime.
- `dateFormat` ∈ `dd/mm/yyyy` | `Monday dd mmmm` | `day N` | `Monday`. Par
  défaut `Monday dd mmmm` avec une `startDate`, `day N` sans. (Pour un
  planning sans date, le jour 1 sera traité comme un lundi — convention
  pour le Board, pas encore implémentée.)
- `background` : la couleur de fond du planning (l'en-tête, l'axe des heures et la
  grille la partagent, sans alternance par jour), `#rrggbb`. Absente = blanc
  (celle du thème en mode sombre) ; additif, aucune version changée.
- `axisWidth` : la largeur de l'axe des heures, en `ch` (2 à 120), et
  `rowHeight` : la hauteur d'une ligne, en `em` de la police du Board
  (0,5 à 8) — relative à la police pour que le zoom l'emporte avec lui ;
  un chef la lit en points. Absents = les valeurs par défaut de la feuille
  de style ; jamais écrits dans un planning neuf.
- `blocks.legend`, `blocks.responsibles`, `blocks.metadata`, `blocks.notes`, `blocks.teams`,
  chacun `{ show?, place?, printOn?, order? }` : `place` ∈ `top` | `bottom` |
  `left` | `right` (la place *est* l'orientation : liste verticale sur le
  côté, bande horizontale en haut ou en bas) et `printOn` ∈ `first-page` |
  `every-page` | `none`. `order` (un nombre) range les blocs d'un même
  panneau, le plus petit d'abord ; absent = le rang du bloc dans la liste
  ci-dessus, qui départage aussi les égalités. Par défaut : À propos
  (`metadata`) en haut, Responsables à droite, Légende en bas, Notes masquées
  (à droite, jamais imprimées), la légende des équipes (`teams`) masquée à droite ; la légende imprimée sur chaque page, le reste
  sur la première.
- `panels` : la taille de chacun des quatre panneaux autour du Board —
  `left` et `right` en largeur (`ch`, 8 à 120), `top` et `bottom` en hauteur
  (`em`, 2 à 40). Absente = celle de la feuille de style.

- `blocks.<bloc>.paperPlace` ∈ `top` | `bottom` | `left` | `right` : le panneau où le
  bloc s'imprime, **indépendant** de `place` (l'écran). Absent = la place par défaut du
  bloc (légende en bas, responsables à droite, métadonnées en haut…), jamais celle de
  l'écran de quelqu'un : deux ordinateurs impriment le même papier (DECISIONS 2026-12-16).
  Un fichier ancien dont un bloc a été déplacé à l'écran sans jamais toucher au papier
  peut donc s'imprimer à un autre endroit qu'avant.
  Jamais un numéro de feuille.
- `paper` : `{ size?, orientation?, margins? }` — `size` ∈ `A1` … `A5`, `orientation` ∈
  `landscape` | `portrait`, `margins` = `{ top?, right?, bottom?, left? }` en
  millimètres (0 à 100). Absent = A4 paysage, 10 mm.
- `print` : comment le picasso tombe sur le papier, tout optionnel — `band` ∈
  `every-row` | `first-row` (la bande d'en-tête vers le bas) ; `axis` ∈ `every-sheet` |
  `first-sheet` | `both-edges` (l'axe des heures vers la droite) ; `fitHours`,
  `fitDays` (les deux icônes d'ajustement ; absents = heures ajustées, jours libres) ;
  `scale` (« échelle des jours », 10 à 400 %, lue seulement quand aucun ajustement
  n'est actif) ; `header`, `footer` (deux interrupteurs, allumés par défaut) ;
  `headerGap`, `footerGap` (l'air entre la bande et le planning, en mm) ;
  `headerSlots`, `footerSlots` (trois champs chacun, **creux** : seulement ce qui
  diffère du défaut — un texte à jetons `{title}` `{date}` `{page}` `{pages}`
  `{sheet}` `{summary}`, une famille, une taille en points, gras, italique, souligné,
  une couleur) ; `panels` (la taille des quatre panneaux **de papier**, en unités du
  Board, distincte de `panels` à l'écran) ; `annexe` (présente = la feuille d'annexe
  existe ; `blocs` : pour chaque bloc posé dessus, `{ x, y }` en **millimètres entiers**
  depuis la marge, sur une grille de 5 mm).

`notes` (à la racine du planning, optionnel) est l'unique note libre du
planning, en texte brut — le bloc Notes la rend en sous-ensemble de markdown
(`board/markdown.ts` : titres, gras, italique, code, listes, cases, liens
`http`/`https`/`mailto`, citation, filet ; jamais de HTML brut).

**Aucune version de format n'a changé** pour la tranche du ruban : `order`,
`panels`, `notes` et les nouvelles places par défaut sont tous optionnels et
additifs ; un fichier qui n'en dit rien se lit comme avant, et un fichier
écrit par cette version s'ouvre dans la précédente en ignorant ce qu'elle ne
connaît pas. Seul le *rendu* d'un fichier sans `view.blocks` change (nouvelles
places par défaut).

**Aucune version de format n'a changé non plus pour la tranche impression** : `paper`,
`print`, `paperPlace` sont tous optionnels et additifs, et les valeurs par défaut
(A4 paysage, 10 mm, bande et axe répétés) sont appliquées à la lecture, jamais
écrites dans un picasso neuf. Un fichier qui n'en dit rien s'ouvre comme avant ; un
fichier écrit par cette version s'ouvre dans la précédente en ignorant ce qu'elle ne
connaît pas.

Le confort du lecteur — zoom, défilement, thème clair/sombre, panneaux
repliés — n'entre **jamais** dans le format : il vit en `localStorage`
sous les clés `picasso-*`.

## Ce que le fichier ne contient jamais

- un numéro d'activité calculé (`AC 2.1`) ;
- la date d'un Jour ;
- les préférences d'écran du lecteur, ni la langue de l'interface ;
- une fonction ou du code exécutable — le JSON reste de la donnée pure
  (PLATFORM.md §7) ;
- une ressource externe (image, police, icône) : le document est
  auto-porteur.

## Validation

`validatePlanning(doc)` vérifie un document lu sur disque avant que quoi
que ce soit lui fasse confiance, et renvoie **tous** les problèmes d'un
coup, chacun avec le chemin de la valeur fautive
(`trackFields[0].content["day-1"]["track-1b"]`). Elle vérifie les formes,
les heures et la date, l'unicité des ids, chaque référence (Jour, Track,
Catégorie, Responsable, Team, membre, Jour de départ, valeur de champ), et
chaque valeur tirée d'un ensemble fermé (type de champ, stratégie et portée
de numérotation, valeurs de `view`). Elle **tolère** les champs qu'elle ne
connaît pas, à tous les niveaux, et lit un optionnel écrit `null` comme
absent : c'est ce qui permet à un fichier d'une version plus récente de
s'ouvrir.

Les fonctions de modification gardent le document valide **par
construction** : chacune renvoie un nouveau document sans toucher à
l'ancien, refuse un id inconnu plutôt que de ne rien faire, et une
suppression emporte en cascade tout ce qui pointait vers l'élément
supprimé.

## Invariants

Ce qui est figé **dès maintenant** (PLATFORM.md §2–3) :

1. Le document vit dans le bloc
   `<script type="application/picasso+json" id="picasso-doc">`, en clair,
   et son JSON échappe chaque `<` en `\u003c` — il ne peut jamais contenir
   `</script>`.
2. `format: "picasso/planning"` + une `version` entière.
3. Les **ids sont l'identité** : une activité déplacée, une Track renommée,
   un champ renommé gardent leur id ; les générateurs (import, IA) doivent
   émettre des ids stables.
4. `docId` est stable — jamais dérivé du contenu, jamais régénéré à la
   sauvegarde ; seul un « dupliquer comme nouveau planning » en crée un.
5. Les champs inconnus sont préservés, jamais supprimés à la lecture ni à
   l'écriture.

Ce qui se fige à la **première version publiée** : les noms et la forme de
tout ce qui est décrit ici. Jusque-là, aucun fichier n'existe chez un
utilisateur et le modèle a pu être remodelé librement (DECISIONS.md,
2026-09-26) ; après, le format devient **additif** : un champ peut
s'ajouter, optionnel, jamais être renommé ni changer de sens, et chaque
version doit ouvrir les fichiers de toutes les précédentes.
