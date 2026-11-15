// SPDX-License-Identifier: MIT
// A camp's list as a dialog (editors tickets 01, 02): the Teams, the
// Categories — each a `ListKind` — as a modal list: rename in place, add,
// delete, reorder by hand or by the icons, sort, and, where the kind allows,
// merge one onto another by resting on it. The Tracks dialog's
// session exactly: every verb writes at once, the board repaints once at
// closure, and the visit is ONE undo entry (`beginMenu` / `endMenu`).
//
// What a drop MEANS is `board/list-drop.ts`'s, pure and tested; this file
// measures the rows, tells it how long the pointer has rested, and shows the
// answer — a gap line for a reorder, the selection ring for a merge, the
// alarm ring and the shake for a refusal.

import { dropOnRow } from '../board/list-drop.ts'
import type { ListRow, RowDrop } from '../board/list-drop.ts'
import { t } from '../i18n.ts'
import { mergeMessage } from '../messages.ts'
import type { Message } from '../messages.ts'
import type { EditorStore } from '../store.ts'
import { el } from './dom.ts'
import type { Dialogs } from './dialogs.ts'

export interface ListHost {
  store: EditorStore
  dialogs: Dialogs
  say(message: Message): void
  /** The board holds still while the visit lasts; this says when it is on. */
  visit(open: boolean): void
}

/** One entry of a list as the dialog shows it. */
export interface ListItem { id: string; name: string }

/** What a list is: its words and its verbs, written at once through the
 *  store. The dialog is the same for all of them. */
export interface ListKind {
  /** The dialog's CSS class, the title, and the words of its buttons. */
  className: string
  title: string
  add: string
  remove: string
  none: string
  items(): ListItem[]
  /** What a row says on the right: how many activities it is on. */
  count(id: string): string
  addItem(name: string): string | null
  rename(id: string, name: string): boolean
  removeItem(id: string): boolean
  move(id: string, position: number): boolean
  sort(): boolean
  /** Present when one row may be merged into another (never for Categories). */
  merge?: { do(loser: string, winner: string): boolean; usage(id: string): number }
  /** The question before a delete: its title and what it will cost. */
  removeTitle(name: string): string
  removeText(id: string): string
  /** Anything a row carries beyond its name, drawn before the count. */
  decorate?(row: HTMLElement, item: ListItem, repaint: () => void): void
  /** A form under the list for the selected row, redrawn whenever the
   *  selection or the document changes; null leaves it empty. */
  detail?(item: ListItem | null, repaint: () => void): HTMLElement | null
}

/** Pixels the pointer travels before a press becomes a drag. */
const DRAG_SLOP = 4
/** How often a resting pointer is asked again what its drop would be. */
const REST_TICK_MS = 60

const LIST = 'items'

export function openListDialog(host: ListHost, kind: ListKind): void {
  const { store, dialogs } = host
  const { newDialog, showDialog, ask } = dialogs
  const merges = kind.merge !== undefined
  store.beginMenu()
  host.visit(true)
  let selected: string | null = kind.items()[0]?.id ?? null

  const dialog = newDialog(`picasso-tracks-dialog picasso-teams-dialog ${kind.className}`)
  const icon = (glyph: string, tone: string, label: string): HTMLButtonElement => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = `picasso-tracks-icon picasso-tracks-icon-${tone}`
    button.textContent = glyph
    button.title = label
    button.setAttribute('aria-label', label)
    return button
  }
  const add = icon('+', 'add', kind.add)
  const remove = icon('−', 'remove', kind.remove)
  const up = icon('▲', 'move', t('Move up'))
  const down = icon('▼', 'move', t('Move down'))
  const sort = document.createElement('button')
  sort.type = 'button'
  sort.className = 'picasso-teams-sort'
  sort.textContent = t('Sort alphabetically')
  const tools = el('div', 'picasso-tracks-tools')
  tools.append(el('h2', 'picasso-tracks-title', kind.title), add, remove, up, down)
  const list = el('ul', 'picasso-tracks-list picasso-teams-list')
  const empty = el('p', 'picasso-tracks-hint', kind.none)
  const cancel = document.createElement('button')
  cancel.type = 'button'
  cancel.textContent = t('Cancel')
  const ok = document.createElement('button')
  ok.type = 'button'
  ok.textContent = t('OK')
  const actions = el('div', 'picasso-dialog-actions')
  actions.append(sort, el('span', 'picasso-teams-spacer'), cancel, ok)
  const detail = el('div', 'picasso-list-detail')
  dialog.append(tools, list, empty, detail, actions)

  const indexOf = (id: string | null) => kind.items().findIndex((x) => x.id === id)

  /** The alarm ring and the shake, restarted. */
  const refuse = (node: HTMLElement): void => {
    node.classList.remove('activity-card-refused')
    void node.offsetWidth
    node.classList.add('activity-card-refused')
  }

  function paint(): void {
    const teams = kind.items()
    if (indexOf(selected) < 0) selected = teams[0]?.id ?? null
    list.replaceChildren()
    for (const team of teams) {
      const row = el('li', team.id === selected ? 'picasso-tracks-row picasso-tracks-on' : 'picasso-tracks-row')
      row.dataset.itemId = team.id
      row.append(el('span', 'picasso-tracks-grip', '⠿'))
      kind.decorate?.(row, team, paint)
      row.append(el('span', 'picasso-tracks-name', team.name), el('span', 'picasso-teams-count', kind.count(team.id)))
      // the rows stay where they are: replacing them would swallow the
      // double-click that follows
      row.addEventListener('click', () => {
        selected = team.id
        for (const r of list.children) r.classList.toggle('picasso-tracks-on', (r as HTMLElement).dataset.itemId === team.id)
        syncTools()
        paintDetail()
      })
      row.addEventListener('dblclick', () => { selected = team.id; paint(); rename(team.id) })
      row.addEventListener('pointerdown', (event) => { beginPress(event, team.id, row) })
      list.append(row)
    }
    syncTools()
    empty.hidden = teams.length > 0
    paintDetail()
  }

  function paintDetail(): void {
    if (kind.detail === undefined) return
    const item = kind.items().find((x) => x.id === selected) ?? null
    const form = kind.detail(item, paint)
    detail.replaceChildren(...(form === null ? [] : [form]))
  }

  function syncTools(): void {
    const teams = kind.items()
    const at = indexOf(selected)
    remove.disabled = selected === null
    up.disabled = at <= 0
    down.disabled = at < 0 || at >= teams.length - 1
    sort.disabled = teams.length < 2
  }

  /** A name typed where it stands — a new Team's, or a rename. Enter commits,
   *  Escape abandons; an empty or duplicate name is refused with the shake and
   *  the ring, and the input stays. */
  function typeName(where: HTMLElement, start: string, commit: (name: string) => boolean): void {
    const input = document.createElement('input')
    input.type = 'text'
    input.className = 'picasso-tracks-input'
    input.value = start
    input.autocomplete = 'off'
    let done = false
    const finish = (write: boolean): void => {
      if (done) return
      if (write && !commit(input.value.trim())) { refuse(input); input.focus(); return }
      done = true
      paint()
    }
    input.addEventListener('input', () => { input.classList.remove('activity-card-refused') })
    input.addEventListener('keydown', (event) => {
      event.stopPropagation()
      if (event.key === 'Enter') { event.preventDefault(); finish(true) }
      else if (event.key === 'Escape') { event.preventDefault(); finish(false) }
    })
    input.addEventListener('blur', () => {
      // leaving a name that cannot be kept is abandoning it, not an error
      if (!done && !commit(input.value.trim())) { done = true; paint(); return }
      done = true
      paint()
    })
    where.replaceChildren(input)
    input.focus()
    input.select()
  }

  function rename(id: string): void {
    const name = list.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(id)}"] .picasso-tracks-name`)
    const team = kind.items().find((x) => x.id === id)
    if (name === null || team === undefined) return
    typeName(name, team.name, (value) => value === team.name || kind.rename(id, value))
  }

  add.addEventListener('click', () => {
    const row = el('li', 'picasso-tracks-row picasso-tracks-on')
    const name = el('span', 'picasso-tracks-name')
    row.append(el('span', 'picasso-tracks-grip', '⠿'), name)
    list.append(row)
    empty.hidden = true
    row.scrollIntoView({ block: 'nearest' })
    typeName(name, '', (value) => {
      const id = kind.addItem(value)
      if (id === null) return false
      selected = id
      return true
    })
  })

  remove.addEventListener('click', () => {
    const id = selected
    const team = kind.items().find((x) => x.id === id)
    if (id === null || team === undefined) return
    const at = indexOf(id)
    const go = (): void => {
      if (!kind.removeItem(id)) return
      selected = kind.items()[Math.min(at, kind.items().length - 1)]?.id ?? null
      paint()
    }
    ask(kind.removeTitle(team.name), kind.removeText(id), t('Remove'), go)
  })
  up.addEventListener('click', () => { if (selected !== null) { kind.move(selected, indexOf(selected) - 1); paint() } })
  down.addEventListener('click', () => { if (selected !== null) { kind.move(selected, indexOf(selected) + 1); paint() } })
  sort.addEventListener('click', () => { kind.sort(); paint() })

  // ── the drag ─────────────────────────────────────────────────────────────
  // A press commits nothing until the hand has travelled; then the pointer is
  // captured and each move — and each tick of rest — asks `dropOnRow`.

  interface Press { id: string; row: HTMLElement; x: number; y: number; pointerId: number; started: boolean }
  let press: Press | null = null
  /** The merge target the pointer is resting on, and since when. */
  let rest: { into: string; since: number } | null = null
  let lastY = 0
  let ticker: number | null = null

  const measured = (): ListRow[] =>
    [...list.querySelectorAll<HTMLElement>('[data-item-id]')].map((row) => {
      const box = row.getBoundingClientRect()
      return { id: row.dataset.itemId!, list: LIST, top: box.top, bottom: box.bottom }
    })

  function dropAt(grabbed: string, y: number): RowDrop {
    const rows = measured()
    const held = rows.find((r) => r.id === grabbed)
    if (held === undefined) return { kind: 'nothing' }
    // is the point merge-eligible by position alone? if so, how long has it rested there
    const would = dropOnRow(held, y, rows, Infinity, { merge: merges })
    if (would.kind === 'merge') {
      if (rest === null || rest.into !== would.into) rest = { into: would.into, since: performance.now() }
    } else rest = null
    return dropOnRow(held, y, rows, rest === null ? 0 : performance.now() - rest.since, { merge: merges })
  }

  function show(drop: RowDrop): void {
    for (const row of list.querySelectorAll<HTMLElement>('[data-item-id]')) {
      row.classList.remove('picasso-list-gap-before', 'picasso-list-gap-after', 'picasso-list-ring')
    }
    if (press === null) return
    const others = [...list.querySelectorAll<HTMLElement>('[data-item-id]')].filter((r) => r.dataset.itemId !== press!.id)
    if (drop.kind === 'reorder') {
      if (drop.index < others.length) others[drop.index].classList.add('picasso-list-gap-before')
      else if (others.length > 0) others[others.length - 1].classList.add('picasso-list-gap-after')
    } else if (drop.kind === 'merge') {
      list.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(drop.into)}"]`)?.classList.add('picasso-list-ring')
    }
  }

  function beginPress(event: PointerEvent, id: string, row: HTMLElement): void {
    if (event.button !== 0 || press !== null) return
    // a control inside the row (a swatch) is pressed, not dragged
    if ((event.target as HTMLElement).closest('[data-nodrag]') !== null) return
    press = { id, row, x: event.clientX, y: event.clientY, pointerId: event.pointerId, started: false }
    row.setPointerCapture(event.pointerId)
    row.addEventListener('pointermove', onMove)
    row.addEventListener('pointerup', onUp)
    row.addEventListener('pointercancel', onCancel)
  }

  function onMove(event: PointerEvent): void {
    if (press === null) return
    if (!press.started) {
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < DRAG_SLOP) return
      press.started = true
      selected = press.id
      press.row.classList.add('picasso-list-grabbed')
      ticker = window.setInterval(() => { show(dropAt(press!.id, lastY)) }, REST_TICK_MS)
    }
    lastY = event.clientY
    show(dropAt(press.id, lastY))
  }

  function endPress(): Press | null {
    const was = press
    if (ticker !== null) window.clearInterval(ticker)
    ticker = null
    if (was !== null) {
      was.row.removeEventListener('pointermove', onMove)
      was.row.removeEventListener('pointerup', onUp)
      was.row.removeEventListener('pointercancel', onCancel)
      was.row.classList.remove('picasso-list-grabbed')
    }
    show({ kind: 'nothing' })
    press = null
    rest = null
    return was
  }

  function onUp(event: PointerEvent): void {
    if (press === null) return
    const drop = press.started ? dropAt(press.id, event.clientY) : ({ kind: 'nothing' } as RowDrop)
    const was = endPress()
    if (was === null || !was.started) return
    apply(was.id, drop)
  }

  function onCancel(): void { endPress(); paint() }

  function apply(id: string, drop: RowDrop): void {
    const team = kind.items().find((x) => x.id === id)
    if (drop.kind === 'reorder') kind.move(id, drop.index)
    else if (drop.kind === 'merge' && kind.merge !== undefined && team !== undefined) {
      const winner = kind.items().find((x) => x.id === drop.into)
      const held = kind.merge.usage(id)
      if (winner !== undefined && kind.merge.do(id, drop.into)) {
        selected = drop.into
        host.say(mergeMessage(team.name, winner.name, held))
      }
    }
    paint()
  }

  const finishVisit = (keep: boolean): void => {
    endPress()
    if (keep) store.endMenu()
    else store.cancelMenu()
    host.visit(false)
    dialog.close()
  }
  ok.addEventListener('click', () => { finishVisit(true) })
  cancel.addEventListener('click', () => { finishVisit(false) })
  // Escape is Cancel
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); finishVisit(false) })
  paint()
  showDialog(dialog)
}
