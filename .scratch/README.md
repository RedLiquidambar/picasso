# `.scratch/` — comment chaque tranche a été décidée

Ce dossier n'est pas de la documentation. C'est le **brouillon de travail** de
chaque tranche de développement, gardé exprès et publié tel quel : la spec telle
qu'elle a été écrite avant de coder, le journal des décisions prises pendant la
conception, les tickets avec ce que leur auteur a trouvé en les faisant, et
parfois un prototype jetable.

On le garde parce que **la raison d'un choix coûte plus cher à reconstituer que
le choix lui-même**. Quand une tranche rouvre une question qu'une autre a déjà
tranchée, c'est ici qu'elle trouve pourquoi — et, souvent, ce qui avait déjà été
essayé et abandonné.

## Ce que ce dossier N'EST PAS

- **Pas l'état du projet.** C'est [CLAUDE.md](../CLAUDE.md).
- **Pas la référence des décisions.** C'est
  [docs/DECISIONS.md](../docs/DECISIONS.md), et c'est lui qui fait foi : une
  décision d'un `notes.md` a pu être **renversée** par une tranche ultérieure.
  Les entrées de `DECISIONS.md` portent pour cela une section « Écarts ».
- **Pas une promesse.** Un `spec.md` décrit ce qu'on comptait faire ; les
  `## Comments` des tickets disent ce qui a réellement été fait, et en quoi
  ça diffère.

## La forme d'une tranche

```
spec.md     ce qu'on va construire, en histoires d'utilisation
notes.md    le journal numéroté des décisions de la session de conception
            (« décision 410 » quelque part dans le code renvoie ici)
issues/     un ticket par morceau : ce qu'il faut construire, ses cases
            d'acceptation, puis ## Comments — les écarts, ce qu'un navigateur
            seul peut confirmer, et ce que son auteur a laissé derrière lui
state.md    (parfois) où en était la tranche en cours de route
prototype/  (parfois) du code jeté après coup, gardé comme trace de ce qui a
            été jugé à la main
trial/      (parfois) des aides d'essai à usage unique — jamais du code
            d'application
```

Les numéros de décision se suivent d'une tranche à l'autre (1 → 422
aujourd'hui), donc une référence comme « notes 387 » dans un commentaire de code
désigne une seule note, dans un seul fichier.

## Par où commencer, si on arrive ici par curiosité

- `picasso-board-render/notes.md` — les 42 points de la session de conception du
  tableau : la forme que prend le planning à l'écran.
- `picasso-editing-foundation/notes.md` — les 80 points derrière l'éditeur, y
  compris ce que le prototype jetable a appris à la main.
- `picasso-new-and-update/` — la tranche la plus récente et la plus complète :
  spec, 422 décisions cumulées, onze tickets commentés, et la première
  publication signée.
