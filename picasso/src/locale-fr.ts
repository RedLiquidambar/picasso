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

  'This planning has no days yet.': 'Ce planning n’a encore aucun jour.',
  'One activity falls outside the board’s hours and is not fully shown:':
    'Une activité dépasse les heures du picasso et n’est pas affichée en entier :',
  '{n} activities fall outside the board’s hours and are not fully shown:':
    '{n} activités dépassent les heures du picasso et ne sont pas affichées en entier :',
  '{day} shows no timeline, so nothing on it is visible.':
    '{day} n’affiche aucune ligne de temps : rien n’y est visible.',

  'Legend': 'Légende',
  'Responsibles': 'Responsables',
  'About this camp': 'Le camp',

  'Edit mode': 'Mode édition',
  'Switch to edit mode to change this planning':
    'Passer en mode édition pour modifier ce planning',
  'Back to reading, where nothing can be changed':
    'Revenir à la lecture, où rien ne peut être modifié',

  'All day': 'Toute la journée',
  'Copy': 'Copie',
  '{n} activities': '{n} activités',
  'Unsaved changes': 'Modifications non enregistrées',
  'Unsaved changes — backed up in this browser':
    'Modifications non enregistrées — copie conservée dans ce navigateur',
  'Unsaved changes from {time} were recovered':
    'Des modifications non enregistrées du {time} ont été retrouvées',
  'This file was changed elsewhere since your last session — your earlier work is in the history':
    'Ce fichier a été modifié ailleurs depuis votre dernière session — votre travail précédent est dans l’historique',
  'Dismiss': 'Fermer',
  'Restore': 'Restaurer',
  'Discard': 'Écarter',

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
