// SPDX-License-Identifier: MIT
// The camp's lists, as `list-dialog.ts` opens them: what a Team is, what a
// Category is — their words, their verbs on the store, and for a Category the
// swatch whose palette is the one thing a Team has no use for.

import { inkOn } from '../board/ink.ts'
import { t } from '../i18n.ts'
import { usageKey } from '../messages.ts'
import { CATEGORY_PALETTE, NUMBERING_SCOPES, NUMBERING_STRATEGIES, PREFIX_MAX, responsiblesInOrder } from '../model.ts'
import type { NumberingScope, NumberingStrategy } from '../model.ts'
import type { EditorStore } from '../store.ts'
import { el, shake } from './dom.ts'
import { openListDialog } from './list-dialog.ts'
import type { ListHost, ListItem } from './list-dialog.ts'
import type { Responsible } from '../model.ts'

const activities = (n: number): string => t(usageKey(n), { n: String(n) })

export function openTeamsDialog(host: ListHost): void {
  const { store } = host
  openListDialog(host, {
    className: 'pl-teams',
    title: t('Camp teams'),
    add: t('New team…'),
    items: () => store.doc.teams,
    count: (id) => activities(store.teamUsage(id)),
    addItem: (name) => store.addTeam(name),
    rename: (id, name) => store.renameTeam(id, name),
    removeItem: (id) => store.removeTeam(id),
    move: (id, position) => store.moveTeam(id, position),
    sort: () => store.sortTeams(),
    merge: { do: (loser, winner) => store.mergeTeam(loser, winner), usage: (id) => store.teamUsage(id) },
    removeTitle: (name) => t('Remove the team “{name}”?', { name }),
    removeText: (id) => {
      const n = store.teamUsage(id)
      return n === 0 ? t('This team is on no activity.')
        : n === 1 ? t('This team is on 1 activity, which loses it.')
        : t('This team is on {n} activities, which lose it.', { n: String(n) })
    },
  })
}

/** The palette under a swatch, on the page rather than in the list that
 *  would clip it: twelve colours and « autre… », the native picker. Closes on
 *  a pick or a press anywhere else. */
function openPalette(anchor: HTMLElement, current: string, pick: (color: string) => void): void {
  const box = anchor.getBoundingClientRect()
  const palette = el('div', 'picasso-palette')
  palette.style.left = `${box.left}px`
  palette.style.top = `${box.bottom + 4}px`
  const close = (): void => { palette.remove(); document.removeEventListener('pointerdown', outside, true) }
  const outside = (event: PointerEvent): void => { if (!palette.contains(event.target as Node)) close() }
  for (const color of CATEGORY_PALETTE) {
    const swatch = document.createElement('button')
    swatch.type = 'button'
    swatch.className = color === current.toLowerCase() ? 'picasso-palette-swatch picasso-palette-on' : 'picasso-palette-swatch'
    swatch.style.background = color
    swatch.title = color
    swatch.addEventListener('click', () => { close(); pick(color) })
    palette.append(swatch)
  }
  const other = el('label', 'picasso-palette-other', t('other…'))
  const input = document.createElement('input')
  input.type = 'color'
  input.value = /^#[0-9a-f]{6}$/i.test(current) ? current : '#888888'
  input.addEventListener('change', () => { close(); pick(input.value) })
  other.append(input)
  palette.append(other)
  anchor.closest('dialog')?.append(palette)
  document.addEventListener('pointerdown', outside, true)
}

export function openCategoriesDialog(host: ListHost): void {
  const { store } = host
  openListDialog(host, {
    className: 'pl-categories',
    title: t('Categories'),
    add: t('New category…'),
    items: () => store.doc.categories,
    count: (id) => activities(store.categoryUsage(id)),
    addItem: (name) => store.addCategory(name),
    rename: (id, name) => store.renameCategory(id, name),
    removeItem: (id) => store.removeCategory(id),
    move: (id, position) => store.moveCategory(id, position),
    sort: () => store.sortCategories(),
    removeTitle: (name) => t('Remove the category “{name}”?', { name }),
    removeText: (id) => categoryCost(store, id),
    columns: ['3.4rem', 'minmax(7rem, 14rem)'],
    nameCol: 1,
    cells: (item, name, repaint) => {
      const category = store.doc.categories.find((c) => c.id === item.id)
      if (category === undefined) return [name]
      const swatch = document.createElement('button')
      swatch.type = 'button'
      swatch.className = 'pl-swatch'
      // the prefix its boxes carry, and nothing when it has none
      swatch.textContent = category.prefix ?? ''
      swatch.title = t('Change the colour')
      swatch.style.background = category.color
      // the ink a box of this colour will carry, so the preview is the box
      swatch.style.color = inkOn(category.color) === 'dark' ? '#1d1c1a' : '#fbfaf7'
      swatch.addEventListener('click', (event) => {
        event.stopPropagation()
        openPalette(swatch, category.color, (color) => { store.recolorCategory(item.id, color); repaint() })
      })
      return [swatch, name]
    },
    detail: (item, repaint) => categoryForm(store, item?.id ?? null, repaint),
  })
}

/** What deleting a Category costs, in both its counts (notes 332). */
function categoryCost(store: EditorStore, id: string): string {
  const used = store.categoryUsage(id)
  const entries = store.categoryLibraryCount(id)
  const lines = [
    used === 0 ? t('No activity is of this category.')
      : used === 1 ? t('1 activity loses its colour and its number.')
      : t('{n} activities lose their colour and their number.', { n: String(used) }),
  ]
  if (entries > 0) {
    lines.push(entries === 1 ? t('1 library entry is deleted with it.') : t('{n} library entries are deleted with it.', { n: String(entries) }))
  }
  return lines.join(' ')
}

const STRATEGY_WORDS: Record<NumberingStrategy, string> = {
  'day-number': 'Per day, in digits (AC 6.2)',
  'day-letter': 'Per day, in letters (AC 6.B)',
  'camp-letter': 'Across the camp, in letters (AC C)',
  'camp-number': 'Across the camp, in digits (AC 9)',
}
const SCOPE_WORDS: Record<NumberingScope, string> = {
  day: 'Together across the day’s tracks',
  track: 'Restarting on each track',
}

function choice(label: string, options: [string, string][], value: string, locked: boolean, change: (value: string) => void): HTMLElement {
  const field = el('label', locked ? 'pl-field pl-locked' : 'pl-field', label)
  const select = document.createElement('select')
  select.disabled = locked
  for (const [v, text] of options) {
    const option = document.createElement('option')
    option.value = v
    option.textContent = text
    select.append(option)
  }
  select.value = value
  select.addEventListener('change', () => { change(select.value) })
  field.append(select)
  return field
}

/** A Category's prefix and numbering (notes 346, 347): the prefix is its own
 *  field, shown with or without numbering; the numbering's strategy, scope and
 *  starting Day are ALWAYS there — the dialog does not change height — and
 *  locked until there is something to say them about, or a strategy to scope.
 *  The starting Day is written only when it is not the first, which is what an
 *  absent one means. */
function categoryForm(store: EditorStore, id: string | null, repaint: () => void): HTMLElement {
  const category = id === null ? undefined : store.doc.categories.find((c) => c.id === id)
  const form = el('div', 'pl-form')
  const live = category !== undefined
  const prefixField = el('label', 'pl-field', t('Prefix'))
  const prefix = document.createElement('input')
  prefix.type = 'text'
  prefix.autocomplete = 'off'
  prefix.disabled = !live
  prefix.maxLength = PREFIX_MAX
  prefix.value = category?.prefix ?? ''
  const commit = (): void => { if (category !== undefined && store.setCategoryPrefix(category.id, prefix.value.trim())) repaint() }
  prefix.addEventListener('keydown', (event) => {
    event.stopPropagation()
    if (event.key === 'Enter') { event.preventDefault(); commit() }
  })
  prefix.addEventListener('change', commit)
  prefixField.append(prefix)
  form.append(prefixField)

  const numbering = category?.numbering
  const days = store.doc.days
  const first = days[0].id
  const strategy = choice(t('Numbering'),
    [['', t('None')], ...NUMBERING_STRATEGIES.map((s): [string, string] => [s, t(STRATEGY_WORDS[s])])],
    numbering?.strategy ?? '', !live,
    (value) => {
      if (category === undefined) return
      const next = value === '' ? null : { ...(numbering ?? { scope: 'day' as const }), strategy: value as NumberingStrategy }
      if (store.setCategoryNumbering(category.id, next)) repaint()
    })
  const scope = choice(t('Count'), NUMBERING_SCOPES.map((s): [string, string] => [s, t(SCOPE_WORDS[s])]),
    numbering?.scope ?? 'day', numbering === undefined,
    (value) => { if (category !== undefined && numbering !== undefined && store.setCategoryNumbering(category.id, { ...numbering, scope: value as NumberingScope })) repaint() })
  const from = choice(t('Count from'), days.map((d, i): [string, string] => [d.id, t('Day {n}', { n: String(i + 1) })]),
    numbering?.anchorDayId ?? first, numbering === undefined,
    (value) => {
      if (category === undefined || numbering === undefined) return
      const { anchorDayId: _drop, ...rest } = numbering
      if (store.setCategoryNumbering(category.id, value === first ? rest : { ...rest, anchorDayId: value })) repaint()
    })
  form.append(strategy, scope, from)
  return form
}

const PEOPLE = 'people'
const TEAMS = 'teams'

/** What a Responsible is called when a word is wanted: its name, or its
 *  abbreviation when it has none. */
const called = (r: Responsible): string => (r.name !== '' ? r.name : r.abbrev)

/** A cell of a Responsible's row: a field that writes on leaving, says no with
 *  the shake and puts the old text back. An entry with no name is marked on
 *  its name field (editors notes 345): the app mints those, and this is where
 *  they are mended. */
function responsibleCell(
  value: string, placeholder: string, write: (value: string) => boolean, className = '', floor?: string,
): HTMLInputElement {
  const input = document.createElement('input')
  input.type = 'text'
  input.className = `pl-input ${className}`.trim()
  input.autocomplete = 'off'
  input.value = value
  input.placeholder = placeholder
  let held = value
  // a field that fits what it holds: no narrower than `floor`, no wider than
  // its column (the stylesheet's max-width) — the column keeps its own width
  const size = (): void => {
    if (floor === undefined) return
    const chars = [...input.value].length + 1
    input.style.width = `max(${floor}, calc(${chars}ch + 0.7rem))`
  }
  if (floor !== undefined) input.style.justifySelf = 'start'
  size()
  input.addEventListener('keydown', (event) => {
    event.stopPropagation()
    if (event.key === 'Enter') { event.preventDefault(); input.blur() }
    else if (event.key === 'Escape') { event.preventDefault(); input.value = held; input.blur(); size() }
  })
  input.addEventListener('input', () => { input.classList.remove('activity-card-refused'); size() })
  input.addEventListener('change', () => {
    const next = input.value.trim()
    if (next === held) return
    if (write(next)) { held = next; input.value = next } else { shake(input); input.value = held }
    size()
  })
  return input
}

/** The widths of the three fields of a Responsible's row: each as wide as the
 *  longest text it holds in the camp, between a floor and a ceiling — so a long
 *  role is read whole and the spare room of the row stays grabbable. */
/** A column's floor and ceiling, in characters of the fields' own font. The
 *  abbreviation is never cut for any real one: its ceiling is only a guard
 *  against a pasted paragraph. */
const ABBREV_COLUMN = { min: 10, max: 42 }
const NAME_COLUMN = { min: 18, max: 28 }
const ROLE_COLUMN = { min: 4, max: 26 }

function responsibleColumns(all: readonly Responsible[]): string[] {
  const fit = (texts: string[], { min, max }: { min: number; max: number }): string => {
    const longest = Math.max(0, ...texts.map((x) => [...x].length))
    return `calc(${Math.min(max, Math.max(min, longest + 2))}ch + 0.7rem)`
  }
  return [
    fit(all.map((r) => r.abbrev), ABBREV_COLUMN),
    fit(all.map((r) => r.name), NAME_COLUMN),
    fit(all.map((r) => r.role ?? ''), ROLE_COLUMN),
  ]
}

export function openResponsiblesDialog(host: ListHost): void {
  const { store } = host
  const find = (id: string) => store.doc.responsibles.find((r) => r.id === id)

  /** A team's members, inline under its row, each with a ✕ and a select to
   *  add one — a person or another team. */
  const members = (item: ListItem, repaint: () => void): HTMLElement | null => {
    const team = find(item.id)
    if (team === undefined || team.isTeam !== true) return null
    const line = el('div', 'pl-members')
    line.dataset.nodrag = ''
    line.append(el('span', 'pl-members-title', t('Members')))
    for (const id of team.members ?? []) {
      const member = find(id)
      if (member === undefined) continue
      const chip = el('span', 'pl-chip')
      const out = document.createElement('button')
      out.type = 'button'
      out.className = 'pl-chip-out'
      out.title = t('Remove from the team')
      out.textContent = '×'
      out.addEventListener('click', () => { store.removeResponsibleMember(team.id, id); repaint() })
      chip.append(el('span', '', called(member) === '' ? t('(unnamed)') : called(member)), out)
      line.append(chip)
    }
    const addable = store.doc.responsibles.filter((r) => r.id !== team.id && !(team.members ?? []).includes(r.id))
    if (addable.length > 0) {
      const select = document.createElement('select')
      select.className = 'pl-add-member'
      select.append(new Option(t('Add a member…'), ''))
      for (const r of addable) select.append(new Option(called(r) === '' ? t('(unnamed)') : called(r), r.id))
      select.addEventListener('change', () => { if (select.value !== '') { store.addResponsibleMember(team.id, select.value); repaint() } })
      line.append(select)
    }
    return line
  }

  openListDialog(host, {
    className: 'pl-responsibles',
    title: t('Responsibles'),
    add: t('New person…'),
    sections: [
      { id: PEOPLE, title: t('People'), add: t('New person…'), hint: t('Drag to reorder, merge two people, or add a person to a team.') },
      { id: TEAMS, title: t('Teams of responsibles'), add: t('New team of responsibles…') },
    ],
    // people above, teams below, each in the document's order
    items: () => responsiblesInOrder(store.doc)
      .map((r): ListItem => ({ id: r.id, name: called(r) === '' ? t('(unnamed)') : called(r), section: r.isTeam === true ? TEAMS : PEOPLE })),
    count: (id) => activities(store.responsibleUsage(id)),
    addItem: (name, section) => store.addResponsible(name, section === TEAMS),
    removeItem: (id) => store.removeResponsible(id),
    move: (id, position) => store.moveResponsible(id, position),
    sort: () => store.sortResponsibles(),
    merge: { do: (loser, winner) => store.mergeResponsible(loser, winner), usage: (id) => store.responsibleUsage(id) },
    member: { rules: { [PEOPLE]: TEAMS }, do: (memberId, teamId) => store.addResponsibleMember(teamId, memberId) },
    removeTitle: (name) => t('Remove “{name}”?', { name }),
    removeText: (id) => {
      const n = store.responsibleUsage(id)
      return n === 0 ? t('This entry is on no activity.')
        : n === 1 ? t('This entry is on 1 activity, which loses it.')
        : t('This entry is on {n} activities, which lose it.', { n: String(n) })
    },
    columns: () => responsibleColumns(store.doc.responsibles),
    nameCol: 1,
    heads: [t('Abbreviation'), t('Name'), t('Role')],
    cells: (item) => {
      const r = find(item.id)
      if (r === undefined) return []
      const missing = r.name === ''
      return [
        responsibleCell(r.abbrev, '', (v) => store.editResponsible(r.id, { abbrev: v }), '', 'calc(5ch + 0.7rem)'),
        responsibleCell(r.name, t('name missing'), (v) => store.editResponsible(r.id, { name: v }), missing ? 'pl-missing' : '', '60%'),
        responsibleCell(r.role ?? '', '', (v) => store.editResponsible(r.id, { role: v })),
      ]
    },
    sub: members,
    foot: () => {
      const label = el('label', 'pl-check')
      const box = document.createElement('input')
      box.type = 'checkbox'
      box.checked = store.doc.view?.responsibleCounts === true
      box.addEventListener('change', () => { store.setResponsibleCounts(box.checked) })
      label.append(box, document.createTextNode(` ${t('Show the activity count on the printed list')}`))
      return label
    },
  })
}
