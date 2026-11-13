// SPDX-License-Identifier: MIT
// The first row of the shell: who this planning is and what state it is in.
// The title typed in place, the Lecture ⇄ Édition slider, the saved state in
// two words, Annuler / Rétablir, Enregistrer and a dead Imprimer (notes 289).
//
// A renderer: it is told a state and calls back what a leader asked for. It
// holds the title's typing session — an input open over the title, written on
// Enter or a click away, abandoned by Escape — and nothing about the document.

import { t } from '../i18n.ts'
import type { StepLabel } from '../steps.ts'
import { el } from './dom.ts'
import { icon } from './icons.ts'

export interface BarState {
  title: string
  editing: boolean
  dirty: boolean
  /** This browser holds a copy of the unsaved work. */
  backedUp: boolean
  undo: StepLabel | null
  redo: StepLabel | null
}

export interface BarHost {
  /** The title typed; the store refuses an empty one. */
  rename(title: string): void
  setMode(editing: boolean): void
  undo(): void
  redo(): void
  save(): void
}

export interface Bar {
  node: HTMLElement
  /** The one status line, until the message area replaces it. */
  status: HTMLElement
  update(state: BarState): void
  /** A save is in flight: the button waits, the keyboard path does not. */
  setSaving(saving: boolean): void
  /** The slider is frozen — while a recovery is on offer, the mode is not
   *  the leader's to choose. */
  lockMode(locked: boolean): void
}

const step = (label: StepLabel): string => t(label.key, label.n === undefined ? {} : { n: String(label.n) })

export function createBar(host: BarHost, options: { inPlace: boolean }): Bar {
  const node = el('div', 'picasso-bar')

  // ── the title, typed where it stands ──
  const title = el('h1', 'picasso-title')
  const field = document.createElement('input')
  field.className = 'picasso-title-input'
  field.type = 'text'
  field.autocomplete = 'off'
  field.ariaLabel = t('Title of the planning')
  field.hidden = true
  let typing = false
  let current = ''
  let editing = false
  const stopTyping = (): void => { typing = false; field.hidden = true; title.hidden = false }
  const startTyping = (): void => {
    if (!editing || typing) return
    typing = true
    field.value = current
    title.hidden = true
    field.hidden = false
    field.focus()
    field.select()
  }
  const finish = (write: boolean): void => {
    if (!typing) return
    const value = field.value
    stopTyping()
    if (write && value.trim() !== '' && value.trim() !== current) host.rename(value)
  }
  title.addEventListener('click', startTyping)
  title.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); startTyping() }
  })
  field.addEventListener('keydown', (event) => {
    // the title's keys, and ONLY the title's: nothing typed here reaches the
    // board's keymap
    event.stopPropagation()
    if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); finish(true) }
    else if (event.key === 'Escape') { event.preventDefault(); finish(false) }
  })
  field.addEventListener('blur', () => { finish(true) })
  const heading = el('div', 'picasso-title-holder')
  heading.append(title, field)

  // ── the mode slider: both words always legible, the current one lit ──
  const mode = el('button', 'picasso-mode') as HTMLButtonElement
  mode.type = 'button'
  mode.setAttribute('role', 'switch')
  const reading = el('span', 'picasso-mode-word', t('Reading'))
  const writing = el('span', 'picasso-mode-word', t('Editing'))
  const slider = el('span', 'picasso-mode-slider')
  slider.append(el('span', 'picasso-mode-thumb'))
  mode.append(reading, slider, writing)
  mode.addEventListener('click', () => { host.setMode(!editing) })

  // ── the saved state, in two words and a dot ──
  const saved = el('span', 'picasso-saved')
  const dot = el('span', 'picasso-saved-dot')
  dot.setAttribute('aria-hidden', 'true')
  const word = el('span', 'picasso-saved-word')
  saved.append(dot, word)

  // ── Annuler / Rétablir ──
  const tool = (glyph: 'undo' | 'redo', onClick: () => void): HTMLButtonElement => {
    const button = el('button', 'picasso-tool') as HTMLButtonElement
    button.type = 'button'
    button.append(icon(glyph))
    button.addEventListener('click', onClick)
    return button
  }
  const undo = tool('undo', () => { host.undo() })
  const redo = tool('redo', () => { host.redo() })

  // ── Enregistrer, and Imprimer which is not built ──
  // The label tells the truth about what this browser can do. Rewriting the
  // open file needs the File System Access API, which Firefox and every
  // browser on iOS lack — promising "Save" there and quietly producing a copy
  // in Downloads is how someone loses an afternoon's work believing it was
  // written back (kernel/src/save.ts says the same, at length).
  const save = el('button', 'picasso-save', options.inPlace ? t('Save') : t('Download a copy')) as HTMLButtonElement
  save.type = 'button'
  save.title = options.inPlace
    ? t('Rewrites this file on disk')
    : t('This browser cannot rewrite the file, so saving downloads a copy')
  save.addEventListener('click', () => { host.save() })
  const print = el('button', 'picasso-print') as HTMLButtonElement
  print.type = 'button'
  print.append(icon('print'), el('span', 'picasso-cmd-label', t('Print')))
  print.disabled = true
  print.title = `${t('Print')} — ${t('Not available yet')}`

  const status = el('p', 'picasso-status')
  // Announced politely: the reader's attention is on the planning, and a save
  // outcome should reach a screen reader without stealing focus from it.
  status.setAttribute('role', 'status')

  node.append(heading, mode, saved, el('span', 'picasso-bar-gap'), undo, redo, save, print, status)

  let saving = false
  let locked = false

  return {
    node,
    status,
    update(state) {
      editing = state.editing
      current = state.title
      if (!typing) title.textContent = state.title
      title.tabIndex = editing ? 0 : -1
      title.classList.toggle('picasso-title-editable', editing)
      title.title = editing ? t('Click to rename the planning') : ''
      mode.setAttribute('aria-checked', String(editing))
      mode.title = editing
        ? t('Back to reading, where nothing can be changed')
        : t('Switch to edit mode to change this planning')
      node.classList.toggle('picasso-bar-editing', editing)
      saved.classList.toggle('picasso-saved-unsaved', state.dirty)
      word.textContent = state.dirty ? t('Unsaved') : t('Saved')
      saved.title = state.dirty
        ? state.backedUp ? t('Unsaved changes — backed up in this browser') : t('Unsaved changes')
        : t('Everything is in the file')
      undo.disabled = state.undo === null
      redo.disabled = state.redo === null
      undo.title = undo.ariaLabel = state.undo === null ? `${t('Undo')} — ${t('nothing to undo')}` : `${t('Undo')} — ${step(state.undo)}`
      redo.title = redo.ariaLabel = state.redo === null ? `${t('Redo')} — ${t('nothing to redo')}` : `${t('Redo')} — ${step(state.redo)}`
      mode.disabled = locked
    },
    setSaving(next) { saving = next; save.disabled = saving },
    lockMode(next) { locked = next; mode.disabled = next },
  }
}
