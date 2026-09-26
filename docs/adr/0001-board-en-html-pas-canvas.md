# Le Board est rendu en HTML, pas en canvas

Une grille horaire dense — douze jours côte à côte, ~30 colonnes, des
centaines de rectangles — est le genre de vue qu'on dessinerait
spontanément sur un `<canvas>`. Picasso la rend en **HTML** : des boîtes en
position absolue dans une charpente CSS grid, une seule multiplication des
minutes vers les pixels.

La raison décisive est l'export PDF. Il passe par la boîte de dialogue
d'impression du navigateur (« Enregistrer en PDF », voir
[architecture.md](../architecture.md) §6) : un canvas s'y imprime en
**bitmap** — texte non sélectionnable, non vectoriel, flou à 300 dpi, et
aucune maîtrise des sauts de page. Un picasso imprimé est un livrable du
produit, pas un accessoire.

S'ajoutent, dans l'ordre d'importance : le **retour à la ligne** des
libellés (« AC 7.A Concoure de Sculpture » — les fichiers Excel le
simulent avec une ligne supplémentaire), que canvas n'offre pas et qu'il
faudrait réimplémenter ; le **glisser-déposer** de l'éditeur, plus simple
sur de vrais éléments (événements de pointeur sur l'élément saisi, aucun
test de collision à écrire) ; le **mode téléphone** comme variante CSS
plutôt que seconde routine de dessin ; et Ctrl+F, le copier-coller, les
lecteurs d'écran.

Canvas ne l'emporterait qu'au-delà de quelques milliers d'éléments
simultanés. Un camp de douze jours en compte quelques centaines.

**Conséquence à connaître :** la géométrie n'appartient pas pour autant au
DOM. `layoutBoard` la calcule en **minutes et en indices de colonne**, sans
DOM, et chaque surface (éditeur, téléphone, impression) applique son propre
facteur d'échelle. C'est cette séparation, et non le choix HTML, qui permet
de tester la partie difficile du rendu sans navigateur — et elle corrige au
passage la promesse d'un `render.ts` unique faite par
[architecture.md](../architecture.md) §4 : c'est la *mise en page* qui est
partagée, pas le rendu.
