// SPDX-License-Identifier: MIT
// The app's own modal dialogs: a shell of its look, put on the page and taken
// off again once closed, and the two-button question built on it.

import { t } from '../i18n.ts'
import { el } from './dom.ts'

export interface Dialogs {
  /** A dialog of the app's own look, to be filled and then `showDialog`ed. */
  newDialog(className: string): HTMLDialogElement
  /** Put a dialog on the page, modal, and take it off again once it closes. */
  showDialog(dialog: HTMLDialogElement): void
  /** A modal question with two buttons. */
  ask(title: string, text: string, yes: string, onYes: () => void): void
}

/** The dialogs of one planning view, which is where they are mounted. */
export function createDialogs(host: HTMLElement): Dialogs {
  function newDialog(className: string): HTMLDialogElement {
    const dialog = document.createElement('dialog')
    dialog.className = `picasso-dialog ${className}`.trim()
    return dialog
  }

  function showDialog(dialog: HTMLDialogElement): void {
    dialog.addEventListener('close', () => { dialog.remove() })
    host.append(dialog)
    dialog.showModal()
  }

  function ask(title: string, text: string, yes: string, onYes: () => void): void {
    const dialog = newDialog('')
    dialog.append(el('h2', 'picasso-dialog-title', title))
    if (text !== '') dialog.append(el('p', 'picasso-dialog-text', text))
    const cancel = document.createElement('button')
    cancel.textContent = t('Cancel')
    const confirm = document.createElement('button')
    confirm.textContent = yes
    const actions = el('div', 'picasso-dialog-actions')
    actions.append(cancel, confirm)
    dialog.append(actions)
    cancel.addEventListener('click', () => { dialog.close() })
    confirm.addEventListener('click', () => { dialog.close(); onYes() })
    showDialog(dialog)
  }

  return { newDialog, showDialog, ask }
}
