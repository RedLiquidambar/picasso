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
mode.ts     — en quel mode un document s'ouvre, et où ce choix est retenu
board/layout.ts   — la géométrie du Board, en données : partagée par
                    toutes les surfaces
board/clock.ts    — `minutesOf` / `timeOf`, les deux seules conversions
                    entre "HH:MM" et les minutes
board/hit.ts      — la géométrie dans les deux sens : `boxRect` (une boîte
                    → un rectangle) et `hitBoard` (un point → une colonne
                    et une heure)
board/landing.ts  — où une activité se pose : l'aimantation au pas du
                    planning et le bornage aux heures de la grille
board/navigate.ts — marcher le board aux flèches
board/paint.ts    — le Board à l'écran (une surface parmi d'autres)
```

Ce que chacun des quatre nouveaux possède, et ce qu'il ne possède pas :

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
- **`board/hit.ts`** écrit les deux directions **côte à côte**, parce que
  deux copies d'une géométrie qui doivent s'accorder ne restent pas
  accordées. `boxRect` répond en colonnes en travers et en pixels en
  hauteur ; `hitBoard` est interrogé en pixels et répond par une colonne.
  Il n'**aimante pas** : voir [DECISIONS.md](DECISIONS.md) (2026-10-07).
- **`board/landing.ts`** est l'unique endroit où une heure s'aimante et où
  les bords de la grille deviennent des murs — donc la seule arithmétique
  que le clavier et le pointeur partagent *entièrement*.

Il n'y a **pas** de répertoire `editor/` : l'adaptateur du board tient dans
`main.ts`, et il n'y a encore qu'un contrôle de chrome (la bascule de mode).
Un module `chrome/` s'extraira quand le panneau de bibliothèque arrivera —
un seul bouton ne justifie pas de devenir ce qu'il sera.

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

Ce qui est écrit à ce jour : **déplacer une activité** à la souris et au
clavier, dans le temps, d'un Track à l'autre et d'un Jour à l'autre. Pas le
redimensionnement, pas la création, pas la copie, pas la multi-sélection,
pas les menus contextuels — chacun est une tranche à lui, et ce qui en est
déjà tranché vit dans `.scratch/picasso-editing-foundation/`.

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
   pas. `landGroup` borne un bloc d'activités (une seule, le plus souvent) aux heures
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
- **Huit pixels CSS** séparent un clic d'un glisser. Absolus, jamais mis à
  l'échelle du zoom : c'est une propriété de la main, pas de la grille.

Six `GestureKind` existent — `'move'`, `'resize-start'`, `'resize-end'`,
`'span'`, `'create'`, `'lasso'` — et un seul est honoré, `'move'` : les
quatre autres gestes sont chacun leur propre tranche
(`.scratch/picasso-create-resize-select/`). La table `ANSWERS` de `drag.ts`
dit lesquels le sont, et c'est la même table qui les implémente : un genre
qu'elle ignore est refusé à la prise, jamais commencé à moitié. Toute
interruption — Échap, `pointercancel`, `lostpointercapture`, perte de
focus — annule et ne valide jamais ; rien n'avait été écrit.

### Ce qui reste à écrire, et ce qui en est déjà tranché

Ces points **ne sont pas câblés**. Ils restent le plan à suivre, et ce qui
en est vrai l'est resté à travers le renversement ci-dessus :

- **Le redimensionnement se fait sur les bords HAUT et BAS seulement.** Une
  activité change son heure de début ou de fin, jamais sa largeur : celle-ci
  est fixée par sa colonne. Le glisser de déplacement, lui, ne change jamais
  la durée — ce qui est déjà le cas.
- **L'aimantation est au pas de la grille, pas au pixel et pas aux bords des
  autres activités.** C'est déjà vrai du déplacement (`snapToStep` sur
  `grid.slotMinutes`) et ce sera la même fonction pour le redimensionnement.
  Le pas d'aimantation est celui du planning ; la densité des lignes
  dessinées sera un réglage d'affichage séparé, local au lecteur.
- **Les poignées de bord doivent être plus grandes qu'elles n'en ont l'air
  et dépasser du rectangle.** Seul échec franc du prototype : viser le bord
  visible d'une boîte le manque d'un pixel ou deux *vers l'extérieur*, et le
  geste devient « clic sur grille vide », c'est-à-dire une désélection. Des
  éléments de poignée réels débordant de 3 px, d'épaisseur
  `3px + min(12px, 30%)` verticalement, et des curseurs `ns-resize` pour que
  le geste s'annonce au survol. Conséquence pour le peintre : une boîte
  d'activité ne pourra pas utiliser `overflow: hidden` — le texte sera rogné
  par un élément intérieur.
- **L'extension au jour entier est un glisser sur le bord gauche ou droit**,
  avec un basculement binaire à 0,3 de colonne (confirmé à la main). Il n'y
  a pas de « couvre 2 Tracks sur 3 » : une Activité a un `trackId` ou n'en a
  pas. Tirer le bord d'une bande vers l'intérieur la rétrograde sur le Track
  **sous le pointeur** — le seul endroit du geste où la position absolue est
  la bonne question. Livré avec le redimensionnement, dont il partage la
  logique de poignées.
- **La bibliothèque de modèles d'activités** (glisser une activité type d'un
  panneau vers la grille) reste à trancher à l'implémentation : un
  glisser-déposer HTML5 classique, ou un second geste de `drag.ts` dont la
  prise n'est pas une boîte du board.

## 6. Export impression / PDF

Technique reprise de `type/src/paginate.ts` et `type/src/print.ts` (Bento,
l'app traitement de texte — supprimée de ce dépôt, documentée ici). C'est
un bien meilleur point de départ que le mode présentation de `slides/`
(basé sur Reveal.js, pas pertinent pour une grille) :

- **Une iframe cachée, même origine**, plutôt qu'une popup (bloquée sans
  geste utilisateur) ou l'impression du DOM courant (qui porte l'UI de
  l'éditeur, pas le document propre) :

  ```ts
  const frame = document.createElement('iframe')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;opacity:0;border:0'
  document.body.appendChild(frame)
  frame.contentWindow!.document.write(buildPrintDocument(doc))
  // puis, une fois chargé : frame.contentWindow!.print()
  ```

- **`@page` dimensionné depuis les données du document**, pas depuis une
  question posée à l'impression : si le planning déclare son format papier
  (A4 paysage, par exemple — une grille horaire est souvent plus large que
  haute), l'impression le respecte sans redemander.
- **La pagination est calculée, pas laissée au navigateur** : pour un
  planning qui dépasse une page (plusieurs jours, plage horaire large), il
  faut décider *où* couper — probablement par journée plutôt qu'au milieu
  d'une grille, ce qui est plus simple que la pagination au pixel près de
  `type/src/paginate.ts` (pas de texte qui coule, pas de notes de bas de
  page à recaser). Un découpage par journée/section logique suffira
  probablement, sans reprendre l'algorithme de point fixe de Bento.
- **Le PDF s'obtient via la boîte de dialogue d'impression du navigateur**
  (« Enregistrer en PDF ») — pas de bibliothèque de génération PDF côté
  client à ajouter.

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

## 8. Mise à jour signée

Déjà implémentée, app-agnostique, dans `kernel/src/update.ts`. Un fichier
distribué vérifie une signature ECDSA P-256 contre une clé publique
embarquée, exige une version strictement croissante, et télécharge la
nouvelle version en gardant l'originale comme filet de secours. Voir
[RELEASING.md](RELEASING.md) pour ce qu'il reste à reconstruire côté
outillage (génération de clé, signature du manifeste — le pipeline
`scripts/` de Bento a été retiré car trop spécifique à sa structure
multi-apps).
