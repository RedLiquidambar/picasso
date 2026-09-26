# Travailler dans ce dépôt — agents IA & outils

Contrat court, agnostique de l'outil (Claude Code, Codex, Antigravity, …).
Pour l'architecture en profondeur, lis [CLAUDE.md](CLAUDE.md).

## Ce que ce projet est

Picasso — un éditeur de planning de camp scout (« picasso » : la grille
horaire d'activités qu'on fait normalement sur Excel) sous forme d'un
fichier HTML unique auto-porteur : le fichier est à la fois le document, la
visionneuse et l'éditeur. Il se sauvegarde lui-même, se met à jour tout
seul via un canal signé, et permet en option une édition simultanée
chiffrée de bout en bout. Inspiré de l'architecture de
[Bento](https://github.com/nyblnet/bento).

**État actuel : fondation, pas encore d'application.** `kernel/` porte le
socle technique repris de Bento ; `picasso/` (le modèle de planning, le
rendu, l'éditeur) reste à écrire. Voir CLAUDE.md pour le détail complet.

## À lire avant d'écrire du code

- [docs/PLATFORM.md](docs/PLATFORM.md) — les invariants que tout format de
  fichier Picasso doit respecter. Les casser bricke des fichiers déjà
  sauvegardés par un utilisateur.
- [docs/DECISIONS.md](docs/DECISIONS.md) — journal de décisions,
  append-only. Le lire avant un travail non trivial ; y ajouter une entrée
  après avoir tranché quelque chose qu'une autre session pourrait
  contredire.
- [CLAUDE.md](CLAUDE.md) — l'architecture en profondeur et ce qui a été
  gardé/retiré du projet Bento d'origine.

## Règles importantes

1. **Ne casse jamais un `</script>` littéral** dans un bloc document ou un
   bundle. Le JSON du bloc document échappe `<` en `<`.
2. **Le bloc document reste en clair, extractible par regex** — c'est le
   contrat de « découpe » (splice contract) qui permettra l'auto-mise à
   jour. Voir docs/PLATFORM.md §2.
3. **Ne régénère jamais le `docId` d'un document.** C'est son identité pour
   la récupération, la synchro et la fusion.
4. **Après tout changement dans `kernel/src/sync/crdt.ts`**, il faut un
   crible de convergence (à réintroduire — voir docs/RELEASING.md, section
   « ce qui reste à reconstruire »).
5. **Vérifie avant de dire que c'est fait** : typecheck, build, et essaie
   la fonctionnalité dans un vrai navigateur quand c'est visible par
   l'utilisateur. Ne prétends pas qu'une UI marche si tu ne l'as pas
   ouverte.
6. **Reste dans le périmètre demandé.** N'ajoute pas de fonctionnalité,
   d'abstraction ou de dépendance non demandée — surtout pas de nouveau
   framework runtime : Bento a délibérément évité les dépendances lourdes
   pour tenir dans un shell léger, et ce choix vaut aussi pour Picasso.
7. **Invente tous les noms des données d'exemple** (camps de démo, tests,
   docs) : personnes, initiales, lieux, coachs. Les picassos Excel à la
   racine sont ceux de vrais camps avec de vrais responsables — s'en
   inspirer pour la structure, et inventer qui les remplit.

## Disposition du dépôt

```
kernel/           Socle technique réutilisable (voir kernel/README.md)
server/           server/sync-worker/ — relais chiffré pour la collab
docs/             Architecture, invariants, brouillons de format
picasso/          (à créer) — l'application elle-même
```

## Ce qu'un agent ne fait jamais sans confirmation explicite

- Publier, déployer, ou toucher une clé de signature.
- Réécrire l'historique git ou forcer un push.
- Supprimer des données de manière irréversible.
