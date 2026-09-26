// SPDX-License-Identifier: MIT
// The French catalog. Keys are the English source strings, exactly as passed
// to t() — that is the kernel's i18n contract (CLAUDE.md), and it keeps the
// code readable to someone who doesn't speak French while the app speaks it.
//
// The interface language NEVER enters the document format (docs/PLATFORM.md
// §3): this translates what is shown, never what is saved.

export const FR: Record<string, string> = {
  'Untitled planning': 'Planning sans titre',

  'Day {n}': 'Jour {n}',
  'Monday': 'Lundi', 'Tuesday': 'Mardi', 'Wednesday': 'Mercredi', 'Thursday': 'Jeudi',
  'Friday': 'Vendredi', 'Saturday': 'Samedi', 'Sunday': 'Dimanche',
  'January': 'janvier', 'February': 'février', 'March': 'mars', 'April': 'avril', 'May': 'mai',
  'June': 'juin', 'July': 'juillet', 'August': 'août', 'September': 'septembre',
  'October': 'octobre', 'November': 'novembre', 'December': 'décembre',

  'Legend': 'Légende',
  'Responsibles': 'Responsables',
  'About this camp': 'Le camp',

  'Save': 'Enregistrer',
  'Download a copy': 'Télécharger une copie',
  'Rewrites this file on disk': 'Réécrit ce fichier sur le disque',
  'This browser cannot rewrite the file, so saving downloads a copy':
    'Ce navigateur ne peut pas réécrire le fichier : l’enregistrement télécharge une copie',
  'Saving…': 'Enregistrement…',
  'Saved': 'Enregistré',
  'Copy sent to your downloads': 'Copie envoyée dans vos téléchargements',
  'Save cancelled — nothing was written': 'Enregistrement annulé — rien n’a été écrit',
  'Could not save: {error}': 'Impossible d’enregistrer : {error}',

  'This picasso cannot be opened': 'Ce picasso ne peut pas être ouvert',
  'The file was edited by hand, or written by another program. Nothing on disk has been changed.':
    'Le fichier a été modifié à la main, ou écrit par un autre programme. Rien n’a été changé sur le disque.',
}
