// SPDX-License-Identifier: MIT
// The camp's lists, as `list-dialog.ts` opens them: what a Team is, what a
// Category is — their words, their verbs on the store, and for a Category the
// swatch whose palette is the one thing a Team has no use for.

import { inkOn } from '../board/ink.ts'
import { t } from '../i18n.ts'
import { usageKey } from '../messages.ts'
import { CATEGORY_PALETTE } from '../model.ts'
import type { EditorStore } from '../store.ts'
import { el } from './dom.ts'
import { openListDialog } from './list-dialog.ts'
import type { ListHost, ListKind } from './list-dialog.ts'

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
