# Architecture — comment un fichier `.picasso.html` sera construit

*Document d'architecture partiellement cible : `picasso/` existe — le
modèle, le board, la sauvegarde, et depuis le 2026-10-07 un éditeur qui
sélectionne, déplace au clavier, glisse à la souris et annule — mais
l'impression, le mode téléphone et la collaboration restent à écrire, en
s'appuyant sur le socle déjà présent dans `kernel/` (repris de
[Bento](https://github.com/nyblnet/bento)). Là où ce document parle au
futur, c'est du travail restant, et il le dit explicitement ; là où il
décrit `kernel/`, c'est du code qui existe déjà dans ce dépôt.*

L'idée centrale, inchangée depuis Bento : **un fichier HTML est à la fois
le document, la visionneuse, et l'éditeur.** Pas de serveur, pas
d'installation, pas d'appli compagnon — ouvrir le fichier dans un
navigateur donne l'expérience complète, et le fichier se réécrit
lui-même avec le contenu à jour.

## 1. Anatomie du fichier sur disque

```html
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Nom du planning — picasso</title>

  <!-- ═══ LE DOCUMENT ═══ (vide dans un shell neuf → ouvre un planning modèle) -->
  <script type="application/picasso+json" id="picasso-doc">
    {"format":"picasso/planning","title":"…","grid":{…},"activities":[…]}
  </script>

  <!-- ═══ LE RUNTIME ═══ visionneuse + éditeur, un seul bundle inliné -->
  <script type="module">/* JS minifié */</script>
  <style>/* CSS minifié */</style>
</head>
<body>
  <div id="app"></div>
</body>
</html>
```

Deux règles gardent le fichier valide, héritées telles quelles de Bento
(voir `kernel/src/save.ts`) :

1. **Le JSON du bloc document échappe chaque `<` en `\u003c`** — la chaîne
   `</script>` ne peut donc jamais y apparaître.
2. **Le code source du runtime ne contient jamais de fermeture de script
   littérale** — le seul endroit qui en a besoin la construit par
   concaténation de chaînes.

## 2. La boucle d'auto-sauvegarde

Déjà implémentée, app-agnostique, dans `kernel/src/save.ts` :

```
ouverture du fichier
  → capturePristine()   clone le document AVANT toute mutation du DOM
  → readEmbeddedDoc()   lit le texte du bloc #picasso-doc (ou un planning vide)
  → Store(parseDoc(json))
  → l'éditeur se monte, le DOM peut librement muter —
    le clone pristine garde les octets d'origine

sur sauvegarde (⌘S / bouton)
  → clone le pristine → remplace le contenu de #picasso-doc
    avec JSON.stringify(doc), "<" → "<"
  → File System Access API (Chromium) : réécrit le MÊME fichier sur place
  → sinon : télécharge une copie
```

Deux garde-fous encadrent l'écriture sur place (2026-12-01, repris de Bento) :
l'application attend l'écriture **sans geler l'édition**, et `markSaved(doc, sent)`
place le point « propre » sur l'état qui est *parti* — une modification faite
pendant l'écriture reste non enregistrée ; et le noyau compare l'empreinte du
fichier (`lastModified`, `size`) à celle qu'il a relevée après sa propre
dernière écriture, et **refuse d'écrire** si un autre programme l'a changé
(`FileChangedOnDiskError`). L'application demande alors : charger la version du
disque ou garder la sienne. Voir `docs/DECISIONS.md`, 2026-12-01.

Conséquences : la version du runtime est **épinglée dans chaque
document** — ouvrir un vieux fichier fait tourner son vieil éditeur. L'état
d'édition (sélection, zoom) ne fuit jamais dans le fichier ; seul le JSON
du modèle change entre deux sauvegardes.

## 3. Le modèle de document (brouillon)

Voir [format.md](format.md) pour le brouillon détaillé. Contrairement à
Bento (dont le modèle est un empilement de slides et d'éléments absolus en
pixels), le modèle de Picasso est fondamentalement une **grille horaire** :
un axe temps, un ou plusieurs axes secondaires (jours, équipes, lieux), et
des activités qui occupent un rectangle dans cette grille — position et
durée exprimées en unités de temps, pas en pixels absolus.

## 4. Organisation du runtime

```
boot.ts     — lecture du bloc document, validation, planning de secours
main.ts     — le shell : la barre, le mode édition, et l'ADAPTATEUR DOM du
              board (capture du pointeur, clone, contour, boucle de
              défilement, touches). Tout ce qui touche à un évènement.
save.ts     — façade app sur kernel/src/save.ts (réutilisé tel quel)
model.ts    — le modèle JSON `picasso/planning` — LE format
model/      — ses morceaux (types, mutations, validation), importés via model.ts
store.ts    — l'état de l'éditeur, un seul propriétaire (voir plus bas)
drag.ts     — la machine à états du geste, pure, et la vitesse du
              défilement automatique
cell.ts     — une cellule d'en-tête éditée en place : les règles d'une
              session de cellule (touches, choix, écriture), pures
keymap.ts   — les touches du Board, en une table : la règle de chaque touche
              (ce qu'elle demande à l'éditeur) ET les lignes de la feuille
              des raccourcis ; pure
commands.ts — la table des commandes du ruban, et l'arithmétique de ses
              groupes repliés ; pure
chrome/      — l'enveloppe de l'écran, rien du Board : la première rangée
              (bar.ts), le ruban (ruban.ts, un rendu de commands.ts), les
              dialogues, le panneau d'historique, les icônes (glyphs.ts, des
              données ; icons.ts les dessine)
steps.ts    — le nom d'une étape d'annulation, lu entre deux documents
gate.ts     — la question posée en entrant en Édition (jamais éditée ici, ou
              pas depuis 21 jours) : est-ce le même planning ou un nouveau,
              et ce que chaque réponse engage ; pure
new-planning.ts — ce que les deux portes demandent (« Nouveau picasso… »,
              « Éditer une copie… ») et ce que la réponse fabrique ; pure.
              Le flux, ses dialogues et le sélecteur de fichier sont
              chrome/new-planning.ts
model/seed.ts — toute la table de ce qui passe d'un planning au suivant :
              `newPlanningFrom`, `copyPlanningFrom`, `withoutCollab` ; pure
update.ts   — ce que « Mettre à jour » DÉCIDE : la version mise de côté, ce
              que le bouton dit, le nom de la copie de secours, où vont les
              « Nouveautés », et si ce build est trop vieux pour dessiner le
              planning qu'il vient d'ouvrir ; pure (chrome/update.ts fait le
              reste)
messages.ts — ce que l'app dit, si le message reste, et les pages ou les
              actions qu'il peut offrir ; about.ts — version, canal, licence,
              liens, langues
board/bloc-landing.ts — où tombe un bloc déposé ; board/markdown.ts — le
              sous-ensemble de markdown des Notes, en arbre de données
mode.ts     — en quel mode un document s'ouvre, et où ce choix est retenu
board/layout.ts   — la géométrie du Board, en données : partagée par
                    toutes les surfaces
board/header.ts   — la bande d'en-tête en lignes de cellules ; une cellule
                    qu'on peut éditer porte sa cible (`CellTarget`)
board/clock.ts    — `minutesOf` / `timeOf`, les deux seules conversions
                    entre "HH:MM" et les minutes
board/hit.ts      — la géométrie dans les deux sens : `boxRect` (une boîte
                    → un rectangle), `hitBoard` (un point → une colonne
                    et une heure) et `hitRect` (un rectangle → les
                    activités qu'il touche, pour le lasso)
board/landing.ts  — où une activité se pose : l'aimantation au pas du
                    planning et le bornage aux heures de la grille, pour
                    un bloc (`landGroup`), un bord (`landEdge`), un
                    intervalle (`landBetween`), le jour entier
                    (`landWholeDay`) et le retour sur une Track
                    (`landOnTrack`)
board/navigate.ts — marcher le board aux flèches
board/paint.ts    — le Board à l'écran (une surface parmi d'autres) ; il émet
                    des **lignes** (`--offset-rows`, `--height-rows`), jamais
                    de pixels ni de zoom : la feuille de style multiplie par
                    `--row-height`
board/units.ts    — la hauteur de ligne en `em` (le fichier) et en points
                    (l'interface)
zoom.ts           — le zoom du lecteur (20–300 %), un nombre au stockage
                    local, jamais dans le fichier
```

Ce que chacun des quatre modules possède, et ce qu'il ne possède pas :

- **`store.ts`** tient le document, le mode, la sélection et son curseur de
  colonne, la pile d'annulation, l'état « modifié » et **le geste en vol**.
  Le document est une *valeur* qu'il remplace par ce que rend une mutation
  pure du modèle ; il n'écrit jamais dedans. Une seule notification
  (`subscribe`), un repeint complet. Il est compilé sous le projet **sans
  DOM** : traduire un évènement en appel est le travail du shell, et c'est
  tout ce qui reste au shell.
- **`drag.ts`** est pur : une prise, un flot de points, et une description
  de ce qui arriverait si la main lâchait maintenant (`GesturePreview` : un
  décalage libre en pixels pour le clone, un rectangle en colonnes et
  minutes pour le contour, le posage aimanté). Il porte le seuil de 8 px
  entre un clic et un glisser, et la vitesse du défilement de bord — jamais
  la boucle, qui appartient à l'adaptateur.
- **`board/hit.ts`** écrit les directions **côte à côte**, parce que
  deux copies d'une géométrie qui doivent s'accorder ne restent pas
  accordées. `boxRect` répond en colonnes en travers et en pixels en
  hauteur ; `hitBoard` est interrogé en pixels et répond par une colonne ;
  `hitRect` lit un rectangle comme la liste des boîtes qu'il touche, contre
  le rectangle même de `boxRect` — le lasso et l'écran s'accordent par
  construction. Il n'**aimante pas** : voir [DECISIONS.md](DECISIONS.md)
  (2026-10-07). `boxRows` donne la même place verticale en lignes, pour le
  peintre : lignes × hauteur de ligne = pixels de `boxRect`, épinglé par un
  test (2026-10-30).
- **`board/landing.ts`** est l'unique endroit où une heure s'aimante et où
  les bords de la grille deviennent des murs — donc la seule arithmétique
  que le clavier et le pointeur partagent *entièrement*. `landGroup` pose un
  bloc d'un seul tenant (le bloc s'arrête dès qu'un membre touche un mur) et
  sert aussi à une activité seule ; `landEdge` fixe un bord et laisse l'autre
  à un pas près ; `landBetween` est l'intervalle d'une création ;
  `landWholeDay` et `landOnTrack` sont les deux sens de l'extension. Le
  pointeur arrondit et le clavier avance d'un pas, mais ni l'un ni l'autre
  ne borne : cela, ce sont ces fonctions.

Il n'y a **pas** de répertoire `editor/` : l'adaptateur du board tient dans
`main.ts`. En revanche `chrome/` existe, extrait par la tranche du ruban :
l'enveloppe de l'écran (la première rangée, le ruban, les dialogues, la zone
de messages, Général, Aide, le panneau d'historique) — des fichiers DOM, qui
ne savent rien du Board et que `tsconfig.json` exclut (un nouveau fichier de
`chrome/` doit y être ajouté).

Ce qui est partagé entre surfaces, c'est **la mise en page, pas le
rendu**. `layoutBoard(doc, viewOptions)` (`board/layout.ts`, sans DOM,
testé sous node) calcule toute la géométrie — colonnes, lignes de temps,
boîtes, couloirs de chevauchement, numéros, bandes — en **minutes et
indices de colonne**, jamais en pixels. Chaque surface la peint avec son
propre balisage et sa propre échelle : l'écran multiplie par des
pixels/minute (`board/paint.ts`), et le mode téléphone comme l'impression
— ni l'un ni l'autre écrits — multiplieront par la leur, le premier en
empilant les colonnes par jour, la seconde par une échelle en millimètres
découpée en pages. Mêmes nombres, trois multiplications.

Ce n'est **pas** un seul `render.ts` modèle→DOM, comme ce document le
promettait d'abord : l'éditeur veut des éléments qu'il peut saisir et
glisser, l'impression un document écrit dans une iframe avec des règles
`@page`, le téléphone une variante compressée — un DOM partagé forcerait
les deux derniers à défaire ce que le premier aurait figé. Le WYSIWYG
reste honnête parce que la géométrie, elle, n'existe qu'une fois.

## 5. Éditeur : le geste, écrit à la main

**Ni Moveable ni Selecto.** Ce document planifiait les deux bibliothèques,
reprises de `slides/src/editor/canvas.ts` (Bento), puis passait son texte à
décrire comment éteindre presque tout Moveable. Décision renversée le
2026-10-07, avec son raisonnement, dans [DECISIONS.md](DECISIONS.md) : les
colonnes d'un picasso sont **catégorielles** — on s'aimante à un Track, on
ne glisse pas entre deux — et un fichier qui promet d'être autonome ne
s'alourdit pas de deux dépendances pour un système de poignées qu'on
réécrit en dix lignes.

Ce qui est écrit à ce jour : **nommer** une activité (la fiche, plus bas), le
**menu contextuel** et le **presse-papiers** du document ; **déplacer** une activité ou un bloc, à la
souris et au clavier, dans le temps, d'une Track et d'un Jour à l'autre ; les
**copier** (Ctrl ou `C` tenu) ; **redimensionner** sur les bords haut et bas ;
**étendre** à tout le Jour et revenir ; **créer** (un glisser sur la grille
vide, ou `N`) ; **supprimer** ; et **sélectionner** à l'unité, en plage, au
Ctrl-clic et au lasso. Pas encore : la bibliothèque et les trois éditeurs
dédiés (Responsable, Catégorie, Team) — chacun est une tranche à lui, et ce
qui en est déjà tranché vit dans `.scratch/`.

### Le geste tel qu'il est construit

Trois pièces, et la coupure entre elles est ce qui rend le geste testable
sous node :

1. **`drag.ts`**, pur : `beginGesture(doc, layout, subject, metrics, at)`
   prend ce dont le geste parle — plusieurs activités pour un déplacement,
   une seule pour un bord, un emplacement de la grille pour une création,
   rien du tout pour un lasso —, puis chaque `gestureAt(…, at, mods)` rend
   le geste suivant et un `GesturePreview`. La cible vient de la **distance
   parcourue depuis la prise**, jamais de ce qui est sous le pointeur —
   c'est la seule lecture qui marche pour une activité commune, plus large
   qu'une colonne, et c'est ce qui permet de saisir une boîte où l'on veut.
   `gestureAt` est **idempotente** : le même point deux fois dit deux fois
   la même chose.
2. **`board/hit.ts` et `board/landing.ts`** : les métriques du board (ses
   origines de contenu, la largeur d'une colonne, les pixels par minute)
   sont lues **une fois** par geste et exprimées en coordonnées de contenu,
   `rect.left + scrollLeft`, pour qu'un board qui défile ne les invalide
   pas. Elles sont **mesurées sur le plateau rendu, dans les deux axes** : les
   vrais bords des colonnes (`columnEdges`, qui n'ont plus à être égaux) et
   l'échelle verticale (hauteur du corps ÷ minutes), jamais recalculées depuis
   le document et le zoom ; `columnPosition` et `edgeOf` convertissent entre un
   x et une position de colonne fractionnaire. La résolution (`landing.ts`)
   n'en dépend pas : elle parle en indices de colonne. `landGroup` borne un bloc d'activités (une seule, le plus souvent) aux heures
   de la grille et aux colonnes du board, d'un seul tenant ; le pas du
   planning, lui, est appliqué par l'appelant.
3. **L'adaptateur, dans `main.ts`** : capture du pointeur, clone flottant,
   contour en pointillés, boucle de défilement de bord, touches. Il ne
   décide rien — il traduit des évènements en appels et applique ce que le
   store lui décrit.

Les quatre contraintes qui ne se devinent pas :

- **Rien ne se repeint entre la prise et le lâcher.** L'élément glissé
  détient la capture du pointeur ; le remplacer tue le geste. L'aperçu est
  donc des `transform` et des styles appliqués au nœud vivant, et c'est le
  **store** qui l'impose : `pointerAt` ne prévient personne, et toute autre
  entrée est inerte tant qu'un geste est en vol.
- **L'aperçu est un clone libre plus un contour aimanté.** Le clone suit le
  pointeur sans aucune aimantation ; le contour montre le posage. Choisi à
  la main sur le prototype, contre la boîte aimantée.
- **Le défilement de bord renourrit le geste avec la position inchangée du
  pointeur.** La main ne bouge pas ; la grille bouge. Zone de 40 px,
  vitesse proportionnelle à la profondeur, plafonnée, les deux axes.
- **La destination d'un déplacement est la colonne où est le centre de la boîte
  saisie** (un bloc se vise par son sujet et garde sa forme), et le seuil de la
  bascule jour entier est en pixels : voir [DECISIONS.md](DECISIONS.md),
  2026-10-30. Le clone garde sa taille, le contour prend celle de la
  destination. Un glisser de colonne désactive le défilement vertical de bord.
- **Huit pixels CSS** séparent un clic d'un glisser. Absolus, jamais mis à
  l'échelle du zoom : c'est une propriété de la main, pas de la grille.

Sept `GestureKind` existent — `'move'`, `'resize-start'`, `'resize-end'`,
`'span'`, `'create'`, `'lasso'`, `'width'` — et **les sept sont honorés**. Chacun a son
sujet (`GestureSubject`, une union) et son aperçu (`GesturePreview`, une union
sur la même étiquette) :

| Sujet | Tient | L'aperçu montre | Le lâcher |
|---|---|---|---|
| `move` | un bloc d'activités (la saisie d'abord) | un clone libre par membre, un contour aimanté par atterrissage ; `copy` | déplace le bloc, ou crée les copies |
| `resize-start/end` | une activité | un contour aux heures du bord | `resizeActivity` |
| `span` (+ `side`) | une activité | un contour sur la colonne ou sur tout le Jour | bascule Track ↔ jour entier |
| `create` | rien (un emplacement pressé) | un contour de l'activité à naître | `addActivity`, nue et sélectionnée |
| `lasso` | rien | un rectangle, et ce qu'il prendrait | change la sélection, **aucune** annulation |
| `width` | rien (un bord mesuré : sa place, la largeur en pixels, les pixels d'un `ch`) | une ligne guide et la largeur à côté ; **rien ne se reflue** | `setTrackWidth` ou `setAxisWidth`, une annulation |

La table `ANSWERS` de `drag.ts` dit lesquels sont honorés, et c'est la même
table qui les implémente : un genre qu'elle ignorerait serait refusé à la
prise, jamais commencé à moitié. Toute interruption — Échap, `pointercancel`,
`lostpointercapture`, perte de focus — annule et ne valide jamais ; rien
n'avait été écrit.

**Le toucher, ou ce que l'adaptateur décide avant le geste.** Un toucher sur
une poignée commence un redimensionnement ou une extension ; sur le corps
d'une boîte, un déplacement du bloc où elle se trouve ; sur la grille vide,
une création ; avec Maj, **n'importe où**, un lasso. Un toucher n'engage rien
que la main n'ait confirmé : le basculement de Ctrl et le clic de plage de Maj
sont **tenus** (`Grab.deferred`) et faits au relâchement si la main n'a pas
franchi le seuil. Le modificateur de copie (Ctrl, ⌘ ou `C` tenu) est lu en
direct, et une dernière fois au lâcher.

**Ce qui n'a pas de couture de test** : tout ce que fait `main.ts` — la
capture, les clones et contours, le défilement, les rangs de la sélection
posés en direct pendant un lasso. L'arithmétique est entière dans des modules
purs ; l'adaptateur se vérifie dans un navigateur.

### La fiche, à côté du geste

Même coupure que le geste, pour la même raison : toutes les règles dans un
module pur, l'état dans le store, la traduction dans l'adaptateur.

1. **`editor.ts`**, pur, sans état à lui : `openSession(doc, activities)`
   prend les activités dont la fiche parle (une ou plusieurs) et rend une
   `EditorSession` — brouillon des quatre champs (nom, Responsable, Catégorie,
   Team), champ courant, ensemble des champs **touchés**, liste de
   propositions, ligne mise en évidence, drapeau de refus, et, pour les deux
   champs **liste** (Responsable, Team), les entrées choisies (`lists` : un id,
   ou le nom d'une entrée à fabriquer) et la ligne courante (`rows` ; la
   longueur de la liste est la ligne vide). `press(doc, session,
   key)` rend la session suivante et un résultat `stay` / `commit` / `cancel`.
   `key` est une **intention** (`text`, `move`, `complete`, `enter` avec son
   éventuel enchaînement, `escape`, `field`, `pick`, `focus`), jamais une
   touche physique (`remove` y a été ajouté : Suppr et la ✕ ; `move` parcourt
   les lignes d'une liste quand la liste de propositions est fermée, les
   propositions sinon ; `focus` et `remove` peuvent nommer une ligne). Un champ non touché n'écrit rien, quelles que soient les
   valeurs qu'il montre (« — » pour des valeurs différentes). La recherche
   (`suggestNames`, `suggestReferences` : insensible à la casse et aux accents ;
   préfixe de `prefix`/`abbrev`, préfixe d'un mot, acronyme, sous-chaîne) y vit
   aussi, avec `newResponsible` (trois lettres ou moins : initiales ; plus :
   nom).
2. **`store.ts`**, un seul point d'entrée par intention : `openEditor(ids)`,
   `editorPress(key)`, `commitEditor()` (la ✕ et le clic dehors),
   `cancelEditor()`. Tant qu'une session est ouverte, toute autre entrée du
   store est inerte, comme pendant un geste. À la validation, le store écrit
   **une seule entrée d'annulation** — rien du tout si rien n'a été touché —,
   et sur une fiche ouverte par une création la création y est repliée, de
   sorte qu'Échap la défait avec le reste. `chainFrom` (Ctrl/Maj+Entrée)
   valide, puis sélectionne et ouvre la fiche de l'activité suivante ou
   précédente dans l'**ordre de lecture du board entier** (Jour, Track,
   heure).
3. **L'adaptateur, dans `main.ts`** : il peint la fiche à partir de
   l'`EditorSession` que le store décrit (en-tête à la couleur de la
   Catégorie, une ligne de Catégorie et une colonne de lignes pour chaque
   liste, la fiche replacée quand sa hauteur change, liste flottante ouverte
   au-dessus s'il manque de la place dessous, anneau et secousse d'un refus), garde en vie une fiche qui se
   ferme le temps de son animation (le « fantôme »), et ne fait que traduire
   `event.key` en intentions. Il suspend le clavier du board en bloc tant
   qu'une fiche est ouverte. L'écouteur de clic extérieur tourne en
   **capture** et ignore le bouton droit — sans quoi un clic sur une
   proposition (que l'acceptation retire du DOM) passe pour un clic dehors, et
   un clic droit dans une sélection multiple la défait avant `contextmenu`.

Comme pour le geste, ce que fait `main.ts` n'a pas de couture de test ; les
règles, elles, le sont (`card*.test.ts`, `chain.test.ts`).

### Le menu, comme la légende

`menu.ts` projette le document en **éléments de menu** — des données, pas du
balisage —, comme `board/blocks.ts` le projette en légende : selon la
sélection et le point cliqué, `Éditer…`, les trois sous-menus (Catégorie,
Responsable, Team, seule la première avec des pastilles de couleur ; les deux
autres **basculent** : une marque à trois états par entrée, `keepOpen` posé par
les données, et une action `toggle` dont `on` est déjà décidé), le
presse-papiers, l'extension au jour entier dans les deux sens (une seule
activité), `Supprimer`, `Nouvelle activité ici` et une `Aide` inerte.
`menu-ui.ts` est le composant, qui ne sait rien de la grille : positionnement
contre les bords, sous-menus (délai à l'entrée, aucun à la sortie), navigation
au clavier, fermeture au défilement ou à la perte de focus, et `update(items)`
qui rend un menu ouvert recalculé en gardant le sous-menu ouvert et la ligne
active. Le store tient une **session de menu** (`beginMenu` / `endMenu`) : une
série de coches est une seule entrée d'annulation. `main.ts` ne fait
que l'écouteur `contextmenu` : il n'agit qu'en mode édition et sur la grille
(sinon le menu du navigateur reste), garde la sélection si le clic tombe dedans
et la remplace sinon, et lit le **point cliqué** pour `Nouvelle activité ici`
et `Coller` (`pasteAt`) — alors que `N` et Ctrl+V gardent la règle du clavier,
après la sélection. Le presse-papiers est celui du document (`copySelection`,
`cutSelection`, `pasteClipboard` du store) : aucune donnée hors du planning.

### La table des commandes, comme le menu et la légende

`commands.ts` généralise le geste de `menu.ts` : le ruban **lit** une table de
commandes (des données : groupes, boutons, icône, activé ou non et pourquoi,
touche), il ne les écrit pas. La même table nourrit la feuille des raccourcis
(`shortcutSheet`, plus les touches sans bouton qui viennent de `keymap.ts`) ;
`ruban.ts` n'est qu'un rendu, qui replie ses groupes par arithmétique pure
(`foldRow`, sur des largeurs mesurées). Une commande non construite est là,
désactivée, avec sa raison.

### La zone de messages

`chrome/messages.ts` est l'unique endroit où l'app parle : en haut à droite,
hors du Board, jamais dans une rangée de la page. Un message est **persistant**
(`role="alert"`, une ✕) ou **transitoire** (`role="status"`, il s'efface en 5 s) ;
`messages.ts` (pur) décide lequel. Les avis du Board (une activité hors des
heures) et ceux de l'historique y passent aussi.

### La couture de la tranche des éditeurs : ce qu'un dépôt ferait

Une seule couture pure nouvelle : `board/list-drop.ts`, `dropOnRow`. La ligne
saisie, la hauteur du pointeur, les rectangles mesurés des lignes (chacune dans
sa liste) et le temps que le pointeur a passé immobile y entrent ; en sortent
*réordonner avant n*, *fusionner dans r*, *ajouter comme membre de r*, *refusé*
ou *rien* — trois gestes de sens dans une seule fonction, comme
`board/landing.ts` pour le plateau et `bloc-landing.ts` pour les blocs.

Le délai (`MERGE_DWELL_MS`, 0,5 s) et la règle « un glisser rapide réordonne »
**vivent dans la fonction**, non dans une minuterie du DOM : le DOM mesure et dit
depuis combien de temps le pointeur repose sur une ligne qui *serait* une
fusion (la fonction, appelée avec un délai infini, dit si la position seule le
permet), puis la rappelle avec le vrai délai. Ce qu'un geste veut dire par sa
position et sa durée est précisément ce qu'une lecture ne peut pas vérifier : il
fallait un test. Le dialogue de liste (`chrome/list-dialog.ts`) n'en est que le
peintre : anneau de sélection pour une fusion ou un ajout, anneau d'alarme et
secousse pour un refus, ligne d'intervalle pour un réordonnancement.

### Les quatre coutures pures de la tranche du ruban

- `keymap.ts` — une touche et les lettres tenues entrent, des intentions
  sortent ; la feuille en est une projection.
- `commands.ts` — `commandGroups`, `foldRow`, `recordUse`, `shortcutSheet`.
- `board/bloc-landing.ts` — `landBloc` : un point et les rectangles mesurés des
  panneaux entrent, un panneau et un rang (ou « plein », ou rien) sortent ; le
  déplacement qui s'ensuit est `placeBloc` (`model/view.ts`), une seule entrée
  d'annulation.
- `board/markdown.ts` — du texte entre, un **arbre de données** sort (jamais de
  nœuds DOM) ; `paint.ts` le peint par `createElement` et `textContent`, de sorte
  qu'une note ne peut pas exécuter de script.

### L'en-tête, comme les autres surfaces

La bande d'en-tête est une **grille qui possède ses lignes** : le coin (les noms
de lignes, collé à gauche) et les cellules en sont deux sous-grilles de lignes,
chacune gardant ses colonnes (le coin couvre toutes les colonnes de la bande,
large comme l'axe, car un élément collant est confiné à sa zone de grille). Les
valeurs restent `nowrap`. Elle a maintenant des événements, tous lus dans
`main.ts` sur des attributs posés par le painter **en mode édition seulement** :

- **Une cellule se tape en place** (`data-cell` → `store.openCell`, règles dans
  `cell.ts`). Le store tient la session de cellule comme celle de la fiche — une
  valeur remplacée, rien d'écrit avant la fermeture, une entrée d'annulation —,
  `Tab` ouvre la cellule voisine de la même ligne (`neighbourCell`, lu dans les
  `headerRows` de la mise en page). Pour un Responsable ou une Team la liste est
  celle de la fiche (`suggestReferences`), posée sur la **page** : la bande est
  collante et rognerait.
- **Deux menus d'un même composant** (`menu.ts` / `menu-ui.ts`) : le coin pour les
  champs (ajouter une ligne de Jour ou de Track, puis renommer, restreindre les
  valeurs, déplacer, retirer sur un nom de ligne), la bande pour la structure
  (largeur de colonne, Tracks du Jour, ajouter/supprimer un Jour aux extrémités,
  format de date, « Modifier les pistes »). Au-dessus d'un fantôme : le menu du
  camp.
- **La boîte des Tracks** est modale ; ses changements s'écrivent tout de suite
  dans le store mais `render` est retenu (`tracksOpen`) jusqu'à la fermeture ;
  OK garde la visite en **une** entrée (`beginMenu` / `endMenu`), Annuler la
  défait (`cancelMenu`). Pendant la session, annuler/refaire sont inertes.
- **Le marqueur de Track masquée** (`hiddenMarkers`) et **les Jours fantômes**
  (`phantomDays`) sont des champs de la mise en page **à eux**, présents en mode
  édition seulement. Les fantômes ne sont jamais des colonnes : dans le corps ils
  sont des frères de `.board-cols`, dans la bande ils ont deux colonnes du gabarit
  de la bande, et `measure` ne lit que les `.board-col` — c'est ce qui garde les
  arêtes des métriques justes (voir DECISIONS.md, 2026-11-04).

### Ce qui reste à écrire, et ce qui en est déjà tranché

Ces points **ne sont pas câblés** :

- **Les indices de dépôt** (« affordances du mode édition ») : le Jour fantôme
  et le marqueur de Track masquée existent, mais le fantôme n'est pas une cible
  de dépôt.
- **Le ruban**, les **champs du planning**, la **feuille des
  raccourcis** (l'entrée « Aide » du menu est inerte), le **collage entre
  documents**, les **trois éditeurs dédiés** et la **bibliothèque**.
- **L'aperçu ne montre pas la demi-largeur des couloirs** quand un dépôt
  tombe dans un intervalle occupé (lacune assumée, voir
  [DECISIONS.md](DECISIONS.md), 2026-10-18).
- **La bibliothèque de modèles d'activités** (glisser une activité type d'un
  panneau vers la grille) reste à trancher à l'implémentation : un
  glisser-déposer HTML5 classique, ou un second geste de `drag.ts` dont la
  prise n'est pas une boîte du board.

## 6. Impression et PDF : l'aperçu *est* la surface d'impression

*Réécrit à la tranche impression (2026-11-20, décision 352). Cette section a
décrit pendant tout le début du projet le dessin d'impression de Bento — une
iframe cachée de même origine et un `buildPrintDocument(doc)` séparé. **Rien de
cela n'a été construit**, et c'est volontaire : voir plus bas pourquoi, et ce qu'il
reste de ce dessin comme plan de réserve.*

**Ce qui est construit.** Le bouton « Aperçu et impression… » remplace le Board et
ses panneaux par des **feuilles**, rangées dans la grille qu'elles forment et
réduites à la hauteur de la vue (le zoom d'écran du pied de page décide du reste) ;
le ruban et la première rangée restent, de sorte que « non enregistré » ne cesse pas
d'être vrai. **Imprimer imprime ces mêmes nœuds** : `@media print` cache le chrome
(`style.css`, fin du fichier) et fait de chaque feuille une page. Il n'y a donc ni
second document, ni iframe, ni second peintre.

- **Un seul peintre**, `board/paint-sheets.ts`, alimenté par les données de
  `layoutBoard` (le même appel que pour l'écran, avec `surface: 'paper'` : les blocs
  de papier et jamais les ajouts de l'Édition, de sorte que `show ≡ print` reste
  strict) et par la géométrie d'impression.
- **Un seul module pur**, `board/print.ts` : *quelle échelle* (les quatre états des
  deux icônes d'ajustement, le plancher de lisibilité), *quelles feuilles*
  (`planSheets` : plages de colonnes et de minutes, répétitions, panneaux gardés,
  l'annexe) et `sliceLayout`, qui découpe un `BoardLayout` pour une feuille. Il
  répond en **colonnes, minutes et millimètres, jamais en pixels**, pour la raison
  qui vaut pour `layoutBoard` : le DOM des feuilles multiplie par un seul
  multiplicateur de taille de police, celui du Board (`--u`). La seule mesure qui
  lui manque — la largeur d'un `ch` dans la police du navigateur — lui est donnée
  par l'adaptateur (`chInU`), jamais devinée.
- **Le papier voyage dans le fichier** (`view.paper`, `view.print`, voir
  [format.md](format.md)) : un co-chef imprime le picasso tel qu'il a été conçu, et
  un PDF ne dépend pas de qui l'a exporté. Les marges sont le remplissage de la
  feuille et `@page` n'en a aucune, de sorte que l'aperçu et le papier s'accordent au
  millimètre. **A1 et A2 ne sont pas des mots-clés CSS** (Paged Media ne leur donne
  pas de nom) : ils sortent en dimensions explicites, et si l'imprimante n'a pas ce
  papier le navigateur met la feuille à l'échelle sans le dire — l'aperçu le dit.
- **Le papier est toujours clair**, quel que soit le thème du lecteur
  (`print-color-adjust: exact`, une bordure d'1 px sur chaque boîte pour qu'une
  impression sans couleur reste lisible — *provisoire*, de l'aveu de Julien).
- **La pagination est calculée** : une coupure entre les Jours seulement (un Jour est
  toujours une colonne), au bord d'une ligne vers le bas autant que la hauteur
  l'exige ; une activité à cheval sur une coupure est dessinée sur les deux feuilles,
  son libellé répété ; la bande d'en-tête se répète vers le bas, l'axe des heures
  vers la droite, chacun au choix. Les feuilles sortent *vers le bas puis vers la
  droite* : la pile arrive en groupes d'assemblage, et c'est ce que « feuille 2/8 »
  veut dire. Une feuille se remplit d'autant de Jours que la largeur en prend — les
  Jours n'ont pas la même largeur, et un bloc répété mange de la place —, donc
  « N jours par page » n'est jamais un réglage.
- **Le PDF s'obtient via la boîte de dialogue d'impression du navigateur**
  (« Enregistrer en PDF »), sans bibliothèque ni second bouton.

**Pourquoi ni le DOM vivant ni l'iframe.** Imprimer le Board vivant ne marche pas :
son corps défile, son axe et sa bande sont `position: sticky`, et il ne sait pas
montrer des feuilles. L'iframe de Bento aurait été un second peintre — avec l'aperçu
un troisième — et un aperçu qui n'est pas octet pour octet l'impression est le mode
de défaillance de toutes les boîtes d'impression. Ici l'aperçu *est* le papier.

**Le plan de réserve.** Si un moteur de rendu traite mal l'impression des feuilles
dans la page, l'iframe cachée de même origine reste la solution — la même
`paintSheets`, dans un document propre — mais **elle n'est pas construite** et ne doit
l'être qu'à ce moment-là. Le premier lecteur qui trouverait ici l'ancien texte aurait
construit l'iframe d'emblée ; c'est pourquoi il est réécrit, non annoté.

## 7. Collaboration en direct

Déjà implémentée, app-agnostique, dans `kernel/src/sync/`. Voir
[collab-design.md](collab-design.md) pour le design complet. Ce que
`picasso/` devra fournir pour l'activer :

- Sa propre liaison `DocShape` (quelle clé du document porte les
  activités, quelle propriété mérite une fusion caractère-par-caractère —
  probablement aucune pour un planning, tout est LWW par propriété).
- Un petit `SyncHost` : ce qu'est un document vide, comment réparer une vue
  qui pointait sur une activité supprimée par un autre appareil, où placer
  la présence d'un collaborateur sur la grille.

## 8. Mise à jour signée, et le canal

**Construit, et publié** depuis `0.10.0` (2026-12-13). La moitié dangereuse est
app-agnostique dans `kernel/src/update.ts` — vérifier la signature ECDSA
P-384 / SHA-384 contre la clé que la coquille porte, refuser tout ce qui n'est
pas strictement plus récent, épingler le `sha256` du nouveau shell, y recoller
ce document, écrire le fichier avec une copie de secours à côté. Les
invariants qu'un fichier déjà distribué tient pour acquis sont dans
[PLATFORM.md](PLATFORM.md) §6 ; la manœuvre est dans
[RELEASING.md](RELEASING.md).

Ce que l'app ajoute est `picasso/src/update.ts` — pur, et testé, parce que
chacune de ses réponses peut être fausse d'une façon que relire la page ne
rattrape pas : quelle version « Plus tard » fait taire (une seule clé,
`picasso-update-later` : « pas celle-ci »), laquelle des deux choses le bouton
s'apprête à faire, comment s'appellera la copie de secours (composée comme le
noyau la compose, avec un test qui lit la ligne du noyau et échoue si elle
bouge), où vont les « Nouveautés », et si le fichier qu'on vient d'ouvrir a été
écrit par un Picasso plus récent que celui-ci.

### La fabrique

```
scripts/keygen.mjs   la paire de clés, une fois, par le mainteneur. Refuse
                     d'écrire dans le dépôt, refuse d'écraser une clé
                     existante (ce serait orpheliner tous les fichiers déjà
                     distribués), n'imprime jamais la moitié privée
scripts/release.mjs  construit, hache, signe, assemble l'arbre de publication
                     dans une copie de travail de la branche orpheline
                     gh-pages — et S'ARRÊTE. Le mainteneur lit le `git diff`
                     et pousse. Tourne sous tsx, parce que la table des
                     raccourcis du site est GÉNÉRÉE depuis commands.ts
scripts/pages.ts     la moitié pure de la précédente : le changelog en page,
                     la table des raccourcis, les gabarits remplis ; testée
site/                les pages écrites à la main (accueil, aide, navigateurs,
                     changelog, une feuille de style) — aucun script, aucune
                     image
```

Le canal est **GitHub Pages** et ne peut pas être GitHub Releases : un asset de
release redirige vers un hôte dont la réponse ne porte aucun
`Access-Control-Allow-Origin`, et un picasso ouvert en `file://` a une origine
opaque, donc le `fetch` meurt en CORS. Et l'adresse du manifeste est
**permanente** : un fichier ne peut être mis à jour qu'en atteignant celle avec
laquelle il est né.
