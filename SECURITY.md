# Politique de sécurité

Picasso est local d'abord : les plannings restent auto-portés dans un seul
fichier, et les clés de collaboration éventuelles sont générées et gardées
côté client. Ce document résume la posture de sécurité et comment signaler
un problème.

## Signaler une vulnérabilité

Pas d'issue publique pour un problème de sécurité. Contacte directement le
mainteneur du projet, avec :

- une description du problème et de son impact estimé ;
- les étapes de reproduction, idéalement avec un fichier `.picasso.html`
  minimal ;
- la version concernée, le navigateur et l'OS.

## Périmètre

Concerné :

- Le socle partagé (`kernel/`) : sauvegarde, chiffrement, autosave, mise à
  jour signée.
- Le moteur de collaboration (`kernel/src/sync/`) et le relais
  (`server/sync-worker/`).
- Le futur format de document et son analyse (`picasso/`, une fois créé).

Hors périmètre :

- Les vulnérabilités uniquement dans du code tiers non modifié.
- Du code exécutable arbitraire dans un fichier HTML qui n'a pas été
  produit par Picasso mais simplement renommé en `.picasso.html`.

## Posture de sécurité

Le détail (ce que voit ou ne voit pas un relais de collaboration, comment
les clés naissent et meurent, le chiffrement à mot de passe) est dans
[docs/security.md](docs/security.md) et
[docs/collab-design.md](docs/collab-design.md) — hérité directement de
Bento, dont le mécanisme de collaboration a été repris tel quel dans
`kernel/`.
