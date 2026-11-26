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

import { AXIS_REPEATS, BAND_REPEATS, DATE_FORMATS, ORIENTATIONS, PAPER_SIZES, ROW_HEIGHT_RANGE, SCALE_RANGE, SLOT_CHOICES, WIDTH_RANGE, blocksInOrder, resolveView } from './model.ts'
import type { Alignment, AxisRepeat, BandRepeat, DateFormat, FieldType, Orientation, PaperSize, PlanningDoc, PrintOn, ViewBlock } from './model.ts'
import { DEFAULT_ROW_HEIGHT_EM, pointsOfEm } from './board/units.ts'

/** What choosing an item does. The shell turns each into a store call; the
 *  menu itself does none of them. */
export type MenuAction =
  | { kind: 'edit' }
  | { kind: 'set'; field: 'category' | 'responsible' | 'team'; id: string | null }
  /** Add (`on`) or remove one entry of a list field on every selected
   *  activity. `on` is settled here, from the document the menu was computed
   *  from, so the shell does no reasoning of its own (notes 205b). */
  | { kind: 'toggle'; field: 'responsible' | 'team'; id: string; on: boolean }
  | { kind: 'cut' }
  | { kind: 'copy' }
  | { kind: 'paste' }
  | { kind: 'extend' }
  | { kind: 'contract' }
  | { kind: 'delete' }
  | { kind: 'create' }
  /** Annotations: a new one on the slot, the alias on the selected activities,
   *  its reverse on the selected annotations, and an alignment for them. */
  | { kind: 'create-note' }
  | { kind: 'to-annotation' }
  | { kind: 'to-activity' }
  | { kind: 'align'; align: Alignment }
  | { kind: 'help' }
  /** The corner's verbs on the band's rows (notes 260–266). */
  /** Hide (or show) a Track on one Day. */
  | { kind: 'track-visibility'; trackId: string; dayId: string; hidden: boolean }
  /** A Day at one end of the camp, or the Day at one end — never the middle. */
  | { kind: 'day-add'; at: 'start' | 'end' }
  | { kind: 'day-remove'; at: 'start' | 'end' }
  | { kind: 'date-format'; format: DateFormat }
  | { kind: 'tracks-dialog' }
  /** The camp's hours, typed in a small dialog (notes 313). */
  | { kind: 'hours' }
  /** Show or hide one bloc on screen (notes 301). */
  | { kind: 'bloc-visibility'; block: ViewBlock; show: boolean }
  | { kind: 'field-add'; scope: 'day' | 'track' | 'planning' }
  | { kind: 'field-rename'; fieldId: string }
  | { kind: 'field-type'; fieldId: string; type: FieldType }
  | { kind: 'field-remove'; fieldId: string }
  | { kind: 'field-move'; fieldId: string; step: -1 | 1 }
  /** A number the board's shape is set by, in the unit its menu row shows:
   *  minutes, points or characters. The component fills `value` in from what
   *  was typed; the template carries the current one. */
  | { kind: 'setting'; setting: 'slot' | 'rowHeight' | 'trackWidth' | 'axisWidth' | 'printScale'; trackId?: string; value: number }
  /** The aperçu's menus (print notes 372): the paper, the fits, where a bloc
   *  prints and what repeats. Each is a radio or a toggle, so the menu closes
   *  on a pick. */
  | { kind: 'paper'; orientation?: Orientation; size?: PaperSize }
  | { kind: 'print-fit'; fit: 'hours' | 'days'; on: boolean }
  | { kind: 'bloc-print'; block: ViewBlock; printOn: PrintOn }
  | { kind: 'print-band'; band: BandRepeat }
  | { kind: 'print-axis'; axis: AxisRepeat }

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
  /** The value every selected activity already has (a single-valued field:
   *  one of n, so at most one entry of a submenu is ticked). */
  checked?: boolean
  /** How many of the selected activities have this entry, for a field that
   *  holds several: an independent mark per entry (notes 205b). */
  mark?: 'all' | 'some' | 'none'
  /** A ticked mark that cannot be unticked, drawn as a padlock: not a greyed
   *  row, which reads as « unavailable » rather than « required ». */
  locked?: true
  /** Choosing it does not close the menu: the shell hands fresh items back
   *  once the document has changed. Set here, by the data, so that the
   *  component never has to know which fields hold several (notes 218). */
  keepOpen?: true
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

/** A row that holds a number to type instead of a choice to make. */
export interface MenuField {
  type: 'field'
  label: string
  /** The current value, and how it is read: a unit said small after it. */
  value: number
  unit: string
  min: number
  max: number
  /** Whole numbers only (minutes), or any (points, characters). */
  whole: boolean
  action: Extract<MenuAction, { kind: 'setting' }>
  disabled: boolean
}

export type MenuItem = MenuLeaf | MenuSub | MenuRule | MenuField

/** What was right-clicked, as the menu needs to know it. */
export interface MenuTarget {
  /** The activities the menu acts on: the selection, which the shell has
   *  already made to include what was pointed at (notes 57). */
  selected: readonly string[]
  /** An activity's box, a slot of empty grid, the time axis, or a Track's
   *  header cell (notes 245), or the header's corner over the time axis. */
  pointing: 'activity' | 'slot' | 'axis' | 'track' | 'corner' | 'camp'
    | 'sheet' | 'sheet-grid' | 'sheet-bloc' | 'sheet-band' | 'sheet-axis'
  /** For `track`: which Track, and (with `corner`) its width as drawn now in characters —
   *  measured by the shell, since the default is the stylesheet's and the
   *  document does not know it. */
  trackId?: string
  measuredWidth?: number
  /** For `corner`: the header field whose label was pointed at, if one was. */
  fieldId?: string
  /** For `track`: the Day the pointer is over, whose Tracks the menu lists. */
  dayId?: string
  /** For `sheet-grid`: the scale the sheets print at now, in percent — which
   *  only the shell knows (it measures the `ch`), and what a fit state's greyed
   *  field shows. */
  derivedScale?: number
  /** For `sheet-bloc`: which bloc was pointed at. */
  block?: ViewBlock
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
  if (target.pointing.startsWith('sheet')) return sheetMenu(doc, target)
  if (target.pointing === 'axis') return axisMenu(doc)
  if (target.pointing === 'track') return trackMenu(doc, target)
  if (target.pointing === 'corner') return cornerMenu(doc, target)
  if (target.pointing === 'camp') return campMenu(doc)
  const chosen = doc.activities.filter((a) => target.selected.includes(a.id))
  const paste = leaf('Paste', { kind: 'paste' }, !target.canPaste)
  const here = leaf('New activity here', { kind: 'create' })
  const hereNote = leaf('New annotation here', { kind: 'create-note' })
  const help = leaf('Help', { kind: 'help' }, true)
  const notes = doc.annotations.filter((n) => target.selected.includes(n.id))
  if (target.pointing === 'activity' && chosen.length === 0 && notes.length > 0) {
    const align = (value: Alignment, label: string): MenuLeaf =>
      ({ ...leaf(label, { kind: 'align', align: value }), checked: notes.every((n) => (n.align ?? 'left') === value) })
    return [
      leaf('Edit…', { kind: 'edit' }),
      { type: 'submenu', label: 'Alignment', disabled: false, items: [align('left', 'Left'), align('center', 'Centre'), align('right', 'Right')] },
      leaf('Turn into an activity', { kind: 'to-activity' }), rule(),
      leaf('Cut', { kind: 'cut' }), leaf('Copy selection', { kind: 'copy' }), paste, rule(),
      ...(notes.length !== 1 ? []
        : notes[0].trackId === undefined
          ? [leaf('Contract in track', { kind: 'contract' })]
          : doc.tracks.length > 1 ? [leaf('Extend to whole day', { kind: 'extend' })] : []),
      leaf('Delete', { kind: 'delete' }), rule(),
      here, hereNote, help,
    ]
  }
  if (target.pointing === 'slot' || chosen.length === 0) {
    return [paste, rule(), here, hereNote, help]
  }

  // the whole-Day flip is for ONE item: an activity selected with a note is two
  const sole = chosen.length === 1 && target.selected.length === 1 ? chosen[0] : null
  const all = <T>(read: (a: (typeof chosen)[number]) => T | undefined, value: T | null) =>
    chosen.every((a) => (read(a) ?? null) === value)

  const category: MenuSub = {
    type: 'submenu',
    label: 'Category',
    disabled: false,
    items: [
      { ...leaf('No category', { kind: 'set', field: 'category', id: null }), swatch: null, checked: all((a) => a.categoryId, null) },
      ...doc.categories.map((c): MenuLeaf => ({
        ...leaf(c.name, { kind: 'set', field: 'category', id: c.id }),
        literal: true, swatch: c.color, checked: all((a) => a.categoryId, c.id),
      })),
      // not a Category: the old « Texte » is now what turns an activity into a note
      rule(),
      leaf('Text → annotation', { kind: 'to-annotation' }),
    ],
  }
  /** A submenu of a field that holds several: « none » clears the list, and
   *  each entry ticks or unticks itself over the whole selection. */
  const several = (
    label: string, field: 'responsible' | 'team', none: string,
    held: (a: (typeof chosen)[number]) => readonly string[] | undefined,
    entries: readonly { id: string; label: string; hint?: string }[],
  ): MenuSub => ({
    type: 'submenu',
    label,
    disabled: entries.length === 0,
    items: [
      { ...leaf(none, { kind: 'set', field, id: null }), checked: chosen.every((a) => (held(a) ?? []).length === 0) },
      ...entries.map((e): MenuLeaf => {
        const n = chosen.filter((a) => (held(a) ?? []).includes(e.id)).length
        const mark = n === 0 ? 'none' : n === chosen.length ? 'all' : 'some'
        return {
          ...leaf(e.label, { kind: 'toggle', field, id: e.id, on: mark !== 'all' }),
          literal: true, mark, keepOpen: true,
          ...(e.hint === undefined ? {} : { hint: e.hint }),
        }
      }),
    ],
  })
  const responsible = several('Responsible', 'responsible', 'No responsible', (a) => a.responsibleIds,
    doc.responsibles.map((r) => ({
      // the name first, the initials in their own column after it
      id: r.id, label: r.name === '' ? r.abbrev : r.name,
      ...(r.name !== '' && r.abbrev !== '' ? { hint: r.abbrev } : {}),
    })))
  const team = several('Team', 'team', 'No team', (a) => a.teamIds, doc.teams.map((t) => ({ id: t.id, label: t.name })))

  return [
    leaf('Edit…', { kind: 'edit' }), category, responsible, team, rule(),
    leaf('Cut', { kind: 'cut' }), leaf('Copy selection', { kind: 'copy' }), paste, rule(),
    ...(sole === null ? []
      : sole.trackId === undefined
        ? [leaf('Contract in track', { kind: 'contract' })]
        // with a single Track the whole day IS the Track: nothing to extend to
        : doc.tracks.length > 1 ? [leaf('Extend to whole day', { kind: 'extend' })] : []),
    leaf('Delete', { kind: 'delete' }), rule(),
    here, hereNote, help,
  ]
}

const rule = (): MenuRule => ({ type: 'separator' })

const tenth = (n: number): number => Math.round(n * 10) / 10

/** The two things a right-click on the hours sets, worded so they cannot be
 *  taken for each other: how much TIME a row covers, how TALL it is. */
function axisMenu(doc: PlanningDoc): MenuItem[] {
  const height = resolveView(doc).rowHeight ?? DEFAULT_ROW_HEIGHT_EM
  const span: MenuSub = {
    type: 'submenu',
    label: 'Time per row',
    disabled: false,
    items: SLOT_CHOICES.map((minutes): MenuLeaf => ({
      ...leaf(minutes === 60 ? '1 h' : `${minutes} min`, { kind: 'setting', setting: 'slot', value: minutes }),
      literal: true, checked: doc.grid.slotMinutes === minutes,
    })),
  }
  return [
    span,
    {
      type: 'field', label: 'Row height', unit: 'pt', whole: false, disabled: false,
      value: pointsOfEm(height), min: pointsOfEm(ROW_HEIGHT_RANGE.min), max: pointsOfEm(ROW_HEIGHT_RANGE.max),
      action: { kind: 'setting', setting: 'rowHeight', value: pointsOfEm(height) },
    },
    rule(),
    leaf('Hours…', { kind: 'hours' }),
  ]
}

/** The header's corner: the time column's width, the two ways to declare a
 *  row, and — on a row's label — what can be done to that row. Fields only:
 *  the band's own structure is the band's menu (notes 266). */
function cornerMenu(doc: PlanningDoc, target: MenuTarget): MenuItem[] {
  const value = tenth(resolveView(doc).axisWidth ?? target.measuredWidth ?? 8)
  const items: MenuItem[] = [{
    type: 'field', label: 'Time column width', unit: 'characters', whole: false, disabled: false,
    value, min: WIDTH_RANGE.min, max: WIDTH_RANGE.max,
    action: { kind: 'setting', setting: 'axisWidth', value },
  }, rule(),
  leaf('Add a Day row', { kind: 'field-add', scope: 'day' }),
  // with a single Track a field per Track is a field per Day
  ...(doc.tracks.length > 1 ? [leaf('Add a Track row', { kind: 'field-add', scope: 'track' })] : [])]
  const id = target.fieldId
  const list: { id: string; type: FieldType }[] | undefined = [doc.dayFields, doc.trackFields].find((l) => l.some((f) => f.id === id))
  const field = list?.find((f) => f.id === id)
  if (id === undefined || list === undefined || field === undefined) return items
  const at = list.indexOf(field)
  const types: [FieldType, string][] = [['text', 'Free text'], ['responsible', 'Responsibles'], ['team', 'Teams']]
  return [
    ...items, rule(),
    leaf('Rename', { kind: 'field-rename', fieldId: id }),
    {
      type: 'submenu', label: 'Restrict values', disabled: false,
      items: types.map(([type, label]): MenuLeaf => ({ ...leaf(label, { kind: 'field-type', fieldId: id, type }), checked: field.type === type })),
    },
    // a row only moves within its own list: the band draws every Day row, then every Track row
    leaf('Move up', { kind: 'field-move', fieldId: id, step: -1 }, at === 0),
    leaf('Move down', { kind: 'field-move', fieldId: id, step: 1 }, at === list.length - 1),
    leaf('Remove', { kind: 'field-remove', fieldId: id }),
  ]
}

/** What a right-click on a Track's name sets: the column's width, as a
 *  number — which is what two Tracks of exactly the same width need. */
/** Which Tracks a Day shows — ticked when shown, kept open on a toggle like any
 *  list of ticks (notes 259). Hiding belongs to a (Day, Track) pair, so there
 *  is no Track-level flag behind it. The last Track a Day shows cannot be
 *  hidden: a Day always keeps at least one. */
function visibilityMenus(doc: PlanningDoc, target: MenuTarget): MenuItem[] {
  const day = doc.days.find((d) => d.id === target.dayId)
  if (doc.tracks.length < 2 || day === undefined) return []
  const hidden = day.hiddenTrackIds ?? []
  const named = (label: string) => label === '' ? '(unnamed)' : label
  const lastShown = doc.tracks.filter((t) => !hidden.includes(t.id)).length === 1
  return [{
    type: 'submenu', label: 'Show or hide tracks', disabled: false,
    items: doc.tracks.map((t): MenuLeaf => {
      const shown = !hidden.includes(t.id)
      return {
        ...leaf(named(t.label), { kind: 'track-visibility', trackId: t.id, dayId: day.id, hidden: shown }, shown && lastShown),
        ...(shown && lastShown ? { locked: true as const } : {}),
        ...(t.label === '' ? {} : { literal: true as const }), mark: shown ? 'all' : 'none', keepOpen: true,
      }
    }),
  }, rule()]
}

/** Adding and deleting a Day, at the ends only (notes 257): the middle of a
 *  camp is not touched from here. The only Day cannot be deleted. */
function dayMenus(doc: PlanningDoc): MenuItem[] {
  const only = doc.days.length === 1
  return [{
    type: 'submenu', label: 'Add a day', disabled: false,
    items: [leaf('At the beginning', { kind: 'day-add', at: 'start' }), leaf('At the end', { kind: 'day-add', at: 'end' })],
  }, {
    type: 'submenu', label: 'Delete a day', disabled: false,
    items: [leaf('The first day', { kind: 'day-remove', at: 'start' }, only), leaf('The last day', { kind: 'day-remove', at: 'end' }, only)],
  }, rule()]
}

/** What the camp itself offers, for a right-click on no Day and no Track — a
 *  stub of Day at an end: the Day verbs, the date format, the Tracks dialog. */
function campMenu(doc: PlanningDoc): MenuItem[] {
  return [...dayMenus(doc).slice(0, -1), dateFormatMenu(doc), leaf('Edit columns…', { kind: 'tracks-dialog' })]
}

function dateFormatMenu(doc: PlanningDoc): MenuSub {
  const current = resolveView(doc).dateFormat
  const formats: Record<DateFormat, string> = {
    'dd/mm/yyyy': 'Numeric date', 'Monday dd mmmm': 'Weekday and date', 'day N': 'Day number', 'Monday': 'Weekday',
  }
  return {
    type: 'submenu', label: 'Date format', disabled: false,
    items: DATE_FORMATS.map((format): MenuLeaf => ({ ...leaf(formats[format], { kind: 'date-format', format }), checked: current === format })),
  }
}

/** What a right-click on the band sets, the same everywhere on its surface: the
 *  width of the Track under the pointer, which of the Day's Tracks it shows,
 *  and what is the camp's (notes 255, 266). */
function trackMenu(doc: PlanningDoc, target: MenuTarget): MenuItem[] {
  const track = doc.tracks.find((t) => t.id === target.trackId)
  if (track === undefined) return []
  const value = tenth(track.width ?? target.measuredWidth ?? 16)
  return [{
    type: 'field', label: 'Column width', unit: 'characters', whole: false, disabled: false,
    value, min: WIDTH_RANGE.min, max: WIDTH_RANGE.max,
    action: { kind: 'setting', setting: 'trackWidth', trackId: track.id, value },
  }, rule(), ...visibilityMenus(doc, target), ...dayMenus(doc), dateFormatMenu(doc), leaf('Edit columns…', { kind: 'tracks-dialog' })]
}

/** The English source names of the blocs, as the checklist and each bloc's own
 *  title say them. */
export const BLOCK_NAMES: Record<ViewBlock, string> = {
  legend: 'Legend',
  responsibles: 'Responsibles',
  metadata: 'About this camp',
  notes: 'Notes',
  teams: 'Teams',
}

/** The checklist of Affichage: each bloc with a tick, in the order a panel
 *  lists them, each tick keeping the menu open so the arrangement is made in
 *  one visit — and each its own undo entry (notes 301, 306). */
export function blocksMenu(doc: PlanningDoc): MenuItem[] {
  const view = resolveView(doc)
  return blocksInOrder(view).map((block): MenuLeaf => {
    const shown = view.blocks[block].show
    return {
      ...leaf(BLOCK_NAMES[block], { kind: 'bloc-visibility', block, show: !shown }),
      mark: shown ? 'all' : 'none', keepOpen: true,
    }
  })
}

const ORIENTATION_NAMES: Record<Orientation, string> = { landscape: 'Landscape', portrait: 'Portrait' }
const PRINT_ON_NAMES: Record<PrintOn, string> = {
  'every-page': 'On every sheet', 'first-page': 'On the first sheet only', none: 'Remove from the paper',
}
const BAND_NAMES: Record<BandRepeat, string> = { 'every-row': 'On every row of sheets', 'first-row': 'At the top of the day only' }
const AXIS_NAMES: Record<AxisRepeat, string> = {
  'every-sheet': 'On every sheet', 'first-sheet': 'On the first sheet of a row only', 'both-edges': 'On both edges of every sheet',
}

/** The aperçu's menus, all from this one function (print notes 372): what a
 *  right-click on a sheet offers is the paper's orientation and size anywhere,
 *  and in front of them what the thing pointed at is about — the grid's scale
 *  and fits, a bloc's place on paper, the band's repeat, the axis's. Every
 *  choice is a radio or a toggle, so the menu closes on a pick. */
function sheetMenu(doc: PlanningDoc, target: MenuTarget): MenuItem[] {
  const { paper, print } = resolveView(doc)
  const sheet: MenuItem[] = [
    {
      type: 'submenu', label: 'Orientation', disabled: false,
      items: ORIENTATIONS.map((o): MenuLeaf => ({ ...leaf(ORIENTATION_NAMES[o], { kind: 'paper', orientation: o }), checked: paper.orientation === o })),
    },
    {
      type: 'submenu', label: 'Paper size', disabled: false,
      items: PAPER_SIZES.map((size): MenuLeaf => ({ ...leaf(size, { kind: 'paper', size }), literal: true, checked: paper.size === size })),
    },
  ]
  const radio = <T extends string>(values: readonly T[], names: Record<T, string>, current: T, action: (v: T) => MenuAction): MenuItem[] =>
    values.map((v): MenuLeaf => ({ ...leaf(names[v], action(v)), checked: current === v }))
  let own: MenuItem[] = []
  switch (target.pointing) {
    case 'sheet-grid': {
      const manual = !print.fitHours && !print.fitDays
      const value = Math.round(print.scale)
      own = [
        // typed only when neither fit is on: otherwise it is a readout, not a cause
        {
          type: 'field', label: 'Scale of the days', unit: '%', whole: true, disabled: !manual,
          value: manual ? value : Math.round(target.derivedScale ?? print.scale), min: SCALE_RANGE.min, max: SCALE_RANGE.max,
          action: { kind: 'setting', setting: 'printScale', value },
        },
        { ...leaf('All hours on one sheet', { kind: 'print-fit', fit: 'hours', on: !print.fitHours }), mark: print.fitHours ? 'all' : 'none' },
        { ...leaf('All days on one sheet', { kind: 'print-fit', fit: 'days', on: !print.fitDays }), mark: print.fitDays ? 'all' : 'none' },
      ]
      break
    }
    case 'sheet-bloc': {
      const block = target.block
      if (block !== undefined && block in BLOCK_NAMES) {
        own = radio(['every-page', 'first-page', 'none'] as const, PRINT_ON_NAMES, resolveView(doc).blocks[block].printOn, (printOn) => ({ kind: 'bloc-print', block, printOn }))
      }
      break
    }
    case 'sheet-band': own = radio(BAND_REPEATS, BAND_NAMES, print.band, (band) => ({ kind: 'print-band', band })); break
    case 'sheet-axis': own = radio(AXIS_REPEATS, AXIS_NAMES, print.axis, (axis) => ({ kind: 'print-axis', axis })); break
    default: break
  }
  return own.length === 0 ? sheet : [...own, rule(), ...sheet]
}
