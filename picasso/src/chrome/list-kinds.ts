// SPDX-License-Identifier: MIT
// The camp's lists, as `list-dialog.ts` opens them: what a Team is, what a
// Category is — their words, their verbs on the store, and for a Category the
// swatch whose palette is the one thing a Team has no use for.

import { inkOn } from '../board/ink.ts'
import { t } from '../i18n.ts'
import { usageKey } from '../messages.ts'
import { CATEGORY_PALETTE, NUMBERING_SCOPES, NUMBERING_STRATEGIES } from '../model.ts'
import type { NumberingScope, NumberingStrategy } from '../model.ts'
import type { EditorStore } from '../store.ts'
import { el, shake } from './dom.ts'
import { openListDialog } from './list-dialog.ts'
import type { ListHost, ListItem, ListKind } from './list-dialog.ts'
import type { Responsible } from '../model.ts'

const activities = (n: number): string => t(usageKey(n), { n: String(n) })

export function openTeamsDialog(host: ListHost): void {
  const { store } = host
  openListDialog(host, {
    className: 'picasso-teams-kind',
    title: t('Camp teams'),
    add: t('Add a team'),
    remove: t('Remove the team'),
    none: t('No teams yet.'),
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
  const kind: ListKind = {
    className: 'picasso-categories-kind',
    title: t('Categories'),
    add: t('Add a category'),
    remove: t('Remove the category'),
    none: t('No categories yet.'),
    items: () => store.doc.categories,
    count: (id) => activities(store.categoryUsage(id)),
    addItem: (name) => store.addCategory(name),
    rename: (id, name) => store.renameCategory(id, name),
    removeItem: (id) => store.removeCategory(id),
    move: (id, position) => store.moveCategory(id, position),
    sort: () => store.sortCategories(),
    removeTitle: (name) => t('Remove the category “{name}”?', { name }),
    removeText: (id) => categoryCost(store, id),
    detail: (item, repaint) => (item === null ? null : categoryForm(store, item.id, repaint)),
    decorate: (row, item, repaint) => {
      const category = store.doc.categories.find((c) => c.id === item.id)
      if (category === undefined) return
      const swatch = document.createElement('button')
      swatch.type = 'button'
      swatch.className = 'picasso-category-swatch'
      swatch.dataset.nodrag = ''
      swatch.textContent = 'Aa'
      swatch.title = t('Change the colour')
      swatch.style.background = category.color
      // the ink a box of this colour will carry, so the preview is the box
      swatch.style.color = inkOn(category.color) === 'dark' ? '#1d1c1a' : '#fbfaf7'
      swatch.addEventListener('click', (event) => {
        event.stopPropagation()
        openPalette(swatch, category.color, (color) => { store.recolorCategory(item.id, color); repaint() })
      })
      row.append(swatch)
    },
  }
  openListDialog(host, kind)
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

function choice(label: string, options: [string, string][], value: string, change: (value: string) => void): HTMLElement {
  const field = el('label', 'picasso-list-field', label)
  const select = document.createElement('select')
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
 *  starting Day appear only once a strategy is chosen. The starting Day is
 *  written only when it is not the first, which is what an absent one means. */
function categoryForm(store: EditorStore, id: string, repaint: () => void): HTMLElement | null {
  const category = store.doc.categories.find((c) => c.id === id)
  if (category === undefined) return null
  const form = el('div', 'picasso-list-form')
  const prefixField = el('label', 'picasso-list-field', t('Prefix'))
  const prefix = document.createElement('input')
  prefix.type = 'text'
  prefix.autocomplete = 'off'
  prefix.value = category.prefix ?? ''
  const commit = (): void => { if (store.setCategoryPrefix(id, prefix.value.trim())) repaint() }
  prefix.addEventListener('keydown', (event) => {
    event.stopPropagation()
    if (event.key === 'Enter') { event.preventDefault(); commit() }
  })
  prefix.addEventListener('change', commit)
  prefixField.append(prefix)
  form.append(prefixField)

  const numbering = category.numbering
  form.append(choice(t('Numbering'),
    [['', t('None')], ...NUMBERING_STRATEGIES.map((s): [string, string] => [s, t(STRATEGY_WORDS[s])])],
    numbering?.strategy ?? '',
    (value) => {
      const next = value === '' ? null : { ...(numbering ?? { scope: 'day' as const }), strategy: value as NumberingStrategy }
      if (store.setCategoryNumbering(id, next)) repaint()
    }))
  if (numbering !== undefined) {
    form.append(choice(t('Count'), NUMBERING_SCOPES.map((s): [string, string] => [s, t(SCOPE_WORDS[s])]), numbering.scope,
      (value) => { if (store.setCategoryNumbering(id, { ...numbering, scope: value as NumberingScope })) repaint() }))
    const days = store.doc.days
    const first = days[0].id
    form.append(choice(t('Count from'), days.map((d, i): [string, string] => [d.id, t('Day {n}', { n: String(i + 1) })]),
      numbering.anchorDayId ?? first,
      (value) => {
        const { anchorDayId: _drop, ...rest } = numbering
        if (store.setCategoryNumbering(id, value === first ? rest : { ...rest, anchorDayId: value })) repaint()
      }))
  }
  return form
}

const PEOPLE = 'people'
const TEAMS = 'teams'

/** What a Responsible is called in a list: its abbreviation and name, and a
 *  role after them. An entry with no name is marked — the app mints those,
 *  and the dialog is where they are mended (editors notes 345). */
function responsibleItem(r: Responsible): ListItem {
  const who = [r.abbrev, r.name].filter((x) => x !== '').join(' · ')
  const label = who === '' ? t('(unnamed)') : r.role === undefined || r.role === '' ? who : `${who} — ${r.role}`
  return {
    id: r.id, name: label, section: r.isTeam === true ? TEAMS : PEOPLE,
    ...(r.name === '' ? { marked: t('name missing') } : {}),
  }
}

/** One labelled text field that writes on Enter or on leaving, and says no
 *  with the shake and puts the old text back. */
function textField(label: string, value: string, placeholder: string, write: (value: string) => boolean): HTMLElement {
  const field = el('label', 'picasso-list-field', label)
  const input = document.createElement('input')
  input.type = 'text'
  input.autocomplete = 'off'
  input.value = value
  input.placeholder = placeholder
  const commit = (): void => {
    if (input.value.trim() === value) return
    if (!write(input.value.trim())) { shake(input); input.value = value }
  }
  input.addEventListener('keydown', (event) => {
    event.stopPropagation()
    if (event.key === 'Enter') { event.preventDefault(); commit() }
  })
  input.addEventListener('change', commit)
  field.append(input)
  return field
}

export function openResponsiblesDialog(host: ListHost): void {
  const { store } = host
  const find = (id: string) => store.doc.responsibles.find((r) => r.id === id)
  const shown = (r: Responsible) => (r.abbrev !== '' ? r.abbrev : r.name)

  const form = (item: ListItem | null, repaint: () => void): HTMLElement | null => {
    const r = item === null ? undefined : find(item.id)
    if (r === undefined) return null
    const box = el('div', 'picasso-list-form')
    box.append(
      textField(t('Abbreviation'), r.abbrev, '', (v) => store.editResponsible(r.id, { abbrev: v }) && (repaint(), true)),
      textField(t('Name'), r.name, t('name missing'), (v) => store.editResponsible(r.id, { name: v }) && (repaint(), true)),
      textField(t('Role'), r.role ?? '', '', (v) => store.editResponsible(r.id, { role: v }) && (repaint(), true)),
    )
    if (r.isTeam === true) box.append(membersForm(r, repaint))
    return box
  }

  const membersForm = (team: Responsible, repaint: () => void): HTMLElement => {
    const wrap = el('div', 'picasso-list-members')
    wrap.append(el('div', 'picasso-list-members-title', t('Members')))
    for (const id of team.members ?? []) {
      const member = find(id)
      if (member === undefined) continue
      const row = el('div', 'picasso-list-member')
      const out = document.createElement('button')
      out.type = 'button'
      out.className = 'picasso-list-member-out'
      out.textContent = '✕'
      out.title = t('Remove from the team')
      out.addEventListener('click', () => { store.removeResponsibleMember(team.id, id); repaint() })
      row.append(el('span', '', shown(member) === '' ? t('(unnamed)') : shown(member)), out)
      wrap.append(row)
    }
    // anyone else, a person or another team, may be added; dragging a person
    // onto a team does the same for a person
    const addable = store.doc.responsibles.filter((r) => r.id !== team.id && !(team.members ?? []).includes(r.id))
    if (addable.length > 0) {
      const select = document.createElement('select')
      select.append(new Option(t('Add a member…'), ''))
      for (const r of addable) select.append(new Option(shown(r) === '' ? t('(unnamed)') : shown(r), r.id))
      select.addEventListener('change', () => { if (select.value !== '') { store.addResponsibleMember(team.id, select.value); repaint() } })
      wrap.append(select)
    }
    return wrap
  }

  openListDialog(host, {
    className: 'picasso-responsibles-kind',
    title: t('Responsibles'),
    add: t('Add a person'),
    remove: t('Remove the entry'),
    none: t('No responsibles yet.'),
    sections: [
      { id: PEOPLE, title: t('People'), add: t('Add a person') },
      { id: TEAMS, title: t('Teams of leaders'), add: t('Add a team of leaders') },
    ],
    // people above, teams below, each in the document's order
    items: () => [
      ...store.doc.responsibles.filter((r) => r.isTeam !== true).map(responsibleItem),
      ...store.doc.responsibles.filter((r) => r.isTeam === true).map(responsibleItem),
    ],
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
    detail: form,
    foot: () => {
      const label = el('label', 'picasso-list-check')
      const box = document.createElement('input')
      box.type = 'checkbox'
      box.checked = store.doc.view?.responsibleCounts === true
      box.addEventListener('change', () => { store.setResponsibleCounts(box.checked) })
      label.append(box, document.createTextNode(` ${t('Show the activity count on the printed list')}`))
      return label
    },
  })
}
