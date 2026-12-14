# Sécurité de Picasso, sans détour

*Comment la collaboration en direct est chiffrée, ce que le relais peut et
ne peut pas voir, comment les clés naissent et meurent. Le mécanisme décrit
ici est celui de Bento, repris tel quel dans `kernel/` et
`server/sync-worker/` — rien n'a été modifié, donc tout ce qui suit est
déjà vrai du code présent dans ce dépôt, même si `picasso/` (l'application
qui l'utilisera) n'existe pas encore.*

## Le modèle en une phrase

**Le fichier est la frontière de sécurité.** La collaboration en direct
est une couche optionnelle et chiffrée de bout en bout à côté de ce
fichier, et chaque copie sauvegardée s'ouvre seule, pour toujours, sans
rien savoir d'un serveur. Rien du planning ne touche jamais le réseau en
clair. *(Renversé le 2026-12-15 : ouvrir un picasso contacte le relais, chiffré
et en présence seule — voir « La salle dérivée du fichier » plus bas.)*

## Ce que le relais voit — et ne voit pas

Quand le partage est actif, les trames passent par un relais (un objet
durable Cloudflare par salle). Il est **aveugle par construction** : le
navigateur chiffre chaque trame en AES-GCM avant qu'elle ne parte, avec
une clé que le relais ne reçoit jamais.

**Le relais VOIT :**

- des trames de **texte chiffré uniquement** ;
- un hash de la clé de salle (le jeton de connexion) — prouve la
  possession sans la révéler ;
- des métadonnées réseau inévitables : horodatage, taille et nombre des
  trames, IP ;
- pour une salle à écriture signée, la clé publique d'écriture — publique
  par définition, déjà présente dans chaque copie du fichier.

**Le relais NE VOIT PAS :**

- le contenu du planning — activités, notes, tout est dans le texte
  chiffré ;
- le nom ou la présence d'un participant ;
- la clé de salle elle-même — créée dans le navigateur, jamais envoyée ;
- toute structure ou métadonnée du document — pas de titre, pas de nom de
  fichier sur le fil.

## La salle dérivée du fichier (2026-12-15, ticket 05 de `picasso-sync`)

Ce qui suit **remplace** le « cycle de vie des clés » ci-dessous pour Picasso : le
fichier ne porte plus de clé, et la clé n'est plus tirée au hasard à la création.

- La salle et sa clé sont deux SHA-256 du `docId` sous deux étiquettes
  (`picasso/src/sync/room.ts`). Deux postes qui ouvrent le même fichier tombent dans la
  même salle sans rien se dire ; deux fichiers n'en partagent jamais. Rien n'est écrit
  dans le fichier.
- **Le relais voit** un nom de salle (`d` + hachage : il ne remonte ni au `docId` ni à la
  clé), un jeton qui prouve la possession de la clé, l'adresse IP, l'heure, la taille et
  le nombre des trames — **dès l'ouverture, sans qu'on ait rien demandé**. Il ne voit
  ni le planning, ni un pseudonyme, ni le `docId`. Un test (`tests/sync-relay.test.ts`)
  échoue si le `docId` apparaît dans ce qui part autrement que haché.
- **Qui a le fichier a la clé** : le `docId` est le secret. Qui reçoit un picasso par
  courriel peut entrer dans sa salle. C'est le modèle, et la raison pour laquelle le
  picasso n'applique rien de ce qu'il entend avant l'accord de la personne.
- **Présence seule à l'ouverture** : seules les trames `hello`, `p`, `bye` passent, en
  entrée comme en sortie, jusqu'à l'acceptation. Les trames portent la version du format ;
  une trame d'une autre version est ignorée.
- L'hôte du relais est celui de Picasso (`PICASSO_RELAY_HOST`, un nom qui ne se résout
  pas tant que le relais n'est pas déployé), jamais celui de Bento.

## Cycle de vie des clés

**Les clés naissent dans le fichier, à sa création — jamais récupérées
depuis un serveur.** À la création d'un document, deux choses
indépendantes sont générées :

1. **Une clé symétrique AES-GCM** — la capacité de LECTURE. Vit dans
   `doc.collab.key`, dans le fichier, chaque copie la porte.
2. **Une paire de clés ECDSA P-256 séparée** — la capacité d'ÉCRITURE. La
   moitié publique voyage dans chaque copie ; la moitié privée
   uniquement dans les copies avec droit d'écriture. **P-256 ici, et toujours
   P-256 : ce n'est pas un oubli.** La signature de release est passée en P-384
   le 2026-12-13 (décision 422) ; ces clés-ci sont un autre système, pas encore
   branché, et leur courbe se décidera avec le reste — section « Avant de
   brancher » de [collab-design.md](collab-design.md).

Les deux sont générées par WebCrypto dans le navigateur. **Aucune ne quitte
jamais le fichier ou la machine.**

- **« Régénérer les clés » = révocation.** Crée une nouvelle salle et de
  nouvelles clés ; toute copie distribuée avant ne peut plus suivre la
  session en direct.
- **Posséder le fichier, c'est en être membre.** Toute personne à qui le
  fichier est donné peut lire la session en direct — c'est voulu, et
  assumé plus bas sous *Limites*.

### Le chiffrement par mot de passe est une couche séparée

Indépendamment de la collaboration, un document peut être **chiffré au
repos par mot de passe** : le bloc `#picasso-doc` porte une enveloppe
chiffrée (AES-GCM, clé dérivée du mot de passe via PBKDF2-SHA-256, 600 000
itérations — le chiffre OWASP actuel). Le mot de passe reste en mémoire
uniquement, pour que l'autosave et la mise à jour continuent d'écrire du
chiffré.

## Écritures signées — le lecture-seule que le relais fait respecter

Un problème subtil : si le lecture-seule n'était qu'un drapeau, ce serait
un mensonge — quiconque peut déchiffrer les trames possède la clé, et
posséder la clé permet aussi de chiffrer et d'envoyer. D'où la séparation
en deux capacités : la clé de contenu (lecture, tout le monde dans la
salle) et la paire de clés ECDSA (écriture). **Une copie lecture-seule est
simplement une copie avec écriture dont la clé privée a été retirée.** Le
nom de la salle s'engage sur la clé publique d'écriture, donc le relais
vérifie sans faire confiance au client qui la présente — pas de
« premier arrivé, premier servi » exploitable.

## Mode hors ligne — rien ne quitte cette machine

*(2026-12-15 : cet interrupteur n'est exposé par aucune interface de Picasso — décision 394 —
et l'ouverture d'un picasso contacte le relais.)* Un interrupteur côté visionneuse bloque toute sollicitation réseau :
vérification de mise à jour et transport du relais. La synchro entre
onglets d'un même appareil (BroadcastChannel) n'est pas du réseau et reste
active. Aucune télémétrie, aucun témoin d'utilisation, aucun appel
silencieux.

## Limites, dites franchement

- **La clé de salle est une capacité de lecture.** Quiconque reçoit le
  fichier peut lire la session en direct — c'est le modèle : le fichier
  *est* l'invitation.
- **Annuler pendant une collaboration en direct est basé sur des
  instantanés (dernier-écrivain-gagne)** : annuler peut défaire une
  modification concurrente d'un collaborateur sur la même propriété.
- **La synchro entre onglets d'un même appareil est coopérative**, pas
  imposée par le relais — même domaine de confiance.
- **Le relais voit des métadonnées** : horodatage, taille, nombre de
  trames, IP. Le chiffrement de bout en bout cache le *quoi*, pas le *que
  vous collaborez* ni approximativement *combien*.

## Lire le code

- `server/sync-worker/src/worker.js` — le relais complet (~300 lignes).
- `kernel/src/sync/online.ts` — chiffrement côté client, création des
  clés, signature des trames.
- [`collab-design.md`](collab-design.md) — le design complet.

## Signaler une vulnérabilité

Voir [`SECURITY.md`](../SECURITY.md) — pas d'issue publique pour un
problème de sécurité.
