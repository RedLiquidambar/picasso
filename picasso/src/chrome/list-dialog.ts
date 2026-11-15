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
import { el, shake } from './dom.ts'
import type { Dialogs } from './dialogs.ts'

export interface ListHost {
  store: EditorStore
  dialogs: Dialogs
  say(message: Message): void
  /** The board holds still while the visit lasts; this says when it is on. */
  visit(open: boolean): void
}

/** One entry of a list as the dialog shows it. */
export interface ListItem {
  id: string
  name: string
  /** The section it sits in, when the kind has several; its position among
   *  the items of that section is what `move` is given. */
  section?: string
  /** Said on its row when it is true: an entry that needs correcting. */
  marked?: string
}

/** A list made of several, as the Responsables are people above and teams
 *  below — one dialog, and a row may be dropped from one onto the other. */
export interface ListSection { id: string; title: string; add: string }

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
  /** The sections, in order; absent for a plain list. */
  sections?: ListSection[]
  /** What a row says on the right: how many activities it is on. */
  count(id: string): string
  addItem(name: string, section?: string): string | null
  /** Absent when the row is edited in the form under the list instead. */
  rename?(id: string, name: string): boolean
  removeItem(id: string): boolean
  move(id: string, position: number): boolean
  sort(): boolean
  /** Present when a row of one section may be dropped on a row of another to
   *  join it (a person onto a team): `rules` says from which section onto
   *  which. A drop already joined is a no-op, not a refusal. */
  member?: { rules: Record<string, string>; do(memberId: string, teamId: string): boolean }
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
  /** What sits at the foot of the dialog, above its buttons. */
  foot?(): HTMLElement
}

/** Pixels the pointer travels before a press becomes a drag. */
const DRAG_SLOP = 4
/** How often a resting pointer is asked again what its drop would be. */
const REST_TICK_MS = 60

const PLAIN = 'items'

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
  const sections: ListSection[] = kind.sections ?? [{ id: PLAIN, title: '', add: kind.add }]
  const sectioned = sections.length > 1
  const add = icon('+', 'add', kind.add)
  const remove = icon('−', 'remove', kind.remove)
  const up = icon('▲', 'move', t('Move up'))
  const down = icon('▼', 'move', t('Move down'))
  const sort = document.createElement('button')
  sort.type = 'button'
  sort.className = 'picasso-teams-sort'
  sort.textContent = t('Sort alphabetically')
  const tools = el('div', 'picasso-tracks-tools')
  tools.append(el('h2', 'picasso-tracks-title', kind.title), ...(sectioned ? [] : [add]), remove, up, down)
  const lists = el('div', 'picasso-lists')
  const listOf = new Map<string, HTMLElement>()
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
  dialog.append(tools, lists, empty, detail, ...(kind.foot === undefined ? [] : [kind.foot()]), actions)

  const sectionOf = (item: ListItem) => item.section ?? PLAIN
  const indexOf = (id: string | null) => kind.items().findIndex((x) => x.id === id)
  /** The items of the section `id` sits in, and where in them it stands. */
  const peersOf = (id: string | null): ListItem[] => {
    const item = kind.items().find((x) => x.id === id)
    return item === undefined ? [] : kind.items().filter((x) => sectionOf(x) === sectionOf(item))
  }
  const sectionIndex = (id: string | null) => peersOf(id).findIndex((x) => x.id === id)

  const refuse = shake

  function paint(): void {
    const teams = kind.items()
    if (indexOf(selected) < 0) selected = teams[0]?.id ?? null
    lists.replaceChildren()
    listOf.clear()
    for (const section of sections) {
      const block = el('section', 'picasso-list-section')
      if (sectioned) {
        const head = el('div', 'picasso-list-head')
        const plus = icon('+', 'add', section.add)
        plus.addEventListener('click', () => { addIn(section.id) })
        head.append(el('h3', 'picasso-list-title', section.title), plus)
        block.append(head)
      }
      const ul = el('ul', 'picasso-tracks-list picasso-teams-list')
      ul.dataset.section = section.id
      listOf.set(section.id, ul)
      block.append(ul)
      lists.append(block)
    }
    for (const team of teams) {
      const list = listOf.get(sectionOf(team)) ?? listOf.get(PLAIN)!
      const row = el('li', team.id === selected ? 'picasso-tracks-row picasso-tracks-on' : 'picasso-tracks-row')
      row.dataset.itemId = team.id
      row.append(el('span', 'picasso-tracks-grip', '⠿'))
      kind.decorate?.(row, team, paint)
      row.append(el('span', team.marked === undefined ? 'picasso-tracks-name' : 'picasso-tracks-name picasso-tracks-unnamed', team.name))
      if (team.marked !== undefined) row.append(el('span', 'picasso-list-mark', team.marked))
      row.append(el('span', 'picasso-teams-count', kind.count(team.id)))
      // the rows stay where they are: replacing them would swallow the
      // double-click that follows
      row.addEventListener('click', () => {
        selected = team.id
        for (const r of lists.querySelectorAll<HTMLElement>('[data-item-id]')) r.classList.toggle('picasso-tracks-on', r.dataset.itemId === team.id)
        syncTools()
        paintDetail()
      })
      if (kind.rename !== undefined) row.addEventListener('dblclick', () => { selected = team.id; paint(); rename(team.id) })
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
    const at = sectionIndex(selected)
    remove.disabled = selected === null
    up.disabled = at <= 0
    down.disabled = at < 0 || at >= peersOf(selected).length - 1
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
    const name = lists.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(id)}"] .picasso-tracks-name`)
    const team = kind.items().find((x) => x.id === id)
    if (name === null || team === undefined) return
    typeName(name, team.name, (value) => value === team.name || kind.rename?.(id, value) === true)
  }

  function addIn(section: string): void {
    const row = el('li', 'picasso-tracks-row picasso-tracks-on')
    const name = el('span', 'picasso-tracks-name')
    row.append(el('span', 'picasso-tracks-grip', '⠿'), name)
    listOf.get(section)?.append(row)
    empty.hidden = true
    row.scrollIntoView({ block: 'nearest' })
    typeName(name, '', (value) => {
      const id = kind.addItem(value, section)
      if (id === null) return false
      selected = id
      return true
    })
  }
  add.addEventListener('click', () => { addIn(sections[0].id) })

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
  up.addEventListener('click', () => { if (selected !== null) { kind.move(selected, sectionIndex(selected) - 1); paint() } })
  down.addEventListener('click', () => { if (selected !== null) { kind.move(selected, sectionIndex(selected) + 1); paint() } })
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
    [...lists.querySelectorAll<HTMLElement>('[data-item-id]')].map((row) => {
      const box = row.getBoundingClientRect()
      return { id: row.dataset.itemId!, list: row.parentElement?.dataset.section ?? PLAIN, top: box.top, bottom: box.bottom }
    })

  const rules = { merge: merges, ...(kind.member === undefined ? {} : { member: kind.member.rules }) }

  function dropAt(grabbed: string, y: number): RowDrop {
    const rows = measured()
    const held = rows.find((r) => r.id === grabbed)
    if (held === undefined) return { kind: 'nothing' }
    // is the point merge-eligible by position alone? if so, how long has it rested there
    const would = dropOnRow(held, y, rows, Infinity, rules)
    if (would.kind === 'merge') {
      if (rest === null || rest.into !== would.into) rest = { into: would.into, since: performance.now() }
    } else rest = null
    return dropOnRow(held, y, rows, rest === null ? 0 : performance.now() - rest.since, rules)
  }

  function show(drop: RowDrop): void {
    for (const row of lists.querySelectorAll<HTMLElement>('[data-item-id]')) {
      row.classList.remove('picasso-list-gap-before', 'picasso-list-gap-after', 'picasso-list-ring', 'picasso-list-refused')
    }
    if (press === null) return
    const own = press.row.parentElement
    const others = [...lists.querySelectorAll<HTMLElement>('[data-item-id]')].filter((r) => r.dataset.itemId !== press!.id && r.parentElement === own)
    if (drop.kind === 'reorder') {
      if (drop.index < others.length) others[drop.index].classList.add('picasso-list-gap-before')
      else if (others.length > 0) others[others.length - 1].classList.add('picasso-list-gap-after')
    } else if (drop.kind === 'merge' || drop.kind === 'member' || drop.kind === 'refused') {
      const target = drop.kind === 'merge' ? drop.into : drop.kind === 'member' ? drop.of : drop.on
      // the ring says « I will »; the alarm ring says « I understood and will not »
      lists.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(target)}"]`)
        ?.classList.add(drop.kind === 'refused' ? 'picasso-list-refused' : 'picasso-list-ring')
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
    else if (drop.kind === 'member' && kind.member !== undefined) {
      // the team is selected after, so its members — and the new one — show
      if (kind.member.do(id, drop.of)) selected = drop.of
    } else if (drop.kind === 'refused') {
      paint()
      const target = lists.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(drop.on)}"]`)
      if (target !== null) refuse(target)
      return
    }
    if (drop.kind === 'merge' && kind.merge !== undefined && team !== undefined) {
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
