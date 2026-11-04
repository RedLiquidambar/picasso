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
  'Close': 'Fermer',
  'Remove': 'Retirer',
  'Add…': 'Ajouter…',
  'Header cell': 'Cellule d’en-tête',
  'Switch to light mode': 'Passer en mode clair',
  'Switch to dark mode': 'Passer en mode sombre',
  'Zoom': 'Zoom',
  '{n} characters': '{n} caractères',
  'Column width: {n} characters': 'Largeur de colonne : {n} caractères',
  'Time per row': 'Durée d’une ligne',
  'Row height': 'Hauteur de ligne',
  'Column width': 'Largeur de la piste',
  'Time column width': 'Largeur des heures',
  'Add a Day row': 'Ajouter un champ journalier',
  'Add a Track row': 'Ajouter un champ de piste',
  'Rename': 'Renommer',
  'Date format': 'Format de date',
  'Hidden this day: {names}': 'Masquée ce jour : {names}',
  'Tracks shown on this day': 'Pistes affichées ce jour',
  'Hide on every day': 'Masquer sur tous les jours',
  'Show on every day': 'Afficher sur tous les jours',
  'Numeric date': 'Date numérique',
  'Weekday and date': 'Jour et date',
  'Day number': 'Numéro du jour',
  'Weekday': 'Jour de la semaine',
  'Edit columns…': 'Modifier les pistes',
  'Columns': 'Pistes',
  'The last column cannot be removed.': 'La dernière piste ne peut pas être retirée.',
  'Add a column': 'Ajouter une piste',
  'Remove the column': 'Retirer la piste',
  'Move the column up': 'Monter la piste',
  'Move the column down': 'Descendre la piste',
  'OK': 'OK',
  'Remove the column?': 'Retirer la piste ?',
  'This column holds 1 activity, which goes with it.': 'Cette piste contient 1 activité, qui disparaîtra avec elle.',
  'This column holds {n} activities, which go with it.': 'Cette piste contient {n} activités, qui disparaîtront avec elle.',
  'Add': 'Ajouter',
  '(unnamed)': '(sans nom)',
  'Restrict values': 'Restreindre les valeurs',
  'Teams': 'Équipes/groupes',
  'Free text': 'Texte libre',
  'A responsible': 'Un responsable',
  'A team': 'Une équipe',
  'Move up': 'Monter',
  'Move down': 'Descendre',
  'New row': 'Nouvelle ligne',
  'Title': 'Titre',
  'Kind': 'Type',
  'Create': 'Créer',
  'Change the type?': 'Changer le type ?',
  'This change will delete {n} values.': 'Ce changement supprimera {n} valeurs.',
  'This change will delete 1 value.': 'Ce changement supprimera 1 valeur.',
  'Change': 'Changer',
  'Delete the row “{name}”?': 'Supprimer la ligne « {name} » ?',
  'min': 'min',
  'pt': 'pt',
  'characters': 'caractères',
  'Zoom in': 'Agrandir',
  'Zoom out': 'Réduire',
  'History': 'Historique',
  'Erase history and personal data from this computer': 'Effacer l’historique et les données personnelles de cet ordinateur',
  'Deletes every saved version and unsaved-work backup of this planning kept in this browser. The planning file itself is not touched.':
    'Supprime toutes les versions et sauvegardes de travail non enregistré de ce planning conservées dans ce navigateur. Le fichier du planning n’est pas touché.',
  'No history yet. It is kept on this computer only, never in the file.':
    'Pas encore d’historique. Il est conservé sur cet ordinateur seulement, jamais dans le fichier.',
  'Erase history and personal data?': 'Effacer l’historique et les données personnelles ?',
  'This deletes every saved version and unsaved-work backup of this planning from this computer, including the names of people in past versions. The planning file itself is not touched. This cannot be undone.':
    'Cela supprime de cet ordinateur toutes les versions et sauvegardes de travail non enregistré de ce planning, y compris les noms des personnes figurant dans les versions passées. Le fichier du planning n’est pas touché. Cette action est irréversible.',
  'Cancel': 'Annuler',
  'Erase': 'Effacer',
  'Restore': 'Restaurer',
  'Discard': 'Écarter',

  'Edit…': 'Éditer…',
  'Category': 'Catégorie', 'Responsible': 'Responsable', 'Team': 'Équipe',
  'No category': 'Aucune catégorie', 'No responsible': 'Aucun responsable', 'No team': 'Aucune équipe',
  'Cut': 'Couper', 'Copy selection': 'Copier', 'Paste': 'Coller',
  'Extend to whole day': 'Étendre à toute la journée',
  'Contract in track': 'Contracter dans la piste',
  'Delete': 'Supprimer',
  'New activity here': 'Nouvelle activité ici',
  'Help': 'Aide',

  'Save': 'Enregistrer',
  'Download a copy': 'Télécharger une copie',
  'Rewrites this file on disk': 'Réécrit ce fichier sur le disque',
  'This browser cannot rewrite the file, so saving downloads a copy':
    'Ce navigateur ne peut pas réécrire le fichier : l’enregistrement télécharge une copie',
  'Saving…': 'Enregistrement…',
  'Saved': 'Enregistré',
  'Name': 'Nom',
  'Edit {what}': 'Modifier : {what}',
  'no result': 'aucun résultat',
  'no responsible': 'aucun responsable',
  'no category': 'aucune catégorie',
  'no team': 'aucune équipe',
  'create “{name}”': 'créer « {name} »',
  'Copy sent to your downloads': 'Copie envoyée dans vos téléchargements',
  'Save cancelled — nothing was written': 'Enregistrement annulé — rien n’a été écrit',
  'Could not save: {error}': 'Impossible d’enregistrer : {error}',

  'This picasso cannot be opened': 'Ce picasso ne peut pas être ouvert',
  'The file was edited by hand, or written by another program. Nothing on disk has been changed.':
    'Le fichier a été modifié à la main, ou écrit par un autre programme. Rien n’a été changé sur le disque.',
}
