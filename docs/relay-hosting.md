# Le relais : où l'héberger, et la mise en service

Document de discussion pour le ticket 10 de la tranche de synchronisation
(`.scratch/picasso-sync/issues/10-relay-hosting-and-going-live.md`). **Rien n'est
déployé, aucun compte n'est créé, aucun hébergeur n'est choisi** : ce texte prépare
la décision de Julien. Les chiffres externes viennent de la documentation officielle,
consultée le **2026-12-18** ; ceux que je n'ai pas pu vérifier sont signalés comme tels.
Les prix et quotas changent : à revérifier le jour du choix.

## 1. Où on en est

Le relais est écrit, testé sans réseau (`server/sync-worker/src/relay.test.ts`) et
essayable en local (`npx wrangler dev --port 8787`, sans compte). Il n'est hébergé
nulle part. Ce que `server/sync-worker/src/worker.js` fait aujourd'hui :

- **Un Worker et deux classes d'objets durables** (stockage SQLite, migration `v1` dans
  `wrangler.toml`) : `Room`, une instance par salle, et `Stats`, une seule instance
  (`idFromName('all')`) pour les compteurs.
- **Salles dérivées, non signées.** Le chemin est `/d/<nom>` ; le nom commence par `d`
  (hachage du `docId`, jamais le `docId`). Pas de rôles, pas de signatures : qui a le
  fichier a la salle. Les noms commençant par `w` restent les salles signées héritées
  de Bento, que Picasso n'utilise pas.
- **Aveugle** : les trames sont du texte chiffré (AES-GCM, clé qui ne quitte jamais le
  navigateur) ; le relais ne voit qu'un jeton de preuve de possession.
- **Éphémère** : journal chiffré d'opérations + dernier instantané chiffré, gardés
  **24 h après la dernière connexion** (chaque connexion repousse l'échéance ; une salle
  où quelqu'un est connecté n'expire pas ; `alarm()` fait `deleteAll()`).
- **Plafonds** : trame ≤ 1,9 Mo ; journal ≤ 8 Mio par salle (un instantané remplace
  les opérations qu'il couvre) ; 200 trames / 10 s et 8 Mio / 10 s par connexion.
- **Cinq compteurs quotidiens (UTC)** : salles ouvertes, pic de personnes dans une salle,
  salles par taille (1, 2, 3, 4, 5+), trames et octets relayés. Aucun identifiant de
  fichier, de salle, d'adresse ni de pseudonyme.
- **`GET /stats`** avec `Authorization: Bearer <STATS_TOKEN>` ; sans le secret la route
  répond 404, avec un mauvais jeton 403.
- **Journalisation coupée** (`[observability] enabled = false`).
- `/b/*` répond 501 (pas de stockage de blobs).
- L'application pointe aujourd'hui vers `ws://127.0.0.1:8787` (**provisoire**, à la
  demande de Julien, 2026-12-18) ; la valeur d'origine est un nom `.invalid` qui ne se
  résout pas.

## 2. Les options d'hébergement

### Estimation de charge pour un camp

Hypothèse : 30 personnes, 3 à 5 salles (plusieurs picassos), une journée active de 10 h,
chacune produisant ~500 trames par jour (modifications, présence). Soit ~15 000 messages
entrants, ~30 connexions. Quelques Mo de journal au plus, effacés 24 h après.
Ce sont des ordres de grandeur, pas des mesures ; ils sont à confirmer par l'essai à deux
navigateurs (le `/stats` donne ensuite les volumes réels).

### (a) Cloudflare Workers + Durable Objects, tel que construit

Sources : <https://developers.cloudflare.com/durable-objects/platform/pricing/>,
<https://developers.cloudflare.com/workers/platform/pricing/>,
<https://developers.cloudflare.com/durable-objects/platform/limits/> (consultées le 2026-12-18).

- **Les objets durables SQLite sont disponibles sur le forfait gratuit** (c'est même le
  seul stockage qu'il admet). Le relais est construit sur SQLite : il passe tel quel.
- **Gratuit** (quotas quotidiens, remise à zéro à 00 h UTC) : 100 000 requêtes/jour,
  13 000 Go-s de durée/jour, 5 millions de lignes lues/jour, **100 000 lignes écrites/jour**,
  5 Go de données au total.
- **Payant** (minimum 5 USD/mois par compte) : 1 M requêtes/mois incluses (puis 0,15 USD/M),
  400 000 Go-s (puis 12,50 USD/M Go-s), 50 M lignes écrites/mois (puis 1 USD/M),
  25 G lignes lues, 5 Go-mois de stockage (puis 0,20 USD/Go-mois).
- **WebSocket** : la connexion compte pour 1 requête ; les messages **entrants** comptent
  à raison de 20 pour 1 requête ; les sortants et les pings ne sont pas facturés. Le relais
  utilise l'API d'hibernation : un objet inactif n'est pas facturé en durée.
- **Limites par objet** : 1 000 requêtes/s en limite souple ; clé + valeur ≤ 8 Mo
  (la page ; le code se limite à ~2 Mo par valeur d'après une mesure sur workerd, voir
  le commentaire de `MAX_FRAME`) ; nombre de WebSockets par objet : **non indiqué** dans
  la page consultée.
- **Coût estimé pour un camp** : ~15 000 messages ≈ 750 requêtes facturables + quelques
  dizaines de connexions : **très en dessous des 100 000/jour gratuits**. Le point à
  surveiller est celui des **lignes écrites** : le code écrit au moins une ligne par trame
  persistée, plus un petit compteur de volume à chaque trame (`put('vol')`) et le
  réarmement de l'alarme à chaque connexion. À 15 000 trames par jour on est vers
  20–40 000 écritures : sous les 100 000 mais pas de marge énorme si l'usage grossit
  (**mon estimation, non mesurée**). Dépasser un quota gratuit fait refuser des requêtes
  jusqu'à 00 h UTC, pas facturer. Au forfait payant, un camp coûte **le minimum de 5 USD/mois**
  (les quotas inclus suffisent largement).
- **Effort de portage** : aucun, c'est le code existant.
- **Confidentialité** : voir §5. Cloudflare voit adresses IP, horaires, tailles.
- **Compte** : oui, un compte Cloudflare (gratuit suffit pour commencer). Une carte
  bancaire n'est pas exigée pour le gratuit à ma connaissance (**non vérifié**).
- **Permanence** : bonne pour l'infrastructure, mais dépendance à un fournisseur commercial
  (conditions et quotas modifiables). Les fichiers n'en souffrent pas : un relais absent
  est une marque dans la première rangée, jamais une erreur, et le fichier reste le
  support durable.

### (b) Un petit serveur (VPS) avec le code porté sur Node et `ws`

- **Coût** : Hetzner Cloud, offre la moins chère « Regular Performance » à **5,49 EUR/mois
  hors TVA** (<https://www.hetzner.com/cloud>, 2026-12-18 ; caractéristiques et trafic
  inclus non lisibles sur la page consultée, **non vérifiés**). Fly.io : machine
  shared-cpu-1x 256 Mo à 2,19 USD/mois en continu, 0,02 USD/Go sortant en Amérique du Nord
  et en Europe, 1 USD de crédit pour un compte neuf puis 5 USD d'usage mensuel après
  ajout d'une carte (<https://docs.fly.io/about/pricing>, 2026-12-18).
- **Effort de portage** : réel, c'est un petit projet. À écrire : un serveur Node avec
  `ws` ; une `Room` en mémoire avec persistance (SQLite ou fichiers) à la place du stockage
  de l'objet durable ; les alarmes de 24 h (un balayage périodique) ; le routage d'une
  salle vers un seul processus (trivial sur une seule machine) ; TLS (Caddy ou nginx
  devant, certificat Let's Encrypt) ; supervision (systemd), sauvegarde inutile (éphémère)
  mais mises à jour de sécurité du système à la charge de Julien. Les tests de la couche
  `Room` (sans réseau) se réutilisent presque tels quels, car la couture est faite.
- **Confidentialité** : l'hébergeur voit le trafic, mais **Julien contrôle aussi la
  journalisation du serveur** (nginx garde des journaux d'accès par défaut : à couper).
- **Compte** : un compte hébergeur ; l'adresse (nom de domaine) reste à Julien.
- **Permanence** : maximale sur le plan de l'adresse (on déménage la machine sans changer
  de nom). Mais c'est de la maintenance continue : panne, disque, certificat.

### (c) Autres hébergeurs de WebSocket / edge (une ligne chacun)

Je n'ai pas vérifié leurs conditions actuelles : à regarder seulement si (a) est écarté.
- **Deno Deploy** : WebSocket pris en charge ; pas d'équivalent d'objet durable
  mondial simple, il faudrait recréer la coordination par salle. Non vérifié.
- **PartyKit / PartyServer** : même modèle que les objets durables (c'est une couche
  au-dessus de Cloudflare) ; ne change donc rien à la dépendance. Non vérifié.
- **Fly.io** : vrai serveur Node, une région ; équivalent de (b) sans gérer le système.
  Prix ci-dessus.

### (d) Ne pas héberger

- **Sans relais** : on garde la synchronisation entre onglets d'une même machine
  (BroadcastChannel) et on abandonne la collaboration entre deux machines. Coût nul,
  confidentialité maximale, mais la tranche n'a plus d'objet : c'est le contraire de la
  demande de Julien.
- **« Relais fourni par le projet »** : c'est (a) ou (b) tenu par Julien ; il n'existe pas
  de tiers qui l'offrirait sans que ce soit une dépendance, et le choix de Julien était
  explicitement de ne jamais passer par le relais de Bento (histoire 6).

### Tableau

| | Coût camp | Portage | L'hébergeur voit | Compte | Permanence de l'adresse |
|---|---|---|---|---|---|
| (a) Cloudflare tel que construit | 0 (gratuit, à surveiller : lignes écrites) ou 5 USD/mois | aucun | IP, horaires, tailles | oui | bonne avec un domaine à soi |
| (b) VPS + Node | ~2 à 6 EUR/USD par mois | à écrire | idem, plus ses propres journaux | oui | excellente |
| (c) autres | non vérifié | variable | idem | oui | variable |
| (d) pas de relais | 0 | aucun | rien | non | sans objet |

## 3. L'adresse et sa permanence

L'adresse est **inscrite dans les fichiers distribués** (l'app est dans chaque picasso :
`PICASSO_RELAY_HOST` dans `picasso/src/sync/room.ts`, passé à `configureApp({ syncHost })`).
Un picasso déjà sur un disque garde l'adresse avec laquelle il a été construit, jusqu'à
sa mise à jour (« Mettre à jour… » apporte la nouvelle). Si l'adresse change un jour :
les anciens fichiers appellent l'ancienne, qui ne répond plus, **sans dommage** (marque
« hors ligne », le fichier reste entier) mais **sans collaboration** tant qu'ils ne sont
pas mis à jour ; et un ancien et un nouveau picasso ne se retrouvent plus dans la même
salle. C'est supportable, mais à éviter.

- **`*.workers.dev`** (`picasso-sync.<sous-domaine-du-compte>.workers.dev`) : zéro
  configuration, gratuit. Mais le nom contient le sous-domaine du compte (modifiable
  dans le tableau de bord ; ce qui arrive aux anciennes adresses n'est pas précisé par
  la documentation), il vit et meurt avec le compte, et Cloudflare le recommande pour
  « les projets personnels ou de loisir » (<https://developers.cloudflare.com/workers/configuration/routing/workers-dev/>).
  Le contrôle d'intégrité du navigateur s'y applique, sans pouvoir le couper (peu
  d'impact pour un navigateur).
- **Sous-domaine d'un domaine que Julien contrôle** (par exemple `sync.<son-domaine>`),
  route personnalisée (`[[routes]] pattern = "…" custom_domain = true`) : il faut que
  la **zone DNS soit chez Cloudflare** (<https://developers.cloudflare.com/workers/configuration/routing/custom-domains/>).
  Cloudflare crée l'enregistrement DNS et le certificat. Si Julien quitte Cloudflare un
  jour (ou passe au VPS de l'option b), il **repointe le nom** et l'adresse inscrite dans
  les fichiers reste valable. C'est ce qui fait la permanence.
  Non vérifié : si un domaine personnalisé est possible au forfait gratuit
  (la page ne le dit pas) ; le domaine lui-même coûte quelques euros par an.

**Recommandation** : un sous-domaine d'un domaine à Julien, dédié (par exemple
`sync.…`), **avant** la première version distribuée avec cette adresse. Il se paie une
fois, et il rend l'hébergeur remplaçable. Si Julien n'a pas de domaine qu'il garderait des
années, `workers.dev` est acceptable pour essayer, en acceptant qu'une migration ultérieure
coûte une mise à jour des fichiers. Ne jamais distribuer une version avec une adresse
provisoire.

## 4. Secrets et déploiement : ce que Julien fait lui-même

Prérequis : **Node ≥ 22.19** pour le dernier wrangler (`npm view wrangler engines` donne
`>=22.19.0` pour la 4.176.0 ; la machine de développement a 20.19.2 au moment de
l'écriture, donc à mettre à niveau ou à utiliser une version plus ancienne de wrangler).

À faire par Julien, dans l'ordre :

1. **Créer un compte Cloudflare** (e-mail, mot de passe, authentification à deux facteurs).
2. *(si domaine personnalisé)* **Ajouter le domaine à Cloudflare** (zone) et changer les
   serveurs de noms chez le registraire ; attendre l'activation.
3. **Se connecter** : `cd server/sync-worker && npx wrangler login` (ouvre le navigateur ;
   le jeton reste dans le profil de Julien, jamais dans le dépôt).
4. **Éditer `wrangler.toml`** (changement dans le dépôt, que l'agent peut préparer
   *après* la décision) : ajouter
   ```toml
   [[routes]]
   pattern = "sync.<son-domaine>"
   custom_domain = true
   ```
   (ou, pour `workers.dev`, ne rien ajouter).
5. **Poser le secret des compteurs** : `npx wrangler secret put STATS_TOKEN` et coller une
   longue valeur aléatoire (par exemple `openssl rand -base64 32`). La garder dans le
   gestionnaire de mots de passe de Julien, **pas dans le dépôt**.
6. **Déployer** : `npx wrangler deploy`. Le premier déploiement applique la migration
   `v1` (`new_sqlite_classes = ["Room", "Stats"]`) ; elle ne se rejoue pas. Une
   erreur de migration se voit tout de suite sur le chemin d'une salle (le Worker répond
   « room error »).
7. **Vérifier juste après** :
   - `[observability]` est bien à `enabled = false` dans la configuration déployée
     (tableau de bord du Worker : aucun journal, aucune trace) ; ne jamais ajouter
     Logpush. `wrangler tail` reste utilisable pour déboguer en direct (rien n'est gardé).
   - `curl https://<adresse>/` répond `picasso relay` ; `curl https://<adresse>/stats`
     répond 403 (« forbidden ») sans jeton, et les compteurs avec
     `-H "Authorization: Bearer <STATS_TOKEN>"`.
   - **Deux navigateurs sur deux machines** ouvrent le même picasso : la boîte
     « un autre utilisateur », l'acceptation, les anneaux ; une coupure de réseau, un
     retour, et le rattrapage des 24 h (rouvrir le fichier le lendemain). Les
     critères du ticket 10 l'exigent.
   - Les compteurs montrent la salle ouverte, sans identifiant.

Ce qui reste **hors du dépôt** : le compte et son authentification, le jeton de wrangler,
`STATS_TOKEN`, la zone DNS. Le dépôt ne contient que le code et `wrangler.toml` avec la
route (qui est de toute façon publique, l'adresse étant dans chaque fichier distribué).

Ce qu'un agent pourra faire **après** : mettre l'adresse par défaut dans le code, ajuster
les tests, rédiger `RELEASING.md` et le reste du §7, lancer l'essai de bout en bout
avec deux navigateurs sur l'adresse réelle (si Julien lui donne l'adresse). Il ne
déploie pas, ne touche pas au compte ni aux secrets (`docs/PARALLEL-WORK.md` §6).

## 5. Ce que Cloudflare voit encore, et les compteurs

- À sa frontière, Cloudflare voit, comme tout hébergeur de Web : **adresses IP, horaires,
  tailles et nombre des échanges**, le nom du domaine, le hachage de la salle et le jeton
  dans l'URL de connexion. Il ne voit ni le planning, ni le `docId`, ni un pseudonyme
  (chiffrés ou jamais envoyés). Il peut déduire *que* des gens collaborent et grossièrement
  *combien*. Journalisation de l'application coupée ; ce que Cloudflare garde pour ses
  propres besoins (sécurité, facturation) n'est pas sous notre contrôle. Je n'ai pas
  vérifié sa durée de conservation. C'est la limite déjà écrite dans `docs/security.md`
  (« Ce que Cloudflare voit quand même »), à garder dans la boîte À propos.
- **Les compteurs** sont gardés dans l'objet `Stats`, une ligne par jour, **400 jours**
  (`STATS_KEEP_DAYS = 400` est une constante de `worker.js`, pas une variable
  d'environnement : la changer demande un redéploiement ; elle est élaguée à chaque
  enregistrement). Rien d'identifiant. Lisibles seulement avec `STATS_TOKEN`.
- **Une dépendance de plus** : si le forfait gratuit est utilisé, les quotas sont
  par jour ; un dépassement refuse du service au lieu de facturer.

## 6. Les décisions à prendre par Julien

1. **Quel hébergeur ?** Recommandation : **Cloudflare Workers + objets durables tel que
   construit (a)**, forfait gratuit pour commencer. Raison : aucun portage, déjà testé,
   coût nul à cette échelle, et un relais éphémère et aveugle limite ce qu'un
   fournisseur peut voir. Le VPS (b) reste la porte de sortie, rendue indolore par la
   question 2.
2. **Quelle adresse ?** Recommandation : **un sous-domaine d'un domaine à Julien,
   dédié au relais**, route personnalisée. Raison : l'adresse est écrite dans des
   fichiers qu'on ne peut pas rappeler ; un nom à soi permet de changer d'hébergeur sans
   rien casser. Si le domaine n'existe pas, `workers.dev` seulement pour l'essai.
3. **Où vit le code du relais ?** (« la seule décision de la session restée ouverte »,
   `spec.md`, *Further Notes*.) Recommandation : **public, dans ce dépôt**. Raison : il
   est de Bento sous MIT (déjà public), il est aveugle par construction, et pouvoir
   l'auditer fait partie de l'argument envers les personnes dont les plannings le
   traversent. Seul le déploiement reste privé (compte, jeton, secrets). Le privé
   demanderait un dépôt séparé et ferait partir la couture 2 de ses tests avec lui.
4. **Qui paie ?** Recommandation : **gratuit au départ, Julien paie le forfait à
   5 USD/mois seulement si les compteurs montrent qu'on s'approche des quotas** (lignes
   écrites/jour surtout). Raison : à l'échelle d'un camp le gratuit suffit ; sans
   autre contribution décidée, c'est le propriétaire du relais qui assume le coût du
   domaine (quelques euros par an) et, plus tard, du forfait.
5. **Que faire en cas de panne, ou de dépassement des quotas ?** Recommandation :
   **rien d'automatique, ne pas promettre de disponibilité**. Raison : le fichier reste
   entier, une panne est une marque dans la première rangée, la collaboration reprend
   à son retour (le journal de 24 h rattrape). À dire dans l'À propos ; si le relais
   disparaissait pour de bon, on repointerait le nom du sous-domaine (question 2) vers
   un autre hôte.
6. **Qui peut lire `/stats` et que fait-on des compteurs ?** Recommandation : **Julien
   seul**, jeton long et aléatoire dans son gestionnaire de mots de passe, pas dans le
   dépôt, et un coup d'œil aux compteurs après le premier camp pour décider de
   la question 4.

## 7. Les changements de dépôt prévus après sa décision

(Listés, pas faits. Aucun n'est dans cette branche.)

1. `picasso/src/sync/room.ts` : **rétablir** `PICASSO_RELAY_HOST`. D'abord
   `'wss://sync.picasso-relay.invalid'` (valeur d'origine) ; puis, une fois le relais
   en ligne, la vraie adresse `wss://…`. Retirer le commentaire « TEMPORARY ».
2. `picasso/tests/sync-room-derivation.test.ts` (ligne 31) : retirer la tolérance
   `ws://127.0.0.1:8787` de l'expression régulière ; le test exige `wss://` et rien
   d'autre.
3. `picasso/src/main.ts` (ligne ~419, la puce de l'état) : retirer la clause
   « adresse locale par défaut » de `relayInUse` (le `?? (/^wss?:\/\/(127…)/.test(PICASSO_RELAY_HOST) …)`).
   Seule la surcharge de développement vers la boucle locale reste.
4. `server/sync-worker/wrangler.toml` : la route personnalisée (ou le choix
   `workers.dev`), et la mise à jour du commentaire d'en-tête (« Deploy: not yet »).
5. `docs/RELEASING.md` : les étapes de déploiement du relais du §4 (compte, `wrangler login`,
   route, `secret put STATS_TOKEN`, `wrangler deploy`, vérifications), et la mention
   que l'agent ne déploie pas.
6. `CLAUDE.md` : la tranche de synchronisation marquée comme construite et en ligne
   (et la liste des « prochaines étapes » mise à jour).
7. `docs/collab-design.md` : la section « Avant de brancher » marquée **résolue**, chaque
   point renvoyant à l'entrée de `DECISIONS.md` qui l'a réglé.
8. `docs/DECISIONS.md` : une entrée du choix d'hébergeur, de l'adresse, de l'emplacement
   du code, de la politique de panne et de l'abandon de l'adresse locale provisoire.
9. `docs/security.md` : l'hôte réel remplace « un nom qui ne se résout pas tant que le
   relais n'est pas déployé ».
10. Le ticket 10 : cases cochées après l'essai de bout en bout à deux navigateurs
    (coupure, retour, rattrapage des 24 h).
