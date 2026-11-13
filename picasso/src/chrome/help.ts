// SPDX-License-Identifier: MIT
// Aide's two live entries (ruban slice, ticket 10): the shortcut sheet, which
// is a projection of the command table and the keymap and so cannot be out of
// date, and À propos. Aide itself is a dead button in the table.

import { LICENCE, LINKS, VERSION } from '../about.ts'
import { commandGroups, shortcutSheet } from '../commands.ts'
import { t } from '../i18n.ts'
import { el } from './dom.ts'
import type { Dialogs } from './dialogs.ts'

export interface Help {
  shortcuts(): void
  about(): void
}

export function createHelp(dialogs: Dialogs): Help {
  function closing(dialog: HTMLDialogElement): HTMLElement {
    const close = document.createElement('button')
    close.type = 'button'
    close.textContent = t('Close')
    close.addEventListener('click', () => { dialog.close() })
    const actions = el('div', 'picasso-dialog-actions')
    actions.append(close)
    return actions
  }

  return {
    shortcuts() {
      const dialog = dialogs.newDialog('picasso-sheet-dialog')
      dialog.append(el('h2', 'picasso-dialog-title', t('Keyboard shortcuts')))
      const body = el('div', 'picasso-sheet')
      // the whole table, as in Édition: the sheet describes the app, not the mode
      for (const section of shortcutSheet(commandGroups({ mode: 'edit', selected: 1 }))) {
        body.append(el('h3', 'picasso-sheet-section', t(section.title)))
        const list = el('dl', 'picasso-sheet-rows')
        // two spellings of one action share a line
        const merged = new Map<string, string[]>()
        for (const row of section.rows) merged.set(row.label, [...(merged.get(row.label) ?? []), row.binding])
        for (const [label, bindings] of merged) list.append(el('dt', '', t(label)), el('dd', '', bindings.join('  /  ')))
        body.append(list)
      }
      dialog.append(body, closing(dialog))
      dialogs.showDialog(dialog)
    },

    about() {
      const dialog = dialogs.newDialog('picasso-about-dialog')
      dialog.append(el('h2', 'picasso-dialog-title', t('About Picasso')))
      const rows = el('dl', 'picasso-sheet-rows')
      rows.append(el('dt', '', t('Version')), el('dd', '', VERSION), el('dt', '', t('Licence')), el('dd', '', LICENCE))
      dialog.append(rows)
      const links = el('p', 'picasso-dialog-text')
      for (const link of LINKS) {
        const a = el('a', '', t(link.label)) as HTMLAnchorElement
        a.href = link.href
        a.target = '_blank'
        a.rel = 'noopener noreferrer'
        links.append(a, document.createTextNode(' '))
      }
      dialog.append(links, closing(dialog))
      dialogs.showDialog(dialog)
    },
  }
}
