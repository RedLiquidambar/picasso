# Nouveau picasso, identité du document, et « Mettre à jour » — le log

*La session de grillage du 2026-11-25 → 2026-12-01, en décisions numérotées à la
suite de la tranche impression (383). Ce fichier est le POURQUOI ; `spec.md` est
le QUOI et `issues/` le travail. Quand une décision en renverse une plus
ancienne, elle le dit.*

## Le périmètre

**384.** La demande portait sur trois sujets — synchronisation, mise à jour,
contrôles de nouveau planning. C'est trop : ils ne partagent presque aucun code.
**Deux tranches** : celle-ci (nouveau planning + mise à jour + le canal de
publication), puis **la synchronisation**, seule, plus tard. La synchronisation
sera la plus grosse chose qui reste dans le projet (un `DocShape`, un `SyncHost`,
la présence sur la grille, l'interface de partage, un relais à déployer, et le
crible de convergence à écrire avant d'y toucher).

**385.** **La synchronisation asynchrone est abandonnée** — décision de Julien,
qui renverse ce que promettent `docs/collab-design.md` (« les modifications hors
ligne se fusionnent au retour de connexion … c'est le scénario le plus important
pour un camp scout ») et la liste des prochaines étapes de `CLAUDE.md`. Ce qui est
voulu : **plusieurs chefs ouvrent le MÊME fichier en même temps et voient les
modifications des autres**, tant qu'il y a du réseau. Sans réseau, le fichier vit
sur un disque partagé et chacun ouvre la dernière version enregistrée ; les
utilisateurs doivent éviter de créer plusieurs copies. La machinerie hors ligne de
`kernel/src/sync/` **reste en place, dormante** : Julien peut changer d'avis, et
jeter du code qui marche pour une préférence révisable serait absurde. Un éditeur
de fusion reste possible plus tard.

**386.** Le mot « copie » est au cœur de cette tranche, et la raison est dite par
Julien : *« People are usually not expecting to have 2 documents saved in
different place synchronised. »* Tout ce qui suit découle de là — il n'existe
plus, depuis l'application, aucun enregistrement qui produise deux fichiers
portant la même identité.

## Le canal de publication

**387.** **Les artefacts de release ne peuvent PAS être servis par GitHub
Releases.** Fait vérifié pendant la session : un téléchargement de release
redirige vers `release-assets.githubusercontent.com`, dont la réponse 200 ne
porte **aucun** `Access-Control-Allow-Origin` — un fichier ouvert en `file://` a
une origine opaque, donc le `fetch` échoue en CORS. **GitHub Pages**, en revanche,
envoie `access-control-allow-origin: *` (vérifié sur `bento.page`), comme
`raw.githubusercontent.com`. Donc : **le manifeste ET le shell signé sont servis
par Pages**, et GitHub Releases ne reste que l'archive humaine (un tag, des notes,
le même fichier attaché pour qui arrive par un navigateur). L'application ne
récupère jamais une Release.

**388.** **Le dépôt passe public tel quel — aucune réécriture d'historique.**
La prémisse de ma question était fausse et le dépôt l'a démentie : `git ls-files`
ne liste aucun `.xlsx`, `.gitignore` porte déjà `*.xlsx` et `.~lock.*#` avec le
commentaire qui explique précisément ce danger (écrit quand `origin` était encore
le dépôt public de Bento), et `git log --all --diff-filter=A -- "*.xlsx"` est
vide : les picassos réels n'ont jamais été dans un commit. Balayage complémentaire
de l'arbre suivi : aucune adresse e-mail, aucun en-tête de clé privée, aucun
jeton ; le plus gros fichier suivi est `docs/DECISIONS.md` (204 ko). Donc pas de
`filter-repo`, pas de force-push, aucun clone invalidé.

**389.** Le site vit sur une **branche orpheline `gh-pages`** — `manifest.json`,
`picasso-<version>.picasso.html`, `aide/`, `changelog.html` — et rien d'autre. Pas
d'historique commun avec `main` : un shell signé de 268 ko n'entre jamais dans
l'historique des sources, et `main` reste relisible. (Écarté : `/docs` sur `main`,
qui publierait la documentation interne française comme site ; et un second
dépôt, inutile maintenant que celui-ci peut être public.)

**390.** **L'URL du manifeste est permanente.** Chaque fichier expédié grave son
`manifestUrl` à la construction et ira regarder là, et nulle part ailleurs, aussi
longtemps qu'il existera. Aujourd'hui c'est `https://picasso.invalid/manifest.json`,
volontairement mort. Elle devient
`https://redliquidambar.github.io/picasso/manifest.json`. Question de Julien :
peut-on la changer dans une mise à jour ? **Oui** — une mise à jour remplace tout
le shell, donc le fichier mis à jour porte la nouvelle URL. La règle que cela
impose, et qui va dans `RELEASING.md` comme contrainte permanente : **l'ancienne
URL ne doit jamais cesser de répondre**, puisqu'un fichier ne peut être mis à jour
qu'en atteignant l'adresse avec laquelle il est né. Un déménagement est donc une
release à lui seul, suivie d'une redirection éternelle (Pages renvoie
`access-control-allow-origin: *` aussi sur les redirections).

**391.** **La clé privée de signature** : Julien la génère lui-même
(`scripts/keygen.mjs`), elle atterrit **hors du dépôt**, elle ne passe jamais par
une CI, et les releases sont signées à la main depuis sa machine. La moitié
publique remplace celle de Bento dans `kernel/src/update.ts` et est **épinglée par
un test** — pour qu'un rebase ne puisse pas y réinstaller silencieusement la clé
de Bento, ce que le commentaire du kernel signale depuis le début comme le risque
de la reprise. Un agent ne génère ni ne détient cette clé : une clé qui passe par
une transcription est une clé compromise.

**392.** **Numéros de version.** `package.json` dit `0.0.0` et `build.mjs` ne
définit jamais `__APP_VERSION__`, donc `update.ts` compare contre `'0.0.0'` et
accepterait n'importe quel manifeste. Désormais : `package.json` à **0.10.0** (dix
tranches sont dedans), un incrément mineur par tranche, `__APP_VERSION__` défini
depuis `package.json` et `__PICASSO_VERSION__` lisant la même valeur au même
endroit — **une seule version dans le fichier**. **0.10.0 est la première release
signée et publiée** ; **1.0.0 sera la première ANNONCÉE** à des chefs. Le
`[Unreleased]` du CHANGELOG se referme en `[0.10.0]` daté dans cette tranche.

## Ce que fait « Mettre à jour »

**393.** **La vérification au lancement reste** (le défaut du kernel), avec le
retrait possible dans À propos. J'avais recommandé l'inverse au nom de « rien ne
part sur le réseau sans action explicite » ; Julien a choisi de garder la
vérification automatique, et la décision 398 lui donne raison : c'est ce qui
prévient un chef qui imprime depuis une version trop vieille. Une vérification est
un GET nu — aucun identifiant, aucune télémétrie.

**394.** **Pas de mode hors ligne dans cette tranche.** Julien : ce dont l'app a
besoin, c'est la synchronisation quand le réseau est là ; l'interrupteur hors
ligne du kernel attendra d'avoir une raison. `startNetGuard()` tourne quand même
au démarrage, pour qu'un `fetch` égaré soit attrapé plutôt que toléré.

**395.** **La notice** quand une version plus récente existe : « Picasso 1.1.0 est
disponible », avec **Mettre à jour**, **Plus tard** et **Nouveautés** (qui ouvre
`changelog.html` dans un onglet). « Plus tard » est **retenu par version** : la
notice ne revient pas à chaque ouverture. Aucune prose anglaise dans une interface
française (voir 396).

**396.** **Le manifeste ne porte pas de texte de release.** Le payload signé est
`{ app, version, sha256, url, notesUrl?, at }` ; quand `notesUrl` est absent, le
lien pointe sur `changelog.html` à côté du manifeste. `changelog.html` est
**généré depuis `CHANGELOG.md`** par `release.mjs` : un seul changelog dans le
projet, pas deux. (Chemin parcouru puis abandonné : une ligne de notes dans le
payload — en anglais, ce qui lit comme une fuite de l'atelier dans une interface
française ; puis une carte `{en, fr, …}` ; Julien a tranché pour le lien seul, ce
qui supprime le problème au lieu de le traduire.)

**397.** **La mise à jour écrit le fichier sur place quand elle peut** : une copie
de secours `<nom>.v<version>-backup.picasso.html` est écrite **à côté** (donc sur
le disque partagé, visible de tous), puis le fichier lui-même est réécrit, puis la
page se recharge dans la nouvelle application avec le même planning. Sans
descripteur de fichier, retour au sélecteur, **en gardant le descripteur** pour
que les mises à jour suivantes n'en aient plus besoin. Le bouton annonce ce qu'il
va faire (« mettre à jour ce fichier » ou « télécharger la nouvelle version »), et
le dialogue nomme le fichier de secours. C'est `applyUpdateInPlace`, déjà écrit
dans le kernel. Le téléchargement systématique a été écarté précisément parce
qu'il fabrique la copie périmée dans les Téléchargements que la décision 386
cherche à éviter.

**398.** **Le travail non enregistré part dans la mise à jour**, et le dialogue le
dit : « Mettre à jour écrira aussi vos modifications non enregistrées dans le
fichier. » La mise à jour EST une écriture de ce fichier ; demander un
enregistrement séparé avant une chose qui va enregistrer est du cérémonial. Le
`docId` ne change pas, donc l'historique et le garde-fou des 21 jours survivent au
rechargement.

**399.** **Une version ancienne qui ouvre un fichier écrit par une plus
récente** : le code s'en sort déjà — `validate.ts` accepte n'importe quelle
version entière ≥ 1, « y compris une que cette version n'a jamais vue », et
`upgrade.ts` rend le document intact quand `doc.version > FORMAT_VERSION`. Rien
n'est perdu. Mais la vieille version **dessine** seulement ce qu'elle comprend :
un build format 2 ouvrant un fichier format 3 garde les `annotations` dans le
fichier et n'en montre aucune. Donc **une notice sans effacement automatique, avec
une croix** : « ce picasso a été écrit par une version plus récente de Picasso. Il
s'ouvre et rien n'est perdu, mais cette version n'affiche peut-être pas tout. » —
et « Mettre à jour » comme action. C'est la seule notice qu'on ne peut pas ignorer
sans risque : imprimer depuis la vieille version donne un picasso incomplet sans
le moindre indice.

## Les langues

**400.** **Un seul shell, toutes les langues.** Julien veut du français, de
l'allemand, de l'italien et de l'anglais, et demandait si cela fait quatre
fichiers de base. Non : `kernel/src/i18n.ts` est un moteur gettext complet —
catalogues **compilés dans le fichier** (rien n'est téléchargé), la clé EST la
phrase anglaise source, la résolution suit le **lecteur**
(`navigator.language`, surchargeable par machine sous `picasso-lang`), et il porte
une forme `PackedCatalogs` faite pour plusieurs langues à la fois (chaque clé
anglaise stockée une seule fois). `docs/PLATFORM.md` §3 l'impose d'ailleurs déjà :
« la langue de l'interface n'entre jamais dans le format du document ». Quatre
shells par langue, ce serait quatre canaux de mise à jour, quatre manifestes,
quatre signatures — et un fichier **incapable de changer de langue** : un chef
français envoie son picasso à un co-chef allemand, qui lit du français pour
toujours. Coût de l'inverse : les quatre catalogues empaquetés ≈ 60 ko sur 268, et
**l'anglais est gratuit** puisque les clés SONT les phrases anglaises.

**401.** Cette tranche **câble le sélecteur de langue** (Français · English, depuis
`localeChoices`, retenu par machine, jamais dans le document) dans **À propos**, à
côté de la version et de la case de vérification au lancement. Aucun sélecteur
n'existe aujourd'hui : `setLocale` et `localeChoices` sont écrits et personne ne
les appelle. L'allemand et l'italien seront des **catalogues**, plus tard, sans
toucher à une ligne de code. La forme empaquetée attendra la **troisième** langue :
empaqueter un seul catalogue est de la machinerie pour une économie qui n'existe
pas.

## L'identité d'un document

**402.** **« Enregistrer sous… » disparaît de la table des commandes.** Il y
figurait, non câblé. Julien : *« from the app it is useless to have a save as that
keeps the same id »*. J'avais trouvé le danger concret pendant la session :
l'historique est indexé par `docId` et son offre de restauration se déclenche quand
le hash `base` de l'entrée la plus récente correspond au fichier ouvert — après un
« enregistrer sous », le fichier abandonné porte le même `docId`, donc l'ouvrir
plus tard peut proposer de restaurer un travail enregistré dans l'AUTRE fichier.
`PLATFORM.md` §3 dit déjà que le `docId` est « créé une fois, jamais régénéré » et
qu'un flux « dupliquer comme nouveau planning » est la seule façon légitime d'en
changer. Deux fichiers, deux identités.

**403.** Les trois cas réels, nommés par Julien, et ce que l'application en fait :

| Le cas | Qui le traite |
|---|---|
| le chef **copie le fichier sur son disque** (hors de l'app) : même identité dans deux fichiers | le garde-fou, à la première édition (405) |
| il veut **repartir du planning de l'an dernier** et en faire celui de cette année | **« Éditer une copie… »** (404) |
| il veut **un nouveau planning** réutilisant les réglages d'un ancien | **« Nouveau picasso… »** (406) |

**404.** **« Éditer une copie… »** (ce que « Enregistrer sous… » aurait dû être) :
copie **tout** — activités comprises, c'est le planning de l'an dernier qu'on
vient éditer —, frappe un **nouveau `docId`**, **jette `collab`**, choisit un
fichier et **cette fenêtre passe dessus**. Entre en **Édition immédiatement** :
cette fenêtre vient de créer le document, il y a trente secondes. Son dialogue :
**titre** pré-rempli par `copyTitle` (« Camp 2026 (copie) »), **date de début**
pré-remplie par l'ancienne (l'effacer est un choix), et une case **« vider les
activités »** décochée. Si le document courant a des modifications non
enregistrées, la question vient d'abord : **Enregistrer / Continuer sans
enregistrer / Annuler**, sautée quand rien n'est en attente.

**405.** **Le garde-fou devient une question d'identité.** Il demandait
« modifier ce fichier / modifier une copie / annuler » ; il demande maintenant
*« ce planning a-t-il déjà été modifié ici ? »*, avec **trois branches** :

> **[ Continuer ce planning ]** — modifier le planning tel qu'il est, en gardant son historique.
> **[ C'est un nouveau planning ]** — ce fichier devient un planning distinct, à partir du contenu actuel. **En enregistrant, vous remplacerez ce fichier.** (+ un champ **titre**, pré-rempli par `copyTitle`)
> **[ En faire une copie ]** — garder ce fichier intact et travailler dans un nouveau fichier, que vous choisirez en enregistrant.
> **[ Annuler ]**

**Le déclencheur ne change pas** : jamais modifié sur cette machine, ou plus
modifié depuis 21 jours (`needsGate`). Un seul dialogue dans les deux cas — j'avais
proposé d'en faire deux (un pour l'inconnu, un plus doux pour le fichier
périmé mais connu) et Julien a préféré un seul. En deçà de trois semaines, aucune
question, comme aujourd'hui.

**406.** **Risque assumé, nommé comme tel** : la branche « c'est un nouveau
planning » change l'identité **sur place**, et le prochain enregistrement
**remplace le fichier ouvert**. C'est sûr quand le fichier est déjà une copie
disque — le cas pour lequel Julien l'a demandée — et destructeur quand c'est
l'original du camp de l'an dernier. Atténuations, dans l'ordre : la conséquence est
écrite **dans la description du bouton qui la provoque**, « remplacerez » en gras ;
les deux autres branches disent ce qu'elles protègent ; **« En faire une copie »
existe à côté** pour exactement ce cas ; et rien n'est écrit sur le disque avant un
enregistrement explicite (le `picasso` n'autosauve jamais vers le fichier).

**407.** L'**historique de l'ancien `docId` est laissé tranquille** quand un
fichier est ré-identifié : ses entrées restent sous l'ancien identifiant (le
fichier original, où qu'il soit, les garde) et la nouvelle identité ouvre un
historique vide. Seul le chemin « modifier une copie » jetait l'historique de
l'original, et pour une raison qui ne vaut qu'à lui : là, les modifications
avaient été faites sous l'identifiant de l'original.

**408.** **Aucune identité frappée n'hérite des clés.** `collab` traverse le modèle
comme un `unknown` opaque, donc une copie naïve donnerait aux deux fichiers la même
salle et la même clé de lecture — deux plannings différents dans une seule salle,
un désordre qui n'apparaîtrait que des mois plus tard, quand la synchronisation
existera. « Nouveau picasso », « Éditer une copie » et la branche « c'est un
nouveau planning » **jettent `collab`** ; seul un « Enregistrer » ordinaire le
garde. Épinglé par un test : deux lignes qu'aucune passe au navigateur
n'attraperait jamais.

## Nouveau picasso

**409.** **« Nouveau picasso… »** : la question de l'enregistrement d'abord (404),
puis un dialogue — **titre** (« Planning sans titre », sélectionné pour que taper
remplace), **date de début** vide (les dates sont facultatives et un camp neuf les
a rarement arrêtées), **nombre de jours** pré-rempli par celui du planning courant
— puis le sélecteur de fichier, puis **cette fenêtre devient le nouveau planning**.
Le lien avec le fichier courant est rompu : c'est ce que fait déjà
`writeUpdatedFileAs(html, doc, { keepHandle: true })`, qui choisit un fichier et
**garde son descripteur**, que tous les enregistrements suivants réécrivent.

**410.** **Ce qui passe de l'ancien planning au nouveau.** Les cases d'import sont
**décochées par défaut** : « nouveau » veut dire vierge, sauf demande.

| Toujours | Par case à cocher (décochée) | Jamais |
|---|---|---|
| papier et réglages d'impression, champs d'en-tête et de pied | catégories (préfixes et numérotation comprises) | activités |
| affichage : heures de la grille, résolution, largeur d'axe, hauteur de ligne, format de date, fond | personnes (responsables) | valeurs des champs (jour, piste, planning) |
| la place des blocs à l'écran et sur le papier | teams | notes |
| | définitions des champs (jour, piste, planning) | historique, et `collab` |
| | pistes — noms, largeurs, état masqué | |

**411.** **Les entités importées gardent leurs identifiants.** La catégorie « Jeu »
est alors littéralement la même entité dans les deux documents. Cela ne coûte rien
aujourd'hui et c'est ce dont une future fusion — et une bibliothèque d'activités
partagée entre camps — aura besoin pour les apparier sans deviner d'après les noms.

**412.** **Sur un navigateur sans sélecteur d'enregistrement** (Firefox, Safari) :
on continue quand même. L'écran devient le nouveau planning, le fichier part dans
les Téléchargements, et le message dit « nous recommandons un navigateur Chromium
pour une meilleure gestion des fichiers [en savoir plus] ». Julien ne veut pas
imposer un navigateur. J'avais recommandé de refuser et d'expliquer ; le risque
retenu est que chaque enregistrement y produise un fichier de plus — mais c'est
**déjà** le comportement de tout enregistrement sur ces navigateurs, donc cette
tranche n'ajoute aucun danger, elle en hérite un.

**413.** **Pas de « créer dans un nouvel onglet ».** Demandé, puis retiré quand le
fait a été dit : pour ouvrir un onglet il faudrait construire le fichier en mémoire
et l'ouvrir en `blob:` ; un document `blob:` né d'une page `file://` a une
**origine opaque**, où `showSaveFilePicker` n'existe pas — cet onglet pourrait être
lu et **jamais enregistré**. Un chef y taperait un après-midi sans aucun endroit où
le mettre.

**414.** « Version » et « restaurer » de l'inventaire Fichier sont **satisfaits par
`Historique…`**, déjà câblé. Les instantanés **nommés dans le fichier** (« avant la
réunion des chefs ») sont écartés : l'historique couvre déjà la peur pour laquelle
il a été inventé (perdre un après-midi), et le besoin d'envoyer un état précis à
quelqu'un est servi par « Éditer une copie ».

**415.** Créer ou copier un planning pendant que l'**aperçu** est ouvert le ferme
d'abord.

## Le ruban, après

**416.** **Fichier** (4) : *Nouveau picasso…* · **Enregistrer** (le gros bouton) ·
*Éditer une copie…* · *Historique…*.
**Aide** (4) : **Aide** (le gros bouton, désormais vivant) · *Mettre à jour…* ·
*Raccourcis* · *À propos*.
« Mettre à jour » est dans **Aide** et non dans Fichier (ce que disait la note 323
de la tranche ruban, donc renversé) : toutes les commandes de Fichier agissent sur
le **planning**, celle-ci agit sur le **programme**, et Aide est l'endroit où l'on
va demander quelle version on fait tourner. Accessoirement, Aide cesse d'être le
groupe qui se replie le premier faute de contenu.

**417.** **Le bouton Aide devient vivant** et ouvre le site dans un nouvel onglet
(le motif de `about.ts` : nouvel onglet, sans `opener`, sans `referrer`). Le site
publié par cette tranche est un **squelette** : `aide/` avec la table des
raccourcis **générée** depuis la table des commandes (la même que lit la feuille de
raccourcis de l'application, donc elle ne peut pas dériver), un chapitre
« navigateurs » vers lequel pointe le `[en savoir plus]` de la décision 412, et
`changelog.html`. La vraie présentation du projet — démo, documentation, onglet
téléchargement, exemples — viendra plus tard, dixit Julien.

## La fabrique

**418.** Ce que cette tranche construit du pipeline de `RELEASING.md`, et ce
qu'elle laisse : `scripts/keygen.mjs` (une fois, par Julien) ; `scripts/release.mjs`
(construit, hache, signe, assemble le site dans une copie de travail de
`gh-pages`, **et s'arrête** — Julien lit le `git diff` et pousse : un script qui
publie tout seul est un script qui publie une erreur) ; le **shell-gate comme
TEST** dans `npm test` plutôt qu'un script de 470 lignes (la propriété
d'aller-retour : un document réinjecté revient identique, aucun `</script>`
littéral hors du bloc, `#picasso-doc` présent — `build.mjs` vérifie déjà le
dernier point) ; la clé publique de Picasso épinglée par un test ;
`docs/RELEASING.md` réécrit de « ce qu'il reste à construire » en « comment
publier », avec la raison CORS et la règle de la décision 390 écrites dedans.
Laissés dehors : la compression du shell (268 ko), un `sign-payload.mjs` séparé
(fondu dans `release.mjs`), toute CI (la clé ne touche jamais un runner).

**419.** **La tranche se termine par une vraie publication.** Un pipeline qui n'a
jamais tourné est une hypothèse. Donc : clé générée, `0.10.0` signé et publié, et
le test qui compte — **ouvrir un build `0.9.0` depuis un fichier sur le disque,
voir la notice, cliquer Mettre à jour, et se retrouver en `0.10.0` avec le planning
intact**, vérifié **depuis le canal publié** et non depuis un build local (c'est la
règle de `RELEASING.md` elle-même). Que `0.10.0` soit publiquement téléchargeable
n'est pas un risque : le fichier marche, et il dit `0.10.0`.

**420.** Les trois gestes que Julien seul peut faire — rendre le dépôt public et
créer la branche orpheline, activer Pages, générer la clé — sont le **ticket 01**,
« ce ticket est pour Julien », avec le tutoriel pas à pas dans
`tuto-julien.md` (supprimé le 2026-12-13, une fois les trois gestes faits : il
portait un chemin local, et ce qui lui survit est dans `docs/RELEASING.md`).
Seul le **dernier** ticket en dépend : tout le reste, jusqu'à
« le manifeste est signé et vérifié, localement », n'en a pas besoin. Les agents
prennent le 02 tout de suite.

## Les coutures

**421.** **Une seule couture pure nouvelle**, et deux harnais de test :
`model/seed.ts` — `newPlanningFrom(doc, { title, startDate, dayCount, keep })` et
son équivalent pour la copie : toute la table de la décision 410 comme **une
fonction sur des données**. C'est la seule chose ici qui peut être fausse d'une
façon que relire le code ne rattrape pas. Les harnais : l'aller-retour du shell, et
le manifeste (signer avec une paire jetable et vérifier ; un payload altéré, une
rétrogradation et un mauvais `app` sont refusés ; la clé publique embarquée
correspond à une signature connue). Les dialogues, le sélecteur, le rechargement et
les notices sont du travail de coquille, jugés au navigateur comme toujours — plus
la seule vraie course de bout en bout de la décision 419.

## Décidé maintenant, construit plus tard

| Quoi | Pourquoi pas maintenant |
|---|---|
| la **synchronisation en direct** (`DocShape`, `SyncHost`, présence, partage, relais, crible de convergence) | sa propre tranche, la plus grosse qui reste (384) |
| **fusionner deux fichiers divergents** | abandonné de la feuille de route, machinerie gardée dormante (385) |
| les catalogues **allemand** et **italien** | des données, aucun code, une fois les traductions écrites (401) |
| la forme **`PackedCatalogs`** | à la troisième langue (401) |
| le **mode hors ligne** et son interrupteur | pas de raison encore (394) |
| les **instantanés nommés dans le fichier** | l'historique et « Éditer une copie » couvrent les deux peurs (414) |
| le **vrai site** (présentation, démo, documentation, téléchargement, exemples) | le squelette suffit à rendre Aide vivant (417) |
| la **compression du shell** | 268 ko (418) |
| une **réponse durable à l'impression en noir et blanc** | héritée de la tranche impression |

## Après coup

**422.** **La signature de release passe de P-256 à ECDSA P-384 / SHA-384**
(2026-12-06, demande de Julien après l'avis de la NSA du 2026-12-02). Ce que
dit cet avis, vérifié : P-256 ne figure sur aucune de ses listes approuvées, et
pour ECDSA il ne reste que **P-384 et P-521** ; la cible réelle est ML-DSA /
ML-KEM (post-quantique), et aucun organisme n'a déclaré P-256 cassé — Schneier
rapporte l'avoir entendu, de seconde main. Pourquoi P-384 et pas mieux : un
picasso vérifie sa propre mise à jour **depuis `file://`, sans dépendance**, donc
ce qui est disponible est exactement ce que WebCrypto implémente. ML-DSA : aucun
navigateur. Ed25519 : tous les navigateurs depuis Chrome 137 (mai 2025), mais le
même avis l'omet, donc il n'achète rien. Reste P-384, universel depuis la
première version de WebCrypto. Conséquences :

- **La clé embarquée de Bento disparaît** au lieu d'être remplacée : avec la
  courbe qui bouge elle ne s'importait plus de toute façon, et une clé qui ne
  s'importe pas échoue avec un message sur les JWK au lieu d'un message sur la
  confiance. Un build sans `publicKeyJwk` dans `configureApp()` **ne vérifie
  plus rien et le dit** — c'est un test du kernel. Le danger que `CLAUDE.md`
  signale depuis la reprise est donc levé : plus aucun fichier Picasso ne peut
  accepter un manifeste signé par Bento.
- **L'empreinte du shell reste en SHA-256** : épinglage de contenu, couvert par
  la signature, collisions non en cause. Changer le champ casserait le format
  pour rien.
- **Non touché : `kernel/src/sync/online.ts`**, qui signe la capacité
  d'écriture de la collaboration avec ECDSA P-256. C'est un autre système, pas
  encore branché, et son choix de courbe appartient à la section « Avant de
  brancher » de `docs/collab-design.md`.
- Le changement est une **release comme une autre** le jour où ML-DSA arrive :
  le shell neuf porte la nouvelle vérification. C'est exactement pourquoi
  l'ancienne URL de manifeste doit répondre pour toujours (décision 390).
