// SPDX-License-Identifier: MIT
// The context menu as DATA: which items a right-click offers, computed from
// the document, the selection and what was pointed at — the way
// `board/blocks.ts` projects the document into the legend. The component that
// paints them (`menu-ui.ts`) knows nothing of the grid, so the header's and
// the time axis's menus of a later slice need no change here (notes 54, 163).
//
// Labels are the English source strings of the i18n catalog, to be passed
// through `t()` by whoever paints them — except the ones that are the
// DOCUMENT's own words (a Category's name), marked `literal` because a
// translation of a name someone typed would be a bug.

import type { PlanningDoc } from './model.ts'

/** What choosing an item does. The shell turns each into a store call; the
 *  menu itself does none of them. */
export type MenuAction =
  | { kind: 'edit' }
  | { kind: 'set'; field: 'category' | 'responsible' | 'team'; id: string | null }
  | { kind: 'cut' }
  | { kind: 'copy' }
  | { kind: 'paste' }
  | { kind: 'extend' }
  | { kind: 'contract' }
  | { kind: 'delete' }
  | { kind: 'create' }
  | { kind: 'help' }

export interface MenuLeaf {
  type: 'item'
  label: string
  action: MenuAction
  disabled: boolean
  /** The label is the document's own text: shown as it is. */
  literal?: true
  /** A colour chip — present on a Category's entries and nowhere else, `null`
   *  for the entry that clears it. A Responsible and a Team have no colour,
   *  and an empty chip would invent one (notes 193). */
  swatch?: string | null
  /** The value every selected activity already has. */
  checked?: boolean
  /** Said small, on the right, aligned in a column like a shortcut: a
   *  Responsible's initials. The document's own text, never translated. */
  hint?: string
}

export interface MenuSub {
  type: 'submenu'
  label: string
  items: MenuItem[]
  disabled: boolean
}

export interface MenuRule {
  type: 'separator'
}

export type MenuItem = MenuLeaf | MenuSub | MenuRule

/** What was right-clicked, as the menu needs to know it. */
export interface MenuTarget {
  /** The activities the menu acts on: the selection, which the shell has
   *  already made to include what was pointed at (notes 57). */
  selected: readonly string[]
  /** An activity's box, or a slot of empty grid. */
  pointing: 'activity' | 'slot'
  /** Whether the clipboard holds anything. */
  canPaste: boolean
}

const leaf = (label: string, action: MenuAction, disabled = false): MenuLeaf =>
  ({ type: 'item', label, action, disabled })

/**
 * The menu for a right-click (notes 163): the full list for activities, the
 * short one — paste, new, help — for an empty slot (notes 56). An id the
 * document does not know is not an activity, and a selection of nothing
 * else is a slot.
 *
 * The whole-day item is hidden for several activities and two-way for one:
 * it says `Contract in track` for a common activity and `Extend to whole
 * day` for one on a Track. Everything else that can apply to many does.
 */
export function menuFor(doc: PlanningDoc, target: MenuTarget): MenuItem[] {
  const chosen = doc.activities.filter((a) => target.selected.includes(a.id))
  const paste = leaf('Paste', { kind: 'paste' }, !target.canPaste)
  const here = leaf('New activity here', { kind: 'create' })
  const help = leaf('Help', { kind: 'help' }, true)
  if (target.pointing === 'slot' || chosen.length === 0) {
    return [paste, rule(), here, help]
  }

  const sole = chosen.length === 1 ? chosen[0] : null
  const all = <T>(read: (a: (typeof chosen)[number]) => T | undefined, value: T | null) =>
    chosen.every((a) => (read(a) ?? null) === value)

  const category: MenuSub = {
    type: 'submenu',
    label: 'Category',
    disabled: doc.categories.length === 0,
    items: [
      { ...leaf('No category', { kind: 'set', field: 'category', id: null }), swatch: null, checked: all((a) => a.categoryId, null) },
      ...doc.categories.map((c): MenuLeaf => ({
        ...leaf(c.name, { kind: 'set', field: 'category', id: c.id }),
        literal: true, swatch: c.color, checked: all((a) => a.categoryId, c.id),
      })),
    ],
  }
  const responsible: MenuSub = {
    type: 'submenu',
    label: 'Responsible',
    disabled: doc.responsibles.length === 0,
    items: [
      { ...leaf('No responsible', { kind: 'set', field: 'responsible', id: null }), checked: all((a) => a.responsibleIds?.[0], null) },
      ...doc.responsibles.map((r): MenuLeaf => ({
        // the name first, the initials in their own column after it
        ...leaf(r.name === '' ? r.abbrev : r.name, { kind: 'set', field: 'responsible', id: r.id }),
        literal: true, checked: all((a) => a.responsibleIds?.length === 1 ? a.responsibleIds[0] : undefined, r.id),
        ...(r.name !== '' && r.abbrev !== '' ? { hint: r.abbrev } : {}),
      })),
    ],
  }
  const team: MenuSub = {
    type: 'submenu',
    label: 'Team',
    disabled: doc.teams.length === 0,
    items: [
      { ...leaf('No team', { kind: 'set', field: 'team', id: null }), checked: all((a) => a.teamIds?.[0], null) },
      ...doc.teams.map((t): MenuLeaf => ({
        ...leaf(t.name, { kind: 'set', field: 'team', id: t.id }),
        literal: true, checked: all((a) => a.teamIds?.length === 1 ? a.teamIds[0] : undefined, t.id),
      })),
    ],
  }

  return [
    leaf('Edit…', { kind: 'edit' }), category, responsible, team, rule(),
    leaf('Cut', { kind: 'cut' }), leaf('Copy selection', { kind: 'copy' }), paste, rule(),
    ...(sole === null ? []
      : [sole.trackId === undefined
        ? leaf('Contract in track', { kind: 'contract' })
        : leaf('Extend to whole day', { kind: 'extend' })]),
    leaf('Delete', { kind: 'delete' }), rule(),
    here, help,
  ]
}

const rule = (): MenuRule => ({ type: 'separator' })
