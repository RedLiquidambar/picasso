// SPDX-License-Identifier: MIT
// Aide's three dialogs (ruban slice, ticket 10): the shortcut sheet, which is
// a projection of the command table and the keymap and so cannot be out of
// date, the language picker, and À propos. The Aide button beside them is not
// a dialog at all — it opens the published site in a new tab, from `main.ts`
// (ticket 09).
//
// À propos is where the app says what it is: its version and whether it looks
// for a newer one when a file opens. The language has a button and a dialog of
// its OWN, because someone changing it went looking for it under its own name
// and not under À propos (DECISIONS 2026-12-13, « Trois corrections »). All
// of them are facts about the program and about THIS machine, so none of them
// is written into a planning (docs/PLATFORM.md §3).

import { autoCheckEnabled, setAutoCheck } from '../../../kernel/src/update.ts'
import { LICENCE, LINKS, NETWORK_NOTICE, VERSION, languageRows } from '../about.ts'
import { commandGroups, shortcutSheet } from '../commands.ts'
import { locale, localeChoices, setLocale, t } from '../i18n.ts'
import { el } from './dom.ts'
import type { Dialogs } from './dialogs.ts'

export interface Help {
  shortcuts(): void
  /** The interface's language, on its own. */
  language(): void
  about(): void
}

export interface HelpHost {
  /** The interface language changed: build every label again. The shell owns
   *  that, because it owns the rows the labels sit in. */
  relabel(): void
}

export function createHelp(dialogs: Dialogs, host: HelpHost): Help {
  function closing(dialog: HTMLDialogElement): HTMLElement {
    const close = document.createElement('button')
    close.type = 'button'
    close.textContent = t('Close')
    close.addEventListener('click', () => { dialog.close() })
    const actions = el('div', 'picasso-dialog-actions')
    actions.append(close)
    return actions
  }

  /** The language picker: one button per language this file carries, the one
   *  being read lit. A click switches the interface and brings the dialog
   *  back in the new language — it is itself written in the old one. */
  function picker(dialog: HTMLDialogElement, again: () => void): HTMLElement {
    // no label beside it: the dialog's title is the label, and a second
    // « Langue » under it says nothing twice
    const row = el('div', 'picasso-about-row')
    const group = el('div', 'picasso-segmented')
    group.setAttribute('role', 'group')
    group.setAttribute('aria-label', t('Language'))
    for (const language of languageRows(localeChoices(), locale())) {
      const button = el('button', 'picasso-segment', language.label) as HTMLButtonElement
      button.type = 'button'
      button.setAttribute('aria-pressed', String(language.active))
      button.classList.toggle('picasso-segment-on', language.active)
      button.addEventListener('click', () => {
        if (language.active) return
        setLocale(language.code)
        host.relabel()
        dialog.close()
        again()
      })
      group.append(button)
    }
    row.append(group)
    return row
  }

  /** « Vérifier les mises à jour à l'ouverture »: on by default, and off is
   *  remembered on this machine (`picasso-auto-check`). A check is a bare GET
   *  — no identifier, nothing about the planning — and it is what keeps a
   *  leader from printing from a build that is months old (notes 393). */
  function launchCheck(): HTMLElement {
    const row = el('label', 'picasso-about-check')
    const box = document.createElement('input')
    box.type = 'checkbox'
    box.checked = autoCheckEnabled()
    box.addEventListener('change', () => { setAutoCheck(box.checked) })
    row.append(box, el('span', '', t('Check for updates when a file opens')))
    return row
  }

  const help: Help = {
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

    language() {
      const dialog = dialogs.newDialog('picasso-language-dialog')
      dialog.append(el('h2', 'picasso-dialog-title', t('Interface language')))
      // what the choice does and does not reach: a planning carries nobody's
      // preferences (docs/PLATFORM.md §3)
      dialog.append(el('p', 'picasso-dialog-text', t('The choice stays on this computer and never enters the planning.')))
      dialog.append(picker(dialog, () => { help.language() }), closing(dialog))
      dialogs.showDialog(dialog)
    },

    about() {
      const dialog = dialogs.newDialog('picasso-about-dialog')
      dialog.append(el('h2', 'picasso-dialog-title', t('About Picasso')))
      const rows = el('dl', 'picasso-sheet-rows')
      rows.append(el('dt', '', t('Version')), el('dd', '', VERSION), el('dt', '', t('Licence')), el('dd', '', LICENCE))
      dialog.append(rows, launchCheck(), el('p', 'picasso-dialog-text', t(NETWORK_NOTICE)))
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

  return help
}
