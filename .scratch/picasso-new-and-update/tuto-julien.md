# Les trois gestes que seul toi peux faire

*Ticket 01 de cette tranche. Rien de ce qui suit n'est du code : ce sont des
réglages GitHub et une clé privée qui ne doit pas passer par un agent. Tu peux les
faire en parallèle du travail des agents — seul le DERNIER ticket de la tranche
(la vraie publication de 0.10.0) attend celui-ci.*

---

## 1. Rendre le dépôt public

Rien à nettoyer : les cinq classeurs Excel des vrais camps **n'ont jamais été
commités** (`.gitignore` porte `*.xlsx` depuis la reprise de Bento, et
`git log --all --diff-filter=A -- "*.xlsx"` est vide). Un balayage de l'arbre suivi
n'a trouvé aucune adresse e-mail, aucune clé, aucun jeton. Donc pas de réécriture
d'historique, pas de force-push.

Si tu veux le vérifier toi-même avant de cliquer :

```bash
git ls-files | grep -i xlsx            # doit ne rien afficher
git log --all --diff-filter=A --name-only -- "*.xlsx" | head   # doit ne rien afficher
```

Puis : **Settings → General → Danger Zone → Change repository visibility →
Make public**.

## 2. Créer la branche du site et activer Pages

Une branche **orpheline** : aucun historique commun avec `main`, donc les shells
signés de 268 ko n'entrent jamais dans l'historique des sources.

```bash
cd /media/julien/32560B34560AF7FD/Julien/programmation/PicassoApp
git switch --orphan gh-pages
git rm -rf . --cached              # la branche part vide
printf '# Picasso\n\nSite en construction.\n' > index.md
git add index.md
git commit -m "site: la branche de publication"
git push -u origin gh-pages
git switch main                    # on retourne travailler
```

Puis : **Settings → Pages → Source: Deploy from a branch → Branch: `gh-pages` / `(root)` → Save**.

Attends une minute, puis vérifie que ça répond :

```bash
curl -sI https://redliquidambar.github.io/picasso/ | head -1
```

> **La règle à ne jamais oublier** : cette URL est gravée dans **chaque fichier
> Picasso expédié**, pour toujours. Un fichier ne peut se mettre à jour qu'en
> atteignant l'adresse avec laquelle il est né. Si un jour tu déménages le site
> (un nom de domaine à toi), il faudra d'abord publier une release dont le shell
> pointe ailleurs, **et laisser cette URL répondre par une redirection
> éternelle**. Jamais la supprimer.

## 3. Générer la clé de signature

Le script `scripts/keygen.mjs` sera écrit par les agents (ticket de la fabrique).
Quand il existera :

```bash
node scripts/keygen.mjs --out ~/.picasso-release-key.json
```

Il écrit **deux** choses :

- `~/.picasso-release-key.json` — la **clé privée**, **hors du dépôt**. C'est elle
  qui signe les releases. Si tu la perds, tu ne peux plus publier de mise à jour
  que les fichiers déjà distribués accepteront : garde-la comme un trousseau
  (sauvegarde chiffrée, pas dans le dépôt, pas dans un cloud en clair, jamais dans
  une CI, jamais collée dans une conversation avec un agent).
- la **clé publique** affichée sur la sortie standard, en JWK.

**Donne-moi la moitié publique** (le JWK affiché) : elle remplace celle de Bento
dans `kernel/src/update.ts`, et un test l'épingle pour qu'un rebase ne puisse pas
y réinstaller silencieusement celle de Bento.

```
⚠️  Aujourd'hui, `kernel/src/update.ts` porte ENCORE la clé publique de Bento.
    Un fichier Picasso distribué avant l'échange accepterait un manifeste signé
    par le mainteneur de Bento. C'est pour ça que rien n'est publié jusqu'ici.
```

---

## Après ces trois gestes

Le dernier ticket de la tranche se débloque et fait la course qui compte :
`0.10.0` signé, publié sur Pages, puis **ouvrir un vieux fichier `0.9.0`, voir la
notice, cliquer « Mettre à jour », et se retrouver en `0.10.0` avec le planning
intact** — vérifié depuis le canal publié, pas depuis un build local.
