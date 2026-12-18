// SPDX-License-Identifier: MIT
// The Board on screen: a thin pass over layoutBoard's data.
//
// Deliberately dumb. Every geometric decision was already made in layout.ts
// in minutes and column indices; an activity's rectangle comes from
// `boxRect` beside it, and the only arithmetic left here is the time axis's
// own minutes × pixels-per-minute. Phone mode and the print path will paint
// the SAME layout with their own scale and their own markup, which is why
// this has no test seam: its failures are visual, and asserting on its
// markup would freeze choices those surfaces will want to make differently
// (spec: .scratch/picasso-board-render/).
//
// HTML, never canvas — the PDF comes from the browser's print dialog, and a
// canvas prints as a bitmap (docs/adr/0001).
//
// Why the two sticky parts are NOT cells of one CSS grid: a sticky grid item
// is confined to its own grid area, so a header cell could never follow the
// scroll past its row, nor the time axis past its column. The header band
// and the body are therefore two siblings sharing one column template, each
// with a sticky piece whose containing block spans the whole board.

import { t } from '../i18n.ts'
import { usageKey } from '../messages.ts'
import { icon } from '../chrome/icons.ts'
import { BLOCK_NAMES } from '../menu.ts'
import type { BlockPlace } from '../model.ts'
import { inkFor } from '../sync/peer-colors.ts'
import type { BoxMark } from '../sync/peers-on-board.ts'
import { parseMarkdown } from './markdown.ts'
import type { Block, Inline } from './markdown.ts'
import { boxRect, boxRows } from './layout.ts'
import type { BoardAnnotation, BoardBlock, BoardBox, BoardLayout, BoardMode } from './layout.ts'

/** A count of rows, as the stylesheet's own vocabulary: it multiplies by
 *  `--row-height` (notes 240), so this file holds no pixels and no zoom. */
const rows = (n: number) => String(n)

function el(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag)
  node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

/** The ring and the glow a selected activity wears, which the stylesheet
 *  owns (notes 15). */
const SELECTED = 'board-box-sel'

/** What the READER's surface knows that the geometry does not: which
 *  activities are selected. Not part of `BoardLayout` on purpose — a
 *  selection is reader state, not document geometry, and putting it there
 *  would make edit mode's layout differ from show mode's, which the
 *  add-only invariant forbids (tests/mode.test.ts). */
export interface BoardView {
  selected?: readonly string[]
  /** Which mode the board is being read in. It changes no geometry — the
   *  add-only invariant is about `BoardLayout`, and nothing here touches it
   *  — only what the markup says about itself, so that the stylesheet can
   *  offer a grab cursor where there is something to grab. */
  mode?: BoardMode
}

/** The Board for `layout` — the scrollable grid, with the blocks placed
 *  around it where the document says. */
export function paintBoard(layout: BoardLayout, view: BoardView = {}): HTMLElement {
  const frame = el('div', 'board-frame')
  if (view.mode === 'edit') frame.classList.add('board-editing')
  const board = el('div', 'board')
  // one column template for header and body, so they can never disagree;
  // `repeat(0, …)` is invalid CSS, hence the guard
  const count = layout.columns.length
  // a width is the Track's own, in character widths; absent, the stylesheet's
  board.style.setProperty('--board-columns', count > 0
    ? layout.columns.map((c) => (c.width === null ? 'var(--board-col-width)' : `calc(${c.width} * 1ch)`)).join(' ')
    : 'none')
  if (layout.axisWidth !== null) board.style.setProperty('--board-axis-width', `calc(${layout.axisWidth} * 1ch)`)
  if (layout.background !== null) board.style.setProperty('--board-bg', layout.background)
  if (layout.rowHeight !== null) board.style.setProperty('--row-height', `calc(${layout.rowHeight} * var(--u))`)
  const opensDay = (column: number) => layout.columns[column]?.dayStart === true

  // ── header band: row labels in the corner, cells over the columns ──
  const head = el('div', 'board-head')
  // the band owns the rows: the corner and the cells are subgrids of them
  board.style.setProperty('--header-rows', String(Math.max(layout.headerRows.length, 1)))
  const corner = el('div', 'board-corner')
  const headCols = el('div', 'board-head-cols')
  const marks = new Map((layout.hiddenMarkers ?? []).map((m) => [m.column, m]))
  layout.headerRows.forEach((row, r) => {
    const label = el('div', 'board-row-label', row.label)
    label.title = row.label
    // in edit mode the corner can say which row a right-click is on, and the
    // menu's rename edits the label where it stands
    if (view.mode === 'edit' && row.fieldId !== undefined) {
      label.dataset.fieldId = row.fieldId
      label.dataset.labelCell = JSON.stringify({ kind: 'field-name', fieldId: row.fieldId })
    }
    corner.append(label)
    for (const cell of row.cells) {
      const node = el('div', `board-cell board-cell-${row.kind}`, cell.text)
      // a narrow cell ellipsizes; the whole value is one hover away
      node.title = cell.text
      // what this Day does not show, said at the end of its Track row: inside
      // the cell, so no column is added and nothing moves (notes 258)
      const marker = row.kind === 'track' ? marks.get(cell.firstColumn) : undefined
      if (marker !== undefined) {
        node.classList.add('board-cell-marked')
        // the count, not the names: the tooltip has them
        const names = marker.tracks.map((x) => x.label === '' ? '—' : x.label).join(', ')
        const mark = el('span', 'board-hidden-mark', `+${marker.tracks.length}`)
        mark.title = t('Hidden this day: {names}', { names })
        node.append(mark)
      }
      // a cell that can be typed into, in edit mode only: the shell reads the
      // target off the node it was pressed on
      if (view.mode === 'edit' && cell.edit !== undefined) {
        node.dataset.cell = JSON.stringify(cell.edit)
        node.classList.add('board-cell-editable')
      }
      node.style.gridArea = `${r + 1} / ${cell.firstColumn + 1} / ${r + 2} / span ${cell.span}`
      if (opensDay(cell.firstColumn)) node.classList.add('board-day-start')
      headCols.append(node)
    }
  })
  // The edges to pull, in edit mode only: one per column, over the band's
  // whole height rather than beside a name, on the very template the band
  // and the body share. Each says which Track it belongs to and which column
  // it ends, when the editor asks.
  if (view.mode === 'edit') {
    const grips = el('div', 'board-grips')
    for (const column of layout.columns) {
      const grip = el('div', 'board-grip')
      grip.dataset.trackId = column.trackId
      grip.dataset.column = String(column.index)
      grip.style.gridColumn = `${column.index + 1}`
      grips.append(grip)
    }
    headCols.append(grips)
  }
  // the time axis's own edge, pulled the same way
  if (view.mode === 'edit') {
    const grip = el('div', 'board-grip board-grip-axis')
    grip.dataset.axis = ''
    corner.append(grip)
  }
  // The stubs of Day at each end, edit mode only: beside the columns, never
  // among them — they are no `.board-col`, so nothing that measures the real
  // columns can take one for a column (notes 257).
  const phantoms = layout.phantomDays ?? []
  const stub = (place: 'before' | 'after', withPlus: boolean): HTMLElement => {
    const node = el('div', `board-phantom board-phantom-${place}`)
    node.dataset.place = place
    node.title = place === 'before' ? t('Add a day at the beginning') : t('Add a day at the end')
    // the + lives in the planning's part, where it stays centred in the view
    if (withPlus) node.append(el('span', 'board-phantom-plus', '+'))
    return node
  }
  if (phantoms.length > 0) head.classList.add('board-head-phantoms')
  head.append(corner)
  if (phantoms.some((p) => p.place === 'before')) head.append(stub('before', false))
  head.append(headCols)
  if (phantoms.some((p) => p.place === 'after')) head.append(stub('after', false))

  // ── body: time axis + columns ──
  const body = el('div', 'board-body')
  body.style.setProperty('--height-rows', rows(layout.spanMinutes / layout.slotMinutes))

  const axis = el('div', 'board-axis')
  const lines = el('div', 'board-lines')
  for (const line of layout.gridlines) {
    const rule = el('div', line.hour ? 'board-line board-line-hour' : 'board-line')
    rule.style.setProperty('--offset-rows', rows(line.offset / layout.slotMinutes))
    lines.append(rule)
    axis.append(rule.cloneNode())
    if (line.hour) {
      const label = el('div', 'board-time', line.time)
      label.style.setProperty('--offset-rows', rows(line.offset / layout.slotMinutes))
      axis.append(label)
    }
  }

  const cols = el('div', 'board-cols')
  cols.append(lines)
  for (const column of layout.columns) {
    const col = el('div', 'board-col')
    col.style.gridColumn = `${column.index + 1}`
    if (column.dayStart) col.classList.add('board-day-start')
    // alternate Days tinted, so twelve Days read as twelve blocks
    if (column.dayOrdinal % 2 === 0) col.classList.add('board-day-even')
    cols.append(col)
  }
  const selected = new Set(view.selected ?? [])
  for (const box of layout.boxes) cols.append(paintBox(box, layout.slotMinutes, selected, view.mode === 'edit'))
  // after the boxes: document order alone puts an annotation on top of them
  for (const note of layout.annotations) cols.append(paintAnnotation(note, layout.slotMinutes, selected, view.mode === 'edit'))
  body.append(axis)
  if (phantoms.some((p) => p.place === 'before')) body.append(stub('before', true))
  body.append(cols)
  if (phantoms.some((p) => p.place === 'after')) body.append(stub('after', true))
  board.append(head, body)

  // ── blocks, each in the area the document placed it ──
  const editing = view.mode === 'edit'
  const areas = new Map<string, HTMLElement>()
  const areaOf = (place: BlockPlace): HTMLElement => {
    let area = areas.get(place)
    if (!area) {
      area = el('div', `board-blocks board-blocks-${place}`)
      area.dataset.place = place
      // the document's size for this panel, when it chose one: a variable the
      // stylesheet reads, so the narrow-window rule can still override it
      const size = layout.panels[place]
      if (size !== null) {
        if (place === 'left' || place === 'right') area.style.setProperty('--panel-w', `${size}ch`)
        else { area.style.setProperty('--panel-h', `${size}em`); area.style.setProperty('--panel-maxh', 'none') }
      }
      areas.set(place, area)
    }
    return area
  }
  for (const block of layout.blocks) areaOf(block.place).append(paintBlock(block, editing))
  // In Édition each panel that holds something can be pulled by its inner edge
  const grips: HTMLElement[] = []
  if (editing) {
    for (const place of areas.keys()) {
      const grip = el('div', `board-panel-grip board-panel-grip-${place}`)
      grip.dataset.place = place
      grips.push(grip)
    }
  }
  // a planning with no Days would be an empty frame that looks broken:
  // it says so instead
  const main = layout.days.length > 0 ? board : el('p', 'board-empty', t('This planning has no days yet.'))
  frame.append(main, ...areas.values(), ...grips)
  return frame
}

/** One annotation: its words, over its column or its Day's columns, and
 *  nothing else — no box, no fill, no handles. `data-activity-id` carries its
 *  id as an activity's box does, so that the selection treats both alike. */
function paintAnnotation(note: BoardAnnotation, slotMinutes: number, selected: ReadonlySet<string>, editing: boolean): HTMLElement {
  const node = el('div', `board-note board-note-${note.align}`)
  // the text goes in an element of its OWN, which is what clips it: the node
  // cannot, its edge handles overflow it by three pixels (as a box's do)
  node.append(el('div', 'board-note-content', note.text))
  node.dataset.activityId = note.annotationId
  if (selected.has(note.annotationId)) node.classList.add(SELECTED)
  node.style.gridColumn = `${note.column + 1} / span ${note.span}`
  node.style.setProperty('--offset-rows', rows(note.offset / slotMinutes))
  node.style.setProperty('--height-rows', rows(note.height / slotMinutes))
  // the same four edges an activity's box has: top and bottom resize, a side
  // flips between a Track and the whole Day
  if (editing) paintHandles(node)
  return node
}

/** One activity: a grid item over its column — or its Day's columns, for a
 *  band — pushed down by its offset and across by its lane. Boxes arrive
 *  bands first, so document order alone puts a timeline's box on top.
 *
 *  Where it goes is `boxRect`'s answer, not this function's; what is left
 *  here is the stylesheet's own vocabulary — CSS counts its grid lines from
 *  1, and its columns carry a 1px rule the first lane has to clear. */
function paintBox(box: BoardBox, slotMinutes: number, selected: ReadonlySet<string>, editing: boolean): HTMLElement {
  // only the columns and the lane come from the rectangle: its pixels are
  // the stylesheet's, from the rows below
  const rect = boxRect(box, 1)
  const at = boxRows(box, slotMinutes)
  const node = el('div', box.ink === null ? 'board-box board-box-plain' : `board-box board-ink-${box.ink}`)
  // what did I grab, when the editor asks: a DOM question, answered by the
  // DOM — where it lands is arithmetic and stays arithmetic
  node.dataset.activityId = box.activityId
  if (selected.has(box.activityId)) node.classList.add(SELECTED)
  node.style.gridColumn = `${rect.column + 1} / span ${rect.span}`
  if (box.common) node.classList.add('board-box-band')
  if (box.inset) node.classList.add('board-box-inset')
  // the stylesheet trims a gutter off every side of this rectangle
  node.style.setProperty('--offset-rows', rows(at.top))
  node.style.setProperty('--height-rows', rows(at.height))
  // its lane, as a fraction of its span: percentages of a grid item's
  // margin and width resolve against its grid area, i.e. its columns
  node.style.setProperty('--lane', String(rect.lane))
  node.style.setProperty('--lanes', String(rect.lanes))
  // the column's own 1px left border takes room in its grid area: the
  // first lane starts after it, so the gutter is measured from the line
  node.style.setProperty('--edge', rect.lane === 0 ? '1px' : '0px')
  if (rect.labelShift > 0) node.style.setProperty('--label-shift', String(rect.labelShift))
  if (box.color === 'transparent') node.classList.add('board-box-text')
  else if (box.color !== null) node.style.background = box.color

  // The text goes in an element of its OWN, which is what clips it. The box
  // cannot: its edge handles overflow it by three pixels, and a box clipping
  // itself would clip them away with the words (notes 78).
  const content = el('div', 'board-box-content')
  const title = el('div', 'board-box-title')
  if (box.number !== null) title.append(el('span', 'board-box-number', box.number), ' ')
  // An unnamed activity — one just created, before anything has named it —
  // shows NOTHING, not a placeholder word: a translated one would put
  // "Activité" in a French reader's file and "New activity" in an English
  // one, and the interface's language never enters the document format
  // (PLATFORM.md §3, notes 89). So the empty label is what the document
  // carries, and this is the one branch it costs.
  if (box.label !== '') title.append(box.label)
  content.append(title)
  // two blocks, Responsibles then Teams; the stylesheet decides whether they
  // stack or share the width, by the box's own height (notes 204)
  const responsibles = box.responsibles.join(', ')
  const teams = box.teams.join(', ')
  if (responsibles !== '' || teams !== '') {
    // its own element: a container query styles what is INSIDE the container,
    // never the container itself, and the arrangement is the people's
    const people = el('div', 'board-box-people')
    if (responsibles !== '') people.append(el('div', 'board-box-who board-box-responsibles', responsibles))
    if (teams !== '') people.append(el('div', 'board-box-who board-box-teams', teams))
    content.append(people)
  }
  node.append(content)
  if (editing) paintHandles(node)
  // a short box clips its text; the whole of it is one hover away
  node.title = [box.number, box.label].filter((x) => x !== null && x !== '').join(' ')
    + (responsibles === '' ? '' : `\n${responsibles}`) + (teams === '' ? '' : `\n${teams}`)
  return node
}

/**
 * The four edges of a box, as elements.
 *
 * ELEMENTS, and not regions computed from the box's rectangle: aiming at an
 * edge a reader can see misses it by a pixel or two OUTWARD, so arithmetic
 * handles turned the resize into a deselection every few tries — tried by
 * hand at the foundation's prototype and rejected there (notes 78). These
 * overflow their box by three pixels, which is where that hand actually
 * lands, and the stylesheet keeps them thin enough that a one-slot activity
 * still has a body left to grab by.
 *
 * Invisible in every state, deliberately. What announces them is the resize
 * cursor, which costs nothing and is already a convention; a permanent mark
 * on a selected box would compete with the ring and the glow (notes 101).
 *
 * Present on EVERY box in edit mode rather than created on selection: the
 * press that selects an activity has to be able to grab its edge in the same
 * motion (notes 87).
 *
 * The sides come last, so they win the corners: a side handle keeps its whole
 * height that way, which is what a one-slot activity has little enough of,
 * while the top and bottom give up fourteen pixels at each end of a column's
 * width and do not miss them.
 */
function paintHandles(node: HTMLElement): void {
  for (const edge of ['top', 'bottom', 'left', 'right']) {
    const handle = el('div', `board-handle board-handle-${edge}`)
    // which edge, when the editor asks — the same DOM question as
    // `data-activity-id` above, answered the same way
    handle.dataset.handle = edge
    node.append(handle)
  }
}

/**
 * Move the ring onto `ids`, in place. Repainting would do as well and is
 * what every other change does — but not for a selection: the board is a
 * scroller, and replacing it would send a reader who clicked an activity on
 * Thursday back to Monday. (It is also the node the drag's pointer capture
 * will be held on, which is a repaint that must not happen at all — spec,
 * story 59.)
 */
export function markSelection(root: HTMLElement, ids: readonly string[]): void {
  const selected = new Set(ids)
  for (const node of root.querySelectorAll<HTMLElement>('.board-box, .board-note')) {
    const id = node.dataset.activityId
    node.classList.toggle(SELECTED, id !== undefined && selected.has(id))
  }
}

/**
 * Colleagues' rings and bubbles, in place (sync, ticket 08). `boxes` is what
 * `peersOnBoard` decided — this only copies it onto nodes: an overlay child
 * (`pointer-events: none`, so a press still reaches the box) carrying one ring
 * per person, and one bubble per person who has their bubble on this box,
 * stacked upward in the order given. A box is touched only when what it wears
 * has changed, so a presence beat that says nothing new does no DOM work. It
 * never moves anything: no animation, no blinking.
 */
export function markPeers(root: HTMLElement, boxes: ReadonlyMap<string, BoxMark>): void {
  for (const node of root.querySelectorAll<HTMLElement>('.board-box, .board-note')) {
    const id = node.dataset.activityId
    const mark = id === undefined ? undefined : boxes.get(id)
    const key = mark === undefined ? '' : JSON.stringify(mark)
    if ((node.dataset.peers ?? '') === key) continue
    node.querySelector(':scope > .board-peers')?.remove()
    node.classList.toggle('board-box-peer', mark !== undefined)
    if (mark === undefined) { delete node.dataset.peers; continue }
    node.dataset.peers = key
    const overlay = el('div', 'board-peers')
    overlay.ariaHidden = 'true'
    overlay.style.boxShadow = mark.rings.map((r, i) => `0 0 0 ${2 * (i + 1)}px ${r.color}`).join(', ')
    mark.bubbles.forEach((bubble, i) => {
      const chip = el('div', 'board-peer-bubble', bubble.name || t('Guest'))
      chip.style.background = bubble.color
      chip.style.color = inkFor(bubble.color)
      chip.style.setProperty('--stack', String(i))
      overlay.append(chip)
    })
    node.append(overlay)
  }
}

/** One block. Its place IS its orientation: beside the grid it is a list,
 *  above or below it a strip — the stylesheet reads the class. */
export function paintBlock(block: BoardBlock, editing: boolean): HTMLElement {
  const side = block.place === 'left' || block.place === 'right'
  const node = el('section', `board-block board-block-${block.kind} ${side ? 'board-block-list' : 'board-block-strip'}`)
  node.dataset.bloc = block.kind
  const title = el('div', 'board-block-head')
  title.append(el('h2', 'board-block-title', t(BLOCK_NAMES[block.kind])))
  // the two blocs that fill themselves are edited in their own editor, which
  // this button opens (notes 309)
  if (editing && (block.kind === 'legend' || block.kind === 'responsibles' || block.kind === 'teams')) {
    const edit = el('button', 'board-block-edit picasso-iconbtn') as HTMLButtonElement
    edit.type = 'button'
    edit.append(icon('edit'))
    edit.title = edit.ariaLabel = t('Edit')
    title.append(edit)
  }
  if (editing) {
    // the ✕ that hides the bloc, and the title to take it by: both in Édition
    // only, always there (notes 305, amended)
    title.classList.add('board-block-grab')
    const remove = el('button', 'board-block-remove picasso-iconbtn', '✕') as HTMLButtonElement
    remove.type = 'button'
    remove.title = remove.ariaLabel = t('Hide this bloc')
    title.append(remove)
  }
  node.append(title)
  const list = el('ul', 'board-block-entries')
  const item = () => list.appendChild(el('li', 'board-block-entry'))
  switch (block.kind) {
    case 'legend':
      for (const entry of block.entries) {
        const li = item()
        const swatch = el('span', `board-swatch board-ink-${entry.ink}`, entry.prefix ?? '')
        swatch.style.background = entry.color
        li.append(swatch, el('span', '', entry.name))
      }
      break
    case 'responsibles':
      for (const entry of block.entries) {
        const li = item()
        li.append(el('strong', 'board-abbrev', entry.abbrev), el('span', '', entry.name))
        if (entry.members.length > 0) li.append(el('span', 'board-muted', `(${entry.members.join(', ')})`))
        if (entry.role !== null) li.append(el('span', 'board-muted', entry.role))
        if (entry.count !== null) li.append(el('span', 'board-muted board-count', t(usageKey(entry.count), { n: String(entry.count) })))
      }
      break
    case 'teams':
      for (const entry of block.entries) {
        const li = item()
        li.append(el('span', '', entry.name))
        if (entry.count !== null) li.append(el('span', 'board-muted board-count', t(usageKey(entry.count), { n: String(entry.count) })))
      }
      break
    case 'metadata':
      for (const entry of block.entries) {
        // a value is typed where it is read, in Édition: the only place a
        // planning field's value is edited (notes 310)
        const value = el('span', editing ? 'board-block-value board-cell-editable' : 'board-block-value', entry.text)
        if (editing) value.dataset.cell = JSON.stringify({ kind: 'planning', fieldId: entry.fieldId })
        item().append(el('span', 'board-muted', entry.name), value)
      }
      break
    case 'notes':
      list.append(paintNotes(block.text, editing))
      break
  }
  node.append(list)
  return node
}

/** The Notes bloc's body: the rendered note, and — in Édition — the textarea
 *  that takes its place while it is focused (the shell swaps them). */
function paintNotes(text: string, editing: boolean): HTMLElement {
  const item = el('li', 'board-block-entry board-block-note')
  const shown = el('div', 'board-notes-view')
  const tree = parseMarkdown(text)
  shown.append(...paintMarkdown(tree))
  if (editing) {
    shown.tabIndex = 0
    shown.dataset.notes = ''
    if (tree.length === 0) shown.append(el('span', 'board-muted', t('Click to write a note')))
    const input = el('textarea', 'board-notes-input') as HTMLTextAreaElement
    input.value = text
    input.dataset.original = text
    input.placeholder = t('Markdown: # title, **bold**, - list, - [ ] task')
    input.spellcheck = true
    item.append(shown, input)
  } else item.append(shown)
  return item
}

/** A markdown tree as nodes — `createElement` and `textContent` only, so what
 *  a note holds can never be anything but text, and a link only ever has an
 *  address the renderer let through. */
function paintMarkdown(blocks: readonly Block[]): HTMLElement[] {
  const inline = (parts: readonly Inline[], into: HTMLElement): void => {
    for (const part of parts) {
      switch (part.t) {
        case 'text': into.append(document.createTextNode(part.text)); break
        case 'br': into.append(document.createElement('br')); break
        case 'code': into.append(el('code', '', part.text)); break
        case 'strong': { const n = el('strong', ''); inline(part.children, n); into.append(n); break }
        case 'em': { const n = el('em', ''); inline(part.children, n); into.append(n); break }
        case 'link': {
          const a = el('a', '') as HTMLAnchorElement
          a.href = part.href
          a.target = '_blank'
          a.rel = 'noopener noreferrer'
          inline(part.children, a)
          into.append(a)
          break
        }
      }
    }
  }
  const items = (list: Extract<Block, { t: 'list' }>): HTMLElement => {
    const node = el(list.ordered ? 'ol' : 'ul', 'board-md-list')
    for (const item of list.items) {
      const li = el('li', item.checked === null ? '' : 'board-md-task')
      if (item.checked !== null) li.append(el('span', 'board-md-box', item.checked ? '☑' : '☐'))
      inline(item.inline, li)
      li.append(...paintMarkdown(item.children))
      node.append(li)
    }
    return node
  }
  return blocks.map((block): HTMLElement => {
    switch (block.t) {
      case 'heading': { const n = el(`h${block.level + 2}`, 'board-md-heading'); inline(block.inline, n); return n }
      case 'para': { const n = el('p', 'board-md-para'); inline(block.inline, n); return n }
      case 'list': return items(block)
      case 'quote': { const n = el('blockquote', 'board-md-quote'); n.append(...paintMarkdown(block.blocks)); return n }
      case 'rule': return el('hr', 'board-md-rule')
    }
  })
}
