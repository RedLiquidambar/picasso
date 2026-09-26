# Architecture — comment un fichier `.picasso.html` sera construit

*Document d'architecture cible : décrit ce qui sera vrai une fois
`picasso/` écrit, en s'appuyant sur le socle déjà présent dans `kernel/`
(repris de [Bento](https://github.com/nyblnet/bento)). Là où ce document
parle au futur, c'est du travail restant ; là où il décrit `kernel/`, c'est
du code qui existe déjà dans ce dépôt.*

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

## 4. Organisation du runtime (cible)

```
main.ts     — démarrage : capturePristine → parse doc → Store → Editor
save.ts     — façade app sur kernel/src/save.ts (réutilisé tel quel)
model.ts    — le modèle JSON `picasso/planning` — LE format
model/      — ses morceaux (types, mutations, validation), importés via model.ts
store.ts    — doc + sélection + undo/redo
board/layout.ts — la géométrie du Board, en données : partagée par toutes les surfaces
board/paint.ts  — le Board à l'écran (une surface parmi d'autres)
editor/     — grille, glisser-déposer, redimensionnement, bibliothèque
```

Ce qui est partagé entre surfaces, c'est **la mise en page, pas le
rendu**. `layoutBoard(doc, viewOptions)` (`board/layout.ts`, sans DOM,
testé sous node) calcule toute la géométrie — colonnes, lignes de temps,
et plus tard boîtes, couloirs de chevauchement, numéros — en **minutes et
indices de colonne**, jamais en pixels. Chaque surface la peint avec son
propre balisage et sa propre échelle : l'écran multiplie par des
pixels/minute (`board/paint.ts`), le mode téléphone par un facteur plus
petit en empilant les colonnes par jour, l'impression par une échelle en
millimètres découpée en pages. Mêmes nombres, trois multiplications.

Ce n'est **pas** un seul `render.ts` modèle→DOM, comme ce document le
promettait d'abord : l'éditeur veut des éléments qu'il peut saisir et
glisser, l'impression un document écrit dans une iframe avec des règles
`@page`, le téléphone une variante compressée — un DOM partagé forcerait
les deux derniers à défaire ce que le premier aurait figé. Le WYSIWYG
reste honnête parce que la géométrie, elle, n'existe qu'une fois.

## 5. Éditeur : glisser-déposer et redimensionnement par les bords

Technique reprise de `slides/src/editor/canvas.ts` (Bento, supprimé de ce
dépôt mais documentée ici) : la manipulation directe sur une surface
d'édition s'appuie sur deux petites bibliothèques MIT sans dépendances
lourdes,
[Moveable](https://github.com/daybrush/moveable) (déplacer/redimensionner/
faire pivoter par poignées) et [Selecto](https://github.com/daybrush/selecto)
(sélection au lasso). Bento les configure ainsi (`renderDirections` = les
huit poignées d'un rectangle libre, `snappable: true` avec un seuil
d'aimantation en pixels contre les bords/centres des autres éléments).

**Pour une grille horaire, la même bibliothèque se configure beaucoup plus
strictement** :

- `renderDirections: ['n', 's']` seulement — une activité se redimensionne
  en tirant sur son bord haut ou bas (change son heure de début ou de
  fin), jamais sa largeur (qui est fixée par sa colonne : jour, équipe…).
- Le glisser-déposer déplace une activité entre colonnes et/ou change son
  horaire, mais ne change pas sa durée.
- **L'aimantation ne doit pas être au pixel mais au pas de la grille**
  (ex. 15 minutes) : au lieu du `snapDirections` de Moveable (bords/centres
  d'autres éléments), calculer la position/temps la plus proche sur la
  grille horaire et la renvoyer à Moveable via `onResize`/`onDrag`
  (`target.style` fixé à la valeur aimantée plutôt qu'à la valeur brute du
  pointeur).
- La bibliothèque de modèles d'activités (glisser une activité type depuis
  un panneau vers la grille) est un glisser-déposer classique HTML5 ou une
  seconde instance de Moveable en mode « ghost » — à trancher à
  l'implémentation.

Rien de tout ça n'est câblé dans ce dépôt : c'est le plan à suivre en
écrivant `picasso/src/editor/`.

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
