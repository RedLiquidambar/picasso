// SPDX-License-Identifier: MIT
// The French catalog. Keys are the English source strings, exactly as passed
// to t() — that is the kernel's i18n contract (CLAUDE.md), and it keeps the
// code readable to someone who doesn't speak French while the app speaks it.
//
// The interface language NEVER enters the document format (docs/PLATFORM.md
// §3): this translates what is shown, never what is saved.

export const FR: Record<string, string> = {
  'Untitled planning': 'Planning sans titre',

  '{n} day': '{n} jour',
  '{n} days': '{n} jours',
  '{n} track': '{n} track',
  '{n} tracks': '{n} tracks',
  '{n} activity': '{n} activité',
  '{n} activities': '{n} activités',

  'Save': 'Enregistrer',
  'Saving arrives in the next step': 'L’enregistrement arrive à l’étape suivante',

  'This picasso cannot be opened': 'Ce picasso ne peut pas être ouvert',
  'The file was edited by hand, or written by another program. Nothing on disk has been changed.':
    'Le fichier a été modifié à la main, ou écrit par un autre programme. Rien n’a été changé sur le disque.',
}
