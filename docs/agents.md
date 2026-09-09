# `picasso/planning` — pour les agents IA

*Ce guide n'est pas encore utilisable : le format `picasso/planning` est
un brouillon ([format.md](format.md)), et aucun runtime ne l'implémente.
Cette page tient la place de ce que deviendra le guide d'édition assistée
par IA une fois le format stabilisé — sur le modèle de
`agents.md` de Bento, qui explique à un agent comment éditer un `.bento.html`
directement dans son bloc JSON.*

## Ce que ça sera

Un fichier `.picasso.html` est un fichier HTML auto-porteur. Le planning
vit dans UN bloc en clair :

```html
<script type="application/picasso+json" id="picasso-doc">
{ "format": "picasso/planning", ... }
</script>
```

Deux façons de travailler avec, une fois le format écrit :

1. **Agent avec accès au système de fichiers** (Claude Code, etc.) : éditer
   le JSON dans le bloc `#picasso-doc` directement, en échappant chaque
   `<` en `<`.
2. **Aller-retour par le chat** : copier le JSON du document, le faire
   modifier par un modèle, le recoller.

## À faire quand le format existera

- Documenter chaque type de champ (grille, activité, bibliothèque) avec
  des exemples JSON copiables, sur le modèle des « recettes » de Bento.
- Fournir une fonction de validation (`window.picasso.validate()`, sur le
  modèle de `window.bento.validate()`) pour qu'un agent puisse vérifier
  son travail sans dépendre d'un humain qui regarde l'écran.
- Écrire une checklist d'auto-vérification avant de considérer un
  planning terminé (chevauchements d'activités, activités hors grille,
  références à une catégorie de bibliothèque inexistante, etc.).

D'ici là, voir [format.md](format.md) pour la forme actuelle du brouillon.
