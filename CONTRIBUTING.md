# Développer sur Picasso

Guide de mise en route et conventions. Ce projet n'est pas (encore) ouvert
aux contributions externes — ce document sert surtout de mémo pour reprendre
le travail soi-même, ou avec un agent IA.

## Mise en route

Il n'y a pas encore d'application à builder — `kernel/` est du TypeScript
sans étape de build (voir [kernel/README.md](kernel/README.md)). Une fois
`picasso/` créé, cette section décrira `npm install` / `npm run dev` /
`npm run build:single`, sur le modèle de Bento :

```bash
cd picasso
npm install
npm run dev            # serveur de dev avec rechargement à chaud
npm run build:single   # → un seul fichier .picasso.html
```

## Où les choses vivent

- `kernel/src/` — le socle partagé (sauvegarde, autosave, mise à jour,
  thème, i18n, synchronisation). Zone commune : un changement ici doit
  rester rétrocompatible avec tout ce qui l'importe.
- `server/sync-worker/` — le relais de collaboration.
- `docs/` — architecture, invariants, brouillons de format.
- `picasso/` (à créer) — le modèle de document, le rendu, l'éditeur.

Deux documents à lire avant un changement non trivial :

- [CLAUDE.md](CLAUDE.md) — l'architecture et l'historique des choix faits
  en dérivant ce projet de Bento.
- [docs/PLATFORM.md](docs/PLATFORM.md) — les invariants du format de
  fichier, une fois qu'il existera.

## Conventions de code (héritées de Bento, à garder)

- **TypeScript brut, pas de framework.** Bento a délibérément évité les
  dépendances lourdes runtime pour tenir dans un shell léger ; ce choix
  vaut aussi pour Picasso.
- **Le format de document est additif et stable** dès qu'il existera :
  les anciens fichiers doivent s'ouvrir dans les versions futures, les
  champs inconnus sont préservés. Les identifiants (`id`) sont l'identité
  d'une activité — stables, jamais régénérés.
- **Le document reste de la donnée pure.** Pas de code exécutable qui
  pourrait transiter par le format.

## Le montage fichier unique

Une fois `picasso/` créé, `npm run build:single` inlinera JS + CSS dans un
seul shell HTML. Le document vivra dans un bloc `<script>` en clair près du
haut du fichier, avec le même contrat de « découpe » que Bento (voir
[docs/architecture.md](docs/architecture.md) et
[docs/PLATFORM.md](docs/PLATFORM.md) §2) : `<` échappé en `\u003c`, aucun
`</script>` littéral dans le runtime.

## Avant un changement substantiel

Note la décision dans [docs/DECISIONS.md](docs/DECISIONS.md) si elle
pourrait surprendre une reprise du travail plus tard — nom de champ dans le
format, arbitrage du mode téléphone, choix de bibliothèque, etc.

## Licence

En contribuant, tu acceptes que tes contributions soient sous la licence
[MIT](LICENSE) du projet.
