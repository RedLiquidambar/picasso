// SPDX-License-Identifier: MIT
// The command table, and the ruban's arithmetic (ruban slice, notes 271–279).
//
// What the app can DO, as data: six groups of commands, each carrying its
// label, its icon's name, whether it is enabled, the action the shell runs
// and the key that triggers it — the way `menu.ts` projects the document into
// a context menu's items. No markup, no DOM: the ruban's renderer, the
// shortcut sheet and any later surface (a command palette, a phone bar) are
// READERS of this table, so none of them can drift from it (notes 278).
//
// The second half decides which groups fold when the window is too narrow:
// widths in, a fold set out. It is arithmetic in a module and not a layout
// effect because it is the part of the accordion that can be wrong in a way
// reading the page cannot catch (notes 275, 276).

import type { BoardMode } from './board/layout.ts'

// ── the table ────────────────────────────────────────────────────────────

export const GROUP_IDS = ['file', 'general', 'activity', 'display', 'print', 'help'] as const
export type GroupId = (typeof GROUP_IDS)[number]

/** The glyphs the ruban asks of the icon module, by name. */
export type IconName =
  | 'new' | 'save' | 'save-as' | 'history' | 'planning' | 'calendar' | 'clock' | 'days' | 'add'
  | 'responsible' | 'category' | 'team' | 'tracks' | 'fields' | 'arrange' | 'blocks' | 'scale'
  | 'row-height' | 'axis-width' | 'date-format' | 'theme' | 'print' | 'page' | 'help' | 'keyboard' | 'info'

/** What running a command asks of the shell. One kind per command, so the
 *  shell's dispatch is a switch the compiler checks for completeness. */
export type CommandAction =
  | { kind: 'new-planning' } | { kind: 'save' } | { kind: 'save-as' } | { kind: 'history' }
  | { kind: 'planning-fields' } | { kind: 'start-date' } | { kind: 'hours' } | { kind: 'day-count' }
  | { kind: 'create' } | { kind: 'responsibles' } | { kind: 'categories' } | { kind: 'teams' }
  | { kind: 'tracks-dialog' } | { kind: 'header-fields' }
  | { kind: 'arrange' } | { kind: 'blocks' } | { kind: 'time-scale' } | { kind: 'row-height' }
  | { kind: 'axis-width' } | { kind: 'date-format' } | { kind: 'theme' }
  | { kind: 'print' } | { kind: 'page-setup' }
  | { kind: 'help' } | { kind: 'shortcuts' } | { kind: 'about' }

export type CommandId = CommandAction['kind']

export interface Command {
  id: CommandId
  /** The English source string of the i18n catalog: the shell passes it
   *  through `t()`. */
  label: string
  icon: IconName
  /** The group's one big button, or one of its small ones. */
  size: 'big' | 'small'
  enabled: boolean
  /** Said in the tooltip when the command is disabled. */
  reason?: string
  /** Built in a later slice: present and disabled, with a reason, so a leader
   *  knows it is coming and does not look for it elsewhere (notes 65). */
  dead?: true
  action: CommandAction
  /** The key that triggers it, as the shortcut sheet prints it. */
  binding: string | null
}

export interface CommandGroup {
  id: GroupId
  /** The title centred above the group's buttons (English source). */
  label: string
  commands: Command[]
}

/** What the table reads of the editor: the mode and how much is selected.
 *  Nothing the table decides is a question about the document itself — a
 *  command that needs a fact about it (« how many days ») is enabled and
 *  asks the model when it runs. */
export interface CommandState {
  mode: BoardMode
  selected: number
}

const NOT_YET = 'Not available yet'
const NEEDS_EDIT = 'Switch to edit mode to change this planning'
const NEEDS_SELECTION = 'Select an activity first'

/** The six groups, in the ruban's order, for this state. Général and
 *  Activité act on the planning, so in Lecture they are ABSENT — not greyed
 *  (notes: « only the areas that can act »). */
export function commandGroups(state: CommandState): CommandGroup[] {
  const editing = state.mode === 'edit'
  const live = (
    id: CommandId, label: string, icon: IconName, size: Command['size'], binding: string | null = null,
    gate: { needs?: 'edit' | 'selection' } = {},
  ): Command => {
    const blocked = gate.needs === 'edit' && !editing ? NEEDS_EDIT
      : gate.needs === 'selection' && state.selected === 0 ? NEEDS_SELECTION : undefined
    return {
      id, label, icon, size, enabled: blocked === undefined, ...(blocked === undefined ? {} : { reason: blocked }),
      action: { kind: id } as CommandAction, binding,
    }
  }
  const dead = (id: CommandId, label: string, icon: IconName, size: Command['size']): Command => ({
    id, label, icon, size, enabled: false, reason: NOT_YET, dead: true, action: { kind: id } as CommandAction, binding: null,
  })
  const edit = { needs: 'edit' } as const

  const groups: CommandGroup[] = [
    {
      id: 'file', label: 'File', commands: [
        live('new-planning', 'New picasso', 'new', 'small'),
        live('save', 'Save', 'save', 'big', 'Ctrl+S'),
        live('save-as', 'Save as…', 'save-as', 'small'),
        live('history', 'History…', 'history', 'small'),
      ],
    },
    {
      id: 'general', label: 'General', commands: [
        live('planning-fields', 'Planning fields…', 'planning', 'big'),
        live('start-date', 'Start date', 'calendar', 'small'),
        live('hours', 'Hours', 'clock', 'small'),
        live('day-count', 'Number of days', 'days', 'small'),
      ],
    },
    {
      id: 'activity', label: 'Activity', commands: [
        live('create', 'New activity', 'add', 'big', 'N', { needs: 'selection' }),
        dead('responsibles', 'Responsibles…', 'responsible', 'small'),
        dead('categories', 'Categories…', 'category', 'small'),
        dead('teams', 'Teams…', 'team', 'small'),
        live('tracks-dialog', 'Tracks…', 'tracks', 'small'),
        live('header-fields', 'Header fields…', 'fields', 'small'),
      ],
    },
    {
      id: 'display', label: 'Display', commands: [
        live('arrange', 'Arrange the blocks', 'arrange', 'big', null, edit),
        live('blocks', 'Blocks', 'blocks', 'small', null, edit),
        live('time-scale', 'Time scale', 'scale', 'small', null, edit),
        live('row-height', 'Row height', 'row-height', 'small', null, edit),
        live('axis-width', 'Axis width', 'axis-width', 'small', null, edit),
        live('date-format', 'Date format', 'date-format', 'small', null, edit),
        live('theme', 'Theme', 'theme', 'small'),
      ],
    },
    {
      id: 'print', label: 'Printing', commands: [
        dead('print', 'Preview and print…', 'print', 'big'),
        dead('page-setup', 'Page setup…', 'page', 'small'),
      ],
    },
    {
      id: 'help', label: 'Help', commands: [
        dead('help', 'Help', 'help', 'big'),
        live('shortcuts', 'Shortcuts', 'keyboard', 'small'),
        live('about', 'About', 'info', 'small'),
      ],
    },
  ]
  return groups.filter((g) => editing || (g.id !== 'general' && g.id !== 'activity'))
}

// ── the shortcut sheet ───────────────────────────────────────────────────

/** A key that does something with no button anywhere: the clipboard, the
 *  held letters, the arrows. Held in the table's module so the sheet has ONE
 *  source for every key the app answers to. */
export interface KeyboardBinding {
  label: string
  binding: string
}

export const KEYBOARD_ONLY: readonly KeyboardBinding[] = [
  { label: 'Undo', binding: 'Ctrl+Z' },
  { label: 'Redo', binding: 'Ctrl+Y' },
  { label: 'Redo', binding: 'Ctrl+Shift+Z' },
  { label: 'Cut', binding: 'Ctrl+X' },
  { label: 'Copy selection', binding: 'Ctrl+C' },
  { label: 'Paste', binding: 'Ctrl+V' },
  { label: 'Edit…', binding: 'Enter' },
  { label: 'Delete', binding: 'Delete' },
  { label: 'Move an activity', binding: 'D + arrows' },
  { label: 'Resize an activity', binding: 'E + arrows' },
  { label: 'Copy an activity', binding: 'C + arrows' },
  { label: 'Walk the selection', binding: 'Arrows' },
  { label: 'Extend the selection', binding: 'Shift + arrows' },
  { label: 'Give up the gesture', binding: 'Escape' },
]

export interface SheetSection {
  /** The group's title, or 'Keyboard' for the keys with no button. */
  title: string
  rows: KeyboardBinding[]
}

/** The shortcut sheet: every binding of the table, section by section, then
 *  the keys that have no button. Generated from the groups handed in — which
 *  is the point: a sheet written by hand is one nobody updates. Sections
 *  without a binding are left out. */
export function shortcutSheet(groups: readonly CommandGroup[]): SheetSection[] {
  const sections: SheetSection[] = groups
    .map((g) => ({
      title: g.label,
      rows: g.commands.flatMap((c) => (c.binding === null ? [] : [{ label: c.label, binding: c.binding }])),
    }))
    .filter((s) => s.rows.length > 0)
  return [...sections, { title: 'Keyboard', rows: [...KEYBOARD_ONLY] }]
}

// ── the accordion ────────────────────────────────────────────────────────

/** The order groups give way in when nothing has been used yet: Aide first,
 *  Fichier last — the ruban folds from the right (notes 276). */
export const OPENING_PRIORITY: readonly GroupId[] = ['help', 'print', 'display', 'activity', 'general', 'file']

/** When each group's buttons were last used, in any increasing unit (a
 *  counter will do). A group never used is absent. Lives for the session and
 *  is forgotten on reload: a ruban that opens differently each day, because
 *  of yesterday's clicks, is one no hand learns (notes 276). */
export type UseLog = Partial<Record<GroupId, number>>

/** The log after `id` was used at `at`. Pure: the input is untouched. */
export function recordUse(log: UseLog, id: GroupId, at: number): UseLog {
  return { ...log, [id]: at }
}

/** A leader's own click on a group's title, which wins over the arithmetic
 *  for that group. */
export type Forced = Partial<Record<GroupId, 'open' | 'folded'>>

export interface FoldInput {
  /** The groups drawn, in the row's order — which never changes. */
  groups: readonly GroupId[]
  /** Room for the whole row. */
  available: number
  /** What a group takes open, and what its title alone takes folded. */
  natural: Readonly<Record<GroupId, number>>
  folded: Readonly<Record<GroupId, number>>
  /** The space between two groups. */
  gap?: number
  use?: UseLog
  forced?: Forced
}

export interface Fold {
  id: GroupId
  folded: boolean
}

/**
 * Which groups fold. Everything starts open, minus what the leader folded by
 * hand; while the row is too wide, one more group gives way — the one whose
 * buttons were used longest ago (a group never used counts as longest ago,
 * and a tie goes to `OPENING_PRIORITY`, so with no use at all it is the fixed
 * order). A group the leader opened by hand is protected: it folds only when
 * nothing else is left to fold. The result is in the input's order — only
 * widths change, no button moves to another place (notes 275).
 */
export function foldRow(input: FoldInput): Fold[] {
  const gap = input.gap ?? 0
  const use = input.use ?? {}
  const forced = input.forced ?? {}
  const folded = new Set<GroupId>(input.groups.filter((id) => forced[id] === 'folded'))
  const width = () => input.groups.reduce(
    (sum, id) => sum + (folded.has(id) ? input.folded[id] : input.natural[id]), gap * Math.max(0, input.groups.length - 1))
  const priority = (id: GroupId) => OPENING_PRIORITY.indexOf(id)
  const longestAgo = (a: GroupId, b: GroupId) =>
    (use[a] ?? -Infinity) - (use[b] ?? -Infinity) || priority(a) - priority(b)
  while (width() > input.available) {
    const open = input.groups.filter((id) => !folded.has(id))
    if (open.length === 0) break
    const free = open.filter((id) => forced[id] !== 'open')
    const [next] = (free.length > 0 ? free : open).sort(longestAgo)
    folded.add(next)
  }
  return input.groups.map((id) => ({ id, folded: folded.has(id) }))
}
