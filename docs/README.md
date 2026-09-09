# Documentation Picasso

État actuel : fondation technique (`kernel/`) reprise de Bento + documents
d'architecture. L'application (`picasso/`) reste à écrire — voir
[../CLAUDE.md](../CLAUDE.md).

| Document | Ce qu'il couvre |
|---|---|
| [PLATFORM.md](PLATFORM.md) | Les invariants que tout format de fichier Picasso devra respecter — à lire avant de toucher à la sauvegarde, au format, ou à la collaboration. |
| [architecture.md](architecture.md) | Comment un fichier `.picasso.html` sera construit, et les techniques reprises de Bento (auto-sauvegarde, glisser-déposer/redimensionnement, export PDF/impression). |
| [format.md](format.md) | **Brouillon** du modèle JSON `picasso/planning` — pas encore implémenté. |
| [agents.md](agents.md) | Ce que deviendra le guide d'édition assistée par IA, une fois le format écrit. |
| [collab-design.md](collab-design.md) | Le design de la collaboration en direct — CRDT, relais chiffré de bout en bout. Déjà implémenté dans `kernel/src/sync/`. |
| [security.md](security.md) | La posture de sécurité du mécanisme de collaboration et du chiffrement à mot de passe. |
| [RELEASING.md](RELEASING.md) | Le principe de mise à jour signée déjà câblé côté lecture (`kernel/src/update.ts`), et ce qu'il reste à construire côté publication. |
| [PARALLEL-WORK.md](PARALLEL-WORK.md) | Discipline de travail si plusieurs sessions/agents touchent ce dépôt en même temps. |
| [DECISIONS.md](DECISIONS.md) | Journal de décisions, append-only. |

Ailleurs, hors de `docs/` :

- [../CLAUDE.md](../CLAUDE.md) — le guide de fond : ce qui a été gardé et
  retiré du projet Bento d'origine, et pourquoi.
- [../AGENTS.md](../AGENTS.md) — le contrat court, agnostique de l'outil.
- [../CHANGELOG.md](../CHANGELOG.md) — l'historique des versions.
- [../CONTRIBUTING.md](../CONTRIBUTING.md) — mise en route et conventions.
- [../SECURITY.md](../SECURITY.md) — comment signaler une vulnérabilité.
- [../kernel/README.md](../kernel/README.md) — ce que contient le socle
  technique partagé.
