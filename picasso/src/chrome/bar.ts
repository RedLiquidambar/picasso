// SPDX-License-Identifier: MIT
// The first row of the shell: who this planning is and what state it is in.
// The title typed in place, the Lecture ⇄ Édition slider, the saved state in
// two words, then Annuler / Rétablir / Enregistrer / Imprimer as icons beside
// it (notes 289).
//
// A renderer: it is told a state and calls back what a leader asked for. It
// holds the title's typing session — an input open over the title, written on
// Enter or a click away, abandoned by Escape — and nothing about the document.

import { t } from '../i18n.ts'
import type { StepLabel } from '../steps.ts'
import type { RelayChip, SyncMark } from '../sync/status.ts'
import { peersBar } from '../sync/peer-badges.ts'
import type { PersonView } from '../sync/peers-on-board.ts'
import { el } from './dom.ts'
import { icon } from './icons.ts'
import type { GlyphName } from './glyphs.ts'

export interface BarState {
  title: string
  editing: boolean
  dirty: boolean
  /** The planning is a copy whose first save has not happened: it has no
   *  file of its own yet (notes 285). */
  copy: boolean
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
  /** Quick access: open the preview and the browser's print dialog. */
  print(): void
}

export interface Bar {
  node: HTMLElement
  update(state: BarState): void
  /** A save is in flight: the button waits, the keyboard path does not. */
  setSaving(saving: boolean): void
  /** The interface language changed (À propos): write again the labels that
   *  are written once, at build. The rest are `update`'s, which the shell
   *  calls on every change anyway. */
  relabel(): void
  /** The slider is frozen — while a recovery is on offer, the mode is not
   *  the leader's to choose. */
  lockMode(locked: boolean): void
  /** What live collaboration has to say, if anything (sync, ticket 05): a
   *  mark beside the saved state — never a dialog, the app works without it. */
  setSyncMark(mark: SyncMark | null): void
  /** The developer's-relay chip: null hides it. */
  setRelayChip(chip: RelayChip | null): void
  /** Who is in the room, each in their colour — nothing when this person is
   *  alone. A colleague whose tab is in the background is dimmed, not gone
   *  (sync, ticket 08). */
  setPeers(people: readonly PersonView[]): void
  /** A press landed somewhere that is not the title: the name is written, as
   *  leaving the field writes it. The shell calls this because a press on the
   *  BOARD never blurs the field — the board's gesture suppresses the press's
   *  default, focus included — so `blur` alone misses the one place a leader
   *  clicks most (DECISIONS 2026-12-13, « Trois corrections »). */
  commitTitle(): void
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
  const reading = el('span', 'picasso-mode-word')
  const writing = el('span', 'picasso-mode-word')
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
  const tool = (glyph: GlyphName, onClick: () => void): HTMLButtonElement => {
    const button = el('button', 'picasso-tool picasso-iconbtn') as HTMLButtonElement
    button.type = 'button'
    button.append(icon(glyph))
    button.addEventListener('click', onClick)
    return button
  }
  const undo = tool('undo', () => { host.undo() })
  const redo = tool('redo', () => { host.redo() })

  // ── Enregistrer, and Imprimer ──
  // The label tells the truth about what this browser can do. Rewriting the
  // open file needs the File System Access API, which Firefox and every
  // browser on iOS lack — promising "Save" there and quietly producing a copy
  // in Downloads is how someone loses an afternoon's work believing it was
  // written back (kernel/src/save.ts says the same, at length).
  const save = tool('save', () => { host.save() })
  save.classList.add('picasso-save')
  // open to Lecture too: a co-leader's whole job may be this one button
  const print = tool('print', () => { host.print() })
  print.classList.add('picasso-print')
  /** Every label that depends on nothing but this browser and the language,
   *  in one place: written when the row is built and again when the language
   *  changes. A second copy of the words would be a second thing to keep in
   *  step and a second thing to translate. */
  function labelTools(): void {
    save.title = save.ariaLabel = options.inPlace
      ? `${t('Save')} — ${t('Rewrites this file on disk')}`
      : `${t('Download a copy')} — ${t('This browser cannot rewrite the file, so saving downloads a copy')}`
    print.title = print.ariaLabel = `${t('Print')} — ${t('Opens the preview and the print dialog')}`
    field.ariaLabel = t('Title of the planning')
    reading.textContent = t('Reading')
    writing.textContent = t('Editing')
  }
  labelTools()

  // ── live collaboration, only when it has something to say ──
  const syncMark = el('span', 'picasso-sync-mark')
  syncMark.hidden = true
  const relayChipNode = el('span', 'picasso-relay-chip')
  relayChipNode.hidden = true

  // the people here: round badges at the far right, and a floating list that
  // shows on hover or keyboard focus (CSS only; it takes no room in the row)
  const peers = el('div', 'picasso-peers')
  peers.hidden = true
  peers.tabIndex = 0
  peers.setAttribute('role', 'group')
  const badgeRow = el('div', 'picasso-badges')
  badgeRow.setAttribute('aria-hidden', 'true')
  const peerList = el('ul', 'picasso-peers-list')
  peers.append(badgeRow, peerList)
  let peersKey = ''

  node.append(heading, mode, saved, syncMark, relayChipNode, undo, redo, save, print, peers)

  let saving = false
  let locked = false

  return {
    node,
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
      saved.classList.toggle('picasso-saved-unsaved', state.dirty || state.copy)
      word.textContent = state.copy ? t('Copy — unsaved') : state.dirty ? t('Unsaved') : t('Saved')
      saved.title = state.copy
        ? t('This is a copy: the next save asks where to put it, and the original is left as it is')
        : state.dirty
        ? state.backedUp ? t('Unsaved changes — backed up in this browser') : t('Unsaved changes')
        : t('Everything is in the file')
      undo.disabled = state.undo === null
      redo.disabled = state.redo === null
      undo.title = undo.ariaLabel = state.undo === null ? `${t('Undo')} — ${t('nothing to undo')}` : `${t('Undo')} — ${step(state.undo)}`
      redo.title = redo.ariaLabel = state.redo === null ? `${t('Redo')} — ${t('nothing to redo')}` : `${t('Redo')} — ${step(state.redo)}`
      mode.disabled = locked
    },
    setSaving(next) { saving = next; save.disabled = saving },
    commitTitle() { finish(true) },
    relabel() { labelTools() },
    lockMode(next) { locked = next; mode.disabled = next },
    setPeers(people) {
      const view = peersBar(people, { guest: t('Guest'), you: t('you'), away: t('tab in the background') })
      // a beat that says nothing new touches nothing
      const key = JSON.stringify(view)
      if (key === peersKey) return
      peersKey = key
      peers.hidden = view.badges.length === 0
      // the room the bar keeps for them: a badge and its gap, and a little air
      node.style.setProperty('--peers-w', view.badges.length === 0 ? '0px' : `${view.badges.length * 1.95 + 0.5}rem`)
      peers.ariaLabel = `${t('Who is here')} : ${view.rows.map((r) => r.label).join(', ')}`
      badgeRow.replaceChildren(...view.badges.map((b) => {
        const badge = el('span', b.away ? 'picasso-badge picasso-peer-away' : 'picasso-badge', b.initials)
        badge.style.background = b.color
        badge.style.color = b.ink
        return badge
      }))
      peerList.replaceChildren(...view.rows.map((r) => {
        const item = el('li', r.away ? 'picasso-peer picasso-peer-away' : 'picasso-peer')
        const dot = el('span', 'picasso-peer-dot')
        dot.style.background = r.color
        item.append(dot, el('span', 'picasso-peer-name', r.label))
        item.title = r.title
        return item
      }))
    },
    setRelayChip(chip) {
      relayChipNode.hidden = chip === null
      relayChipNode.dataset.kind = chip?.kind ?? ''
      relayChipNode.textContent = chip === null ? '' : t(chip.text)
      relayChipNode.title = chip?.title ?? ''
    },
    setSyncMark(mark) {
      syncMark.hidden = mark === null
      syncMark.dataset.kind = mark?.kind ?? ''
      // a drop says its words on the row; the other marks are an icon and a tooltip
      syncMark.textContent = mark === null ? '' : mark.kind === 'disconnected' ? `⚠ ${t(mark.text)}` : '⚠'
      syncMark.title = mark === null ? '' : t(mark.text)
      syncMark.setAttribute('role', 'img')
      syncMark.ariaLabel = mark === null ? null : t(mark.text)
    },
  }
}
