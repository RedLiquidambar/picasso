// SPDX-License-Identifier: MIT
// The history's chrome: the floating panel of this planning's versions, and
// the two small dialogs — unsaved work left by another session, offered back
// or merely mentioned. No row of the page is spent on either. The rules — what is kept, thinned, restorable — are
// `history.ts`'s; this is what a leader sees of them.

import type { History, HistoryEntry } from '../history.ts'
import { t } from '../i18n.ts'
import type { EditorStore } from '../store.ts'
import { el } from './dom.ts'
import type { Dialogs } from './dialogs.ts'

export interface HistoryPanelDeps {
  store: EditorStore
  history: History
  ask: Dialogs['ask']
  newDialog: Dialogs['newDialog']
  showDialog: Dialogs['showDialog']
  /** The slider is frozen while a recovery is on offer. */
  lockMode(locked: boolean): void
  /** Edit mode was entered by a restore: remember it for this document. */
  modeChanged(): void
}

export interface HistoryPanel {
  /** The floating panel, to be put beside the board. */
  node: HTMLElement
  isOpen(): boolean
  toggle(): void
  /** The history changed: rebuild the list if it is showing. */
  refresh(): void
  /** The interface language changed (À propos): the panel's own label, and
   *  its rows if it is open. A closed panel is filled when it opens, so it
   *  comes back in the new language by itself. */
  relabel(): void
  /** True while a recovery is on offer: nothing is written then, because the
   *  offer IS the newest entry and the next write would replace it. */
  offered(): boolean
  showChangedElsewhere(): void
  showOffer(found: HistoryEntry): void
}

export function createHistoryPanel(deps: HistoryPanelDeps): HistoryPanel {
  const { store, history, ask, newDialog, showDialog } = deps
  let offered: HistoryEntry | null = null

  // The history, one button away: its panel opens beside the board rather than
  // over it, so a version can be read against the planning it would replace.
  const panel = el('aside', 'picasso-history')
  panel.hidden = true
  panel.setAttribute('aria-label', t('History'))

  function showPanel(open: boolean): void {
    panel.hidden = !open
    if (open) void fillPanel()
  }
  // The panel floats over the planning, so it must get out of the way as soon
  // as the pointer goes back to it. Only a mouse "leaves": a touch has no
  // hover, and there the cross is the way out.
  panel.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'mouse') showPanel(false)
  })

  /** The panel: this planning's versions, newest first, each with the moment
   *  it was made and a Restore, and below them the way out. Rebuilt whole —
   *  twenty rows at most — rather than patched. */
  async function fillPanel(): Promise<void> {
    const versions = await history.list()
    const list = el('ol', 'picasso-history-list')
    for (const version of versions) {
      const row = el('li', 'picasso-history-row')
      row.append(el('time', 'picasso-history-time', new Date(version.at).toLocaleString()))
      const restore = document.createElement('button')
      restore.textContent = t('Restore')
      // while a recovery is on offer the board is locked, and so is this
      restore.disabled = offered !== null
      restore.addEventListener('click', () => {
        // a version comes back as new, unsaved work, one step Ctrl+Z takes
        // back — in edit mode, as the banner's Restore does
        store.restoreDoc(history.take(version, store.doc))
        store.setMode('edit')
        deps.modeChanged()
      })
      row.append(restore)
      list.append(row)
    }
    const erase = document.createElement('button')
    erase.className = 'picasso-history-erase'
    erase.textContent = t('Erase history and personal data from this computer')
    erase.title = t('Deletes every saved version and unsaved-work backup of this planning kept in this browser. The planning file itself is not touched.')
    erase.addEventListener('click', confirmErase)
    const close = document.createElement('button')
    close.className = 'picasso-history-close'
    close.textContent = '×'
    close.setAttribute('aria-label', t('Close'))
    close.addEventListener('click', () => { showPanel(false) })
    const header = el('div', 'picasso-history-header')
    header.append(el('h2', 'picasso-history-title', t('History')), close)
    panel.replaceChildren(
      header,
      versions.length === 0
        ? el('p', 'picasso-history-empty', t('No history yet. It is kept on this computer only, never in the file.'))
        : list,
      erase,
    )
  }

  /** Erasing is not undoable and the history holds the names of real people,
   *  so it asks — in words that say what goes, where, and what stays. */
  function confirmErase(): void {
    ask(t('Erase history and personal data?'),
      t('This deletes every saved version and unsaved-work backup of this planning from this computer, including the names of people in past versions. The planning file itself is not touched. This cannot be undone.'),
      t('Erase'), () => { void history.erase() })
  }

  /** Unsaved work from an earlier session was left behind, and the file has
   *  been saved by someone else since. Nothing to choose — the work is in the
   *  history — so this is said once, in a small dialog with one button. It
   *  does not lock the board: the file on screen is the current one. */
  function showChangedElsewhere(): void {
    const dialog = newDialog('picasso-history-dialog')
    dialog.append(el('p', 'picasso-dialog-text',
      t('This file was changed elsewhere since your last session — your earlier work is in the history')))
    const dismiss = document.createElement('button')
    dismiss.textContent = t('Dismiss')
    dismiss.addEventListener('click', () => { dialog.close() })
    const actions = el('div', 'picasso-dialog-actions')
    actions.append(dismiss)
    dialog.append(actions)
    showDialog(dialog)
  }

  /** Work from an earlier session was found that started from exactly this
   *  file. The file stays on screen, read-only, until the reader chooses: an
   *  edit made meanwhile would be written over the offer by the next pause.
   *  The dialog is modal and has two buttons and no other way out — Escape
   *  does not close it — because the offer must be answered. */
  function showOffer(found: HistoryEntry): void {
    offered = found
    const before = store.mode
    store.setMode('show')
    deps.lockMode(true)
    const dialog = newDialog('picasso-history-dialog')
    dialog.setAttribute('role', 'alertdialog')
    dialog.addEventListener('cancel', (event) => { event.preventDefault() })
    dialog.append(el('p', 'picasso-dialog-text', t('Unsaved changes from {time} were recovered', {
      time: new Date(found.at).toLocaleString(),
    })))
    const restore = document.createElement('button')
    restore.textContent = t('Restore')
    const discard = document.createElement('button')
    discard.textContent = t('Discard')
    const actions = el('div', 'picasso-dialog-actions')
    actions.append(discard, restore)
    dialog.append(actions)
    const close = (): void => { dialog.close(); deps.lockMode(false); offered = null }
    restore.addEventListener('click', () => {
      const recovered = history.restore(found, store.doc)
      close()
      // Restoring is an edit: the recovered work lands unsaved, as one step
      // Ctrl+Z takes back, in edit mode whatever the file opened in.
      store.restoreDoc(recovered)
      store.setMode('edit')
      deps.modeChanged()
    })
    discard.addEventListener('click', () => {
      close()
      store.setMode(before)
      void history.discard(store.doc)
    })
    showDialog(dialog)
    restore.focus()
  }

  return {
    node: panel,
    isOpen: () => !panel.hidden,
    toggle: () => { showPanel(panel.hidden) },
    refresh: () => { if (!panel.hidden) void fillPanel() },
    relabel: () => { panel.setAttribute('aria-label', t('History')); if (!panel.hidden) void fillPanel() },
    offered: () => offered !== null,
    showChangedElsewhere,
    showOffer,
  }
}
