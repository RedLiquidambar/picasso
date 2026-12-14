// SPDX-License-Identifier: MIT
// A camp's list as a dialog (editors tickets 01, 02, 04): the Teams, the
// Categories, the Responsables — each a `ListKind` — as a modal list edited
// where it stands. Every row's cells are fields; a blank row at the end of
// each section creates; a row's ✕ and arrows appear under the pointer; a
// press that travels reorders, and resting half a second on another row of its
// own list merges (where the kind allows it). The Tracks dialog's session
// exactly: every verb writes at once, the board repaints once at closure, and
// the visit is ONE undo entry (`beginMenu` / `endMenu`).
//
// What a drop MEANS is `board/list-drop.ts`'s, pure and tested; this file
// measures the rows, tells it how long the pointer has rested, and shows the
// answer — a gap line for a reorder, the selection ring for a merge or a
// joining, the alarm ring and the shake for a refusal.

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
}

/** A list made of several, as the Responsables are people above and teams
 *  below — one dialog, and a row may be dropped from one onto the other.
 *  `add` is what the blank row at its end says. */
export interface ListSection {
  id: string
  title: string
  add: string
  /** A line of advice under the section's list, shown only while the list
   *  fits: once it scrolls, the room is worth more than the advice. */
  hint?: string
}

/** What a list is: its words and its verbs, written at once through the
 *  store. The dialog is the same for all of them. */
export interface ListKind {
  /** The dialog's CSS class and its title. */
  className: string
  title: string
  /** What the blank row says, for a list of one section. */
  add: string
  items(): ListItem[]
  /** The sections, in order; absent for a plain list. */
  sections?: ListSection[]
  /** What a row says at its right: how many activities it is on. */
  count(id: string): string
  addItem(name: string, section?: string): string | null
  /** Rename in the row's own name field. Absent when `cells` builds its own. */
  rename?(id: string, name: string): boolean
  removeItem(id: string): boolean
  move(id: string, position: number): boolean
  sort(): boolean
  /** The question before a delete: its title and what it will cost. */
  removeTitle(name: string): string
  removeText(id: string): string
  /** Present when a row of one section may be dropped on a row of another to
   *  join it (a person onto a team): `rules` says from which section onto
   *  which. A drop already joined is a no-op, not a refusal. */
  member?: { rules: Record<string, string>; do(memberId: string, teamId: string): boolean }
  /** Present when one row may be merged into another (never for Categories). */
  merge?: { do(loser: string, winner: string): boolean; usage(id: string): number }
  /** The widths of the row's cells, as a CSS grid says them; one cell, `1fr`,
   *  when absent — the name. `nameCol` is the one a blank row fills. */
  columns?: string[] | (() => string[])
  nameCol?: number
  /** Said above the columns, once per section. */
  heads?: string[]
  /** The row's cells, given the name field the dialog made for it. */
  cells?(item: ListItem, name: HTMLInputElement, repaint: () => void): HTMLElement[]
  /** A second line under a row (a team's members). */
  sub?(item: ListItem, repaint: () => void): HTMLElement | null
  /** A form under the list for the selected row, redrawn whenever the
   *  selection or the document changes. It is always there, locked when it has
   *  nothing to say, so the dialog never changes height. */
  detail?(item: ListItem | null, repaint: () => void): HTMLElement
  /** What sits at the foot of the dialog, above its buttons. */
  foot?(): HTMLElement
}

/** Pixels the pointer travels before a press becomes a drag. */
const DRAG_SLOP = 4
/** How often a resting pointer is asked again what its drop would be. */
const REST_TICK_MS = 60

const PLAIN = 'items'
const SVG = 'http://www.w3.org/2000/svg'

/** A thin stroke glyph on a 16-point square, for the row's tools. */
function glyph(d: string): SVGElement {
  const svg = document.createElementNS(SVG, 'svg')
  svg.setAttribute('viewBox', '0 0 16 16')
  svg.setAttribute('class', 'pl-glyph')
  const path = document.createElementNS(SVG, 'path')
  path.setAttribute('d', d)
  svg.append(path)
  return svg
}

function tool(d: string, label: string, tone = ''): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = `pl-tool ${tone}`.trim()
  button.title = label
  button.setAttribute('aria-label', label)
  button.append(glyph(d))
  return button
}

export function openListDialog(host: ListHost, kind: ListKind): void {
  const { store, dialogs } = host
  const { newDialog, showDialog, ask } = dialogs
  const merges = kind.merge !== undefined
  store.beginMenu()
  host.visit(true)
  let selected: string | null = kind.items()[0]?.id ?? null

  const dialog = newDialog(`pl-dialog ${kind.className}`)
  const sections: ListSection[] = kind.sections ?? [{ id: PLAIN, title: '', add: kind.add }]
  const sectioned = sections.length > 1
  const columnsNow = (): string[] => (typeof kind.columns === 'function' ? kind.columns() : kind.columns ?? ['minmax(7rem, 14rem)'])
  const nameCol = kind.nameCol ?? 0

  const sort = document.createElement('button')
  sort.type = 'button'
  sort.className = 'pl-sort'
  sort.textContent = 'a ⇄ z'
  sort.title = t('Sort alphabetically')
  sort.setAttribute('aria-label', t('Sort alphabetically'))
  const head = el('div', 'pl-head')
  head.append(el('h2', 'pl-title', kind.title), sort)
  const lists = el('div', 'pl-lists')
  const listOf = new Map<string, HTMLElement>()
  const detail = el('div', 'pl-detail')
  const cancel = document.createElement('button')
  cancel.type = 'button'
  cancel.textContent = t('Cancel')
  const ok = document.createElement('button')
  ok.type = 'button'
  ok.textContent = t('OK')
  const actions = el('div', 'picasso-dialog-actions')
  actions.append(cancel, ok)
  dialog.append(head, lists, detail, ...(kind.foot === undefined ? [] : [kind.foot()]), actions)

  const sectionOf = (item: ListItem) => item.section ?? PLAIN
  /** The items of the section `id` sits in, and where in them it stands. */
  const peersOf = (id: string): ListItem[] => {
    const item = kind.items().find((x) => x.id === id)
    return item === undefined ? [] : kind.items().filter((x) => sectionOf(x) === sectionOf(item))
  }
  const sectionIndex = (id: string) => peersOf(id).findIndex((x) => x.id === id)

  function paint(): void {
    const columns = columnsNow()
    dialog.style.setProperty('--pl-cols', columns.join(' '))
    const items = kind.items()
    if (!items.some((x) => x.id === selected)) selected = items[0]?.id ?? null
    lists.replaceChildren()
    listOf.clear()
    for (const section of sections) {
      const block = el('section', `pl-section pl-section-${section.id}`)
      if (sectioned) block.append(el('h3', 'pl-section-title', section.title))
      if (kind.heads !== undefined) {
        const heads = el('div', 'pl-colheads')
        for (const h of kind.heads) heads.append(el('span', '', h))
        block.append(heads)
      }
      const ul = el('ul', 'pl-list')
      ul.dataset.section = section.id
      listOf.set(section.id, ul)
      block.append(ul)
      if (section.hint !== undefined) block.append(el('p', 'pl-hint', section.hint))
      lists.append(block)
    }
    for (const item of items) listOf.get(sectionOf(item))?.append(row(item))
    for (const section of sections) listOf.get(section.id)?.append(blankRow(section, columns))
    sort.disabled = items.length < 2
    paintDetail()
    syncHints()
    takeFocusBack()
  }

  /** Each section's advice shows while its list fits and goes when it scrolls.
   *  Measured once the layout is in, and again when the window changes. */
  function syncHints(): void {
    requestAnimationFrame(() => {
      for (const h of lists.querySelectorAll<HTMLElement>('.pl-hint')) {
        const ul = h.previousElementSibling as HTMLElement
        h.hidden = false
        h.hidden = ul.scrollHeight > ul.clientHeight + 1
      }
    })
  }
  window.addEventListener('resize', syncHints)
  dialog.addEventListener('close', () => { window.removeEventListener('resize', syncHints) })

  /** A text field that looks like text until it is pointed at. */
  function field(value: string, placeholder: string, className = ''): HTMLInputElement {
    const input = document.createElement('input')
    input.type = 'text'
    input.className = `pl-input ${className}`.trim()
    input.autocomplete = 'off'
    input.value = value
    input.placeholder = placeholder
    input.addEventListener('keydown', (event) => {
      // the dialog's own Escape and the board's keys are not for a field
      event.stopPropagation()
      if (event.key === 'Enter') { event.preventDefault(); input.blur() }
      else if (event.key === 'Escape') { event.preventDefault(); input.value = value; input.blur() }
    })
    input.addEventListener('input', () => { input.classList.remove('activity-card-refused') })
    return input
  }

  function row(item: ListItem): HTMLElement {
    const li = el('li', item.id === selected ? 'pl-row pl-on' : 'pl-row')
    li.dataset.itemId = item.id
    const main = el('div', 'pl-main')
    const name = field(item.name, '', 'pl-name')
    name.addEventListener('change', () => {
      const value = name.value.trim()
      if (value === item.name) return
      if (kind.rename?.(item.id, value) === true) { item.name = value; name.value = value }
      else { shake(name); name.value = item.name }
    })
    const cells = kind.cells?.(item, name, paint) ?? [name]
    main.append(...cells, el('span', 'pl-count', kind.count(item.id)))

    const tools = el('span', 'pl-tools')
    const at = sectionIndex(item.id)
    const up = tool('M4 10l4-4 4 4', `${t('Move up')} (Ctrl+↑)`)
    const down = tool('M4 6l4 4 4-4', `${t('Move down')} (Ctrl+↓)`)
    const out = tool('M4.5 4.5l7 7M11.5 4.5l-7 7', `${t('Remove')} (Ctrl+Delete)`, 'pl-tool-out')
    up.disabled = at <= 0
    down.disabled = at >= peersOf(item.id).length - 1
    up.addEventListener('click', () => { moveRow(item.id, -1, null) })
    down.addEventListener('click', () => { moveRow(item.id, 1, null) })
    out.addEventListener('click', () => { removeRow(item, null) })
    // the three tools appear under the pointer and are the pointer's: Tab
    // walks the cells a hand types in, and the keys below do what they do
    for (const button of [up, down, out]) button.tabIndex = -1
    tools.append(up, down, out)
    main.append(tools)
    li.append(main)
    const sub = kind.sub?.(item, paint)
    if (sub !== null && sub !== undefined) li.append(sub)

    li.addEventListener('focusin', () => { select(item.id) })
    // a press anywhere on the row selects it; one off the fields may drag it
    li.addEventListener('pointerdown', (event) => { select(item.id); beginPress(event, item.id, li) })
    return li
  }

  /** The empty row at the end of a section: what is typed in it is a new
   *  entry, the next blank row opening under it. */
  function blankRow(section: ListSection, columns: string[]): HTMLElement {
    const li = el('li', 'pl-row pl-row-new')
    const main = el('div', 'pl-main')
    const input = field('', section.add, 'pl-name')
    const make = (): void => {
      const value = input.value.trim()
      if (value === '') return
      input.value = ''
      const id = kind.addItem(value, section.id)
      if (id === null) { input.value = value; shake(input); input.focus(); return }
      selected = id
      paint()
      listOf.get(section.id)?.querySelector<HTMLInputElement>('.pl-row-new .pl-name')?.focus()
    }
    input.addEventListener('change', make)
    // Enter creates at once, without waiting for the field to be left
    input.addEventListener('keydown', (event) => { if (event.key === 'Enter') make() })
    // the blank field takes the width of every column from its own to the last:
    // what it says is longer than a narrow cell
    input.style.gridColumn = `${nameCol + 1} / ${columns.length + 1}`
    // ↑ and ↓ come down into it from the column it stands under, and leave it
    // for that same column: the row has one field where the others have three
    input.dataset.col = String(nameCol)
    main.append(...columns.slice(0, nameCol).map(() => el('span', '')), input)
    li.append(main)
    return li
  }

  function select(id: string): void {
    if (selected === id) return
    selected = id
    for (const r of lists.querySelectorAll<HTMLElement>('[data-item-id]')) r.classList.toggle('pl-on', r.dataset.itemId === id)
    paintDetail()
  }

  function paintDetail(): void {
    if (kind.detail === undefined) return
    const item = kind.items().find((x) => x.id === selected) ?? null
    detail.replaceChildren(kind.detail(item, paint))
  }

  sort.addEventListener('click', () => { kind.sort(); paint() })

  // ── the keyboard ─────────────────────────────────────────────────────────
  // The list is a table of fields and is walked like one: Tab along a row and
  // on to the next (the row's three tools are out of the tab order, so Tab
  // never stops on a button a hand reaches for instead), ↑ and ↓ to the same
  // column one row away, Enter down a row — and the two verbs the tools hold
  // under the pointer on Ctrl+↑ / Ctrl+↓ and Ctrl+Suppr, which is the only
  // way to reach them without one.
  //
  // It is ONE listener, in the capture phase, because every field stops the
  // keys it has handled from going any further: a listener in the bubbling
  // phase would never hear them.

  /** Every row the keyboard walks, in reading order: each section's entries
   *  and then its blank row. */
  const walkRows = (): HTMLElement[] => [...lists.querySelectorAll<HTMLElement>('.pl-row')]

  /** A row's cells — what a hand types in. The count and the tools sit on the
   *  same line and are neither, and a second line (a team's members) is its
   *  own business, reached by Tab in the document's own order. */
  const cellsOf = (row: HTMLElement): HTMLElement[] =>
    [...row.querySelectorAll<HTMLElement>('.pl-main > input, .pl-main > button, .pl-main > select')]

  /** Which column a cell stands in: its place on the line, unless it says
   *  otherwise (the blank row's one field stands under the name's column). */
  const colOf = (cell: HTMLElement, cells: HTMLElement[]): number =>
    cell.dataset.col === undefined ? cells.indexOf(cell) : Number(cell.dataset.col)

  /** The cell of `row` in column `col`, or the nearest it has. */
  function cellAt(row: HTMLElement, col: number): HTMLElement | null {
    const cells = cellsOf(row)
    if (cells.length === 0) return null
    return cells.find((c) => c.dataset.col !== undefined && Number(c.dataset.col) === col)
      ?? cells[Math.min(col, cells.length - 1)]
  }

  /** The column a vertical move keeps while it lasts: leaving a long row for
   *  a short one and coming back must not lose the column, so the column
   *  asked for is remembered rather than read back off the cell landed on. */
  let goal: number | null = null
  /** A focus this code asked for, which is the one that does not forget the
   *  column — any other (a click, a Tab) is the hand choosing a cell. */
  let asked = false
  lists.addEventListener('focusin', () => { if (!asked) goal = null })

  function focusCell(cell: HTMLElement | null): boolean {
    if (cell === null) return false
    asked = true
    cell.focus()
    if (cell instanceof HTMLInputElement) cell.select()
    asked = false
    return true
  }

  /** `by` rows away, in the same column. */
  function step(from: HTMLElement, by: -1 | 1): boolean {
    const row = from.closest<HTMLElement>('.pl-row')
    if (row === null) return false
    const rows = walkRows()
    const index = rows.indexOf(row)
    const next = rows[index + by]
    if (index < 0 || next === undefined) return false
    const col = goal ?? colOf(from, cellsOf(row))
    goal = col
    return focusCell(cellAt(next, col))
  }

  /** The row and column the keyboard should be put back on once the list is
   *  painted again — a row that moved or a row that took a deleted one's
   *  place is a new element, and the focus went with the old one. */
  let coming: { id: string; col: number } | null = null

  function takeFocusBack(): void {
    const next = coming
    coming = null
    if (next === null) return
    const row = lists.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(next.id)}"]`)
    if (row !== null) focusCell(cellAt(row, next.col))
  }

  /** Move a row inside its own section, from a tool or from Ctrl+↑ / Ctrl+↓.
   *  `col` is the column the keyboard was in, and null from the pointer,
   *  which has no column to keep. */
  function moveRow(id: string, by: -1 | 1, col: number | null): void {
    const to = sectionIndex(id) + by
    if (to < 0 || to >= peersOf(id).length) return
    selected = id
    if (!kind.move(id, to)) return
    if (col !== null) coming = { id, col }
    paint()
  }

  /** Delete a row, with the question that says what it costs. The keyboard
   *  stays in the list: on the row that takes this one's place, or on the one
   *  above when the list ends there. */
  function removeRow(item: ListItem, col: number | null): void {
    const peers = peersOf(item.id)
    const at = peers.findIndex((x) => x.id === item.id)
    const after = peers[at + 1] ?? peers[at - 1]
    ask(kind.removeTitle(item.name), kind.removeText(item.id), t('Remove'), () => {
      if (!kind.removeItem(item.id)) return
      if (selected === item.id) selected = null
      if (col !== null && after !== undefined) coming = { id: after.id, col }
      paint()
    })
  }

  lists.addEventListener('keydown', (event) => {
    const cell = event.target instanceof HTMLElement ? event.target : null
    const row = cell?.closest<HTMLElement>('.pl-row') ?? null
    // a field of a row and nothing else: the members' chips and the select
    // beside them keep every key they have
    if (cell === null || row === null || !cellsOf(row).includes(cell)) return
    const plain = !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey
    const held = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey
    const stop = (): void => { event.preventDefault(); event.stopPropagation() }
    const id = row.dataset.itemId
    const item = id === undefined ? undefined : kind.items().find((x) => x.id === id)

    if (plain && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      if (step(cell, event.key === 'ArrowUp' ? -1 : 1)) stop()
      return
    }
    // Enter writes the cell and goes down a row, as a spreadsheet does. On the
    // last row there is nowhere to go and the field's own Enter stands: it
    // leaves the field, which writes it.
    if (plain && event.key === 'Enter' && cell instanceof HTMLInputElement && item !== undefined) {
      if (step(cell, 1)) stop()
      return
    }
    if (held && (event.key === 'ArrowUp' || event.key === 'ArrowDown') && item !== undefined) {
      stop()
      moveRow(item.id, event.key === 'ArrowUp' ? -1 : 1, colOf(cell, cellsOf(row)))
      return
    }
    if (held && event.key === 'Delete' && item !== undefined) {
      stop()
      removeRow(item, colOf(cell, cellsOf(row)))
      return
    }
    // anything else is typing, and the column a vertical move was keeping is
    // no longer what the hand is doing
    goal = null
  }, true)

  // ── the drag ─────────────────────────────────────────────────────────────
  // A press commits nothing until the hand has travelled; then the pointer is
  // captured and each move — and each tick of rest — asks `dropOnRow`.

  interface Press { id: string; row: HTMLElement; x: number; y: number; pointerId: number; started: boolean }
  let press: Press | null = null
  /** The merge target the pointer is resting on, and since when. */
  let rest: { into: string; since: number } | null = null
  let lastY = 0
  let ticker: number | null = null
  /** What flies with the pointer while a row is dragged: its name, nothing else. */
  let ghost: HTMLElement | null = null

  const measured = (): ListRow[] =>
    [...lists.querySelectorAll<HTMLElement>('[data-item-id]')].map((li) => {
      const box = li.getBoundingClientRect()
      return { id: li.dataset.itemId!, list: li.parentElement?.dataset.section ?? PLAIN, top: box.top, bottom: box.bottom }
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
    for (const r of lists.querySelectorAll<HTMLElement>('[data-item-id]')) {
      r.classList.remove('pl-gap-before', 'pl-gap-after', 'pl-ring', 'pl-refused')
    }
    if (press === null) return
    const own = press.row.parentElement
    const others = [...lists.querySelectorAll<HTMLElement>('[data-item-id]')].filter((r) => r.dataset.itemId !== press!.id && r.parentElement === own)
    if (drop.kind === 'reorder') {
      if (drop.index < others.length) others[drop.index].classList.add('pl-gap-before')
      else if (others.length > 0) others[others.length - 1].classList.add('pl-gap-after')
    } else if (drop.kind === 'merge' || drop.kind === 'member' || drop.kind === 'refused') {
      const target = drop.kind === 'merge' ? drop.into : drop.kind === 'member' ? drop.of : drop.on
      // the ring says « I will »; the alarm ring says « I understood and will not »
      lists.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(target)}"]`)
        ?.classList.add(drop.kind === 'refused' ? 'pl-refused' : 'pl-ring')
    }
  }

  function beginPress(event: PointerEvent, id: string, li: HTMLElement): void {
    if (event.button !== 0 || press !== null) return
    // a field, a button, a select inside the row is pressed, not dragged
    if ((event.target as HTMLElement).closest('input, select, button, [data-nodrag]') !== null) return
    press = { id, row: li, x: event.clientX, y: event.clientY, pointerId: event.pointerId, started: false }
    li.setPointerCapture(event.pointerId)
    li.addEventListener('pointermove', onMove)
    li.addEventListener('pointerup', onUp)
    li.addEventListener('pointercancel', onCancel)
  }

  function onMove(event: PointerEvent): void {
    if (press === null) return
    if (!press.started) {
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < DRAG_SLOP) return
      press.started = true
      selected = press.id
      press.row.classList.add('pl-grabbed')
      ghost = el('div', 'pl-ghost', kind.items().find((x) => x.id === press!.id)?.name ?? '')
      dialog.append(ghost)
      ticker = window.setInterval(() => { show(dropAt(press!.id, lastY)) }, REST_TICK_MS)
    }
    lastY = event.clientY
    if (ghost !== null) { ghost.style.left = `${event.clientX}px`; ghost.style.top = `${event.clientY + 6}px` }
    show(dropAt(press.id, lastY))
  }

  function endPress(): Press | null {
    const was = press
    if (ticker !== null) window.clearInterval(ticker)
    ticker = null
    ghost?.remove()
    ghost = null
    if (was !== null) {
      was.row.removeEventListener('pointermove', onMove)
      was.row.removeEventListener('pointerup', onUp)
      was.row.removeEventListener('pointercancel', onCancel)
      was.row.classList.remove('pl-grabbed')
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
    const item = kind.items().find((x) => x.id === id)
    if (drop.kind === 'reorder') kind.move(id, drop.index)
    else if (drop.kind === 'member' && kind.member !== undefined) {
      // the team is selected after, so its members — and the new one — show
      if (kind.member.do(id, drop.of)) selected = drop.of
    } else if (drop.kind === 'refused') {
      paint()
      const target = lists.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(drop.on)}"]`)
      if (target !== null) shake(target)
      return
    }
    if (drop.kind === 'merge' && kind.merge !== undefined && item !== undefined) {
      const winner = kind.items().find((x) => x.id === drop.into)
      const held = kind.merge.usage(id)
      if (winner !== undefined && kind.merge.do(id, drop.into)) {
        selected = drop.into
        host.say(mergeMessage(item.name, winner.name, held))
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
