// The command table and the ruban's arithmetic as data (ruban slice, ticket
// 02): what each group holds, what is greyed or absent, that no key of the
// table is missing from the shortcut sheet, and which groups fold at which
// width. Nothing here draws anything.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  GROUP_IDS, OPENING_PRIORITY, commandGroups, foldRow, recordUse, shortcutSheet,
} from '../src/commands.ts'
import { CARD_KEYS, keyboardLines } from '../src/keymap.ts'
import type { Command, CommandGroup, GroupId } from '../src/commands.ts'

const editing = (selected = 1) => commandGroups({ mode: 'edit', selected })
const reading = () => commandGroups({ mode: 'show', selected: 0 })
const group = (groups: CommandGroup[], id: GroupId) => groups.find((g) => g.id === id)!
const command = (groups: CommandGroup[], id: string): Command =>
  groups.flatMap((g) => g.commands).find((c) => c.id === id)!

test('the six groups come in the ruban’s order, each with one big button', () => {
  const groups = editing()
  assert.deepEqual(groups.map((g) => g.id), [...GROUP_IDS])
  assert.deepEqual(groups.map((g) => g.commands.find((c) => c.size === 'big')?.label), [
    'Save', 'Planning fields…', 'New activity', 'Edit interface', 'Preview and print…', 'Help',
  ])
  for (const g of groups) assert.equal(g.commands.filter((c) => c.size === 'big').length, 1, g.id)
  assert.deepEqual(group(groups, 'file').commands.map((c) => c.label), ['New picasso…', 'Save', 'Edit a copy…', 'History…'])
  assert.deepEqual(group(groups, 'general').commands.map((c) => c.label),
    ['Planning fields…', 'Start date', 'Hours', 'Number of days'])
  assert.deepEqual(group(groups, 'display').commands.map((c) => c.label),
    ['Edit interface', 'Background', 'Time scale', 'Row height', 'Width', 'Date format', 'Theme'])
  // Aide holds what acts on the PROGRAM and not on the planning — which is
  // why « Mettre à jour… » is here and not in Fichier (notes 393, ticket 07),
  // and why the language has a button of its own beside it (notes 423)
  assert.deepEqual(group(groups, 'help').commands.map((c) => c.label),
    ['Help', 'Update…', 'Language', 'Shortcuts', 'About'])
})

test('a command is data: label, icon, enabled, action and binding — no markup', () => {
  for (const c of editing().flatMap((g) => g.commands)) {
    assert.equal(typeof c.label, 'string')
    assert.equal(typeof c.icon, 'string')
    assert.equal(typeof c.enabled, 'boolean')
    assert.equal(c.action.kind, c.id)
    assert.ok(c.binding === null || typeof c.binding === 'string')
    assert.ok(!/[<>]/.test(c.label))
  }
  assert.deepEqual(JSON.parse(JSON.stringify(editing())), editing())
})

test('nothing in the table is unbuilt any more: every command is enabled in Édition', () => {
  const groups = editing()
  // Aide was the last one that was present and dead; with the site published
  // it opens it, so the table has no « pas encore disponible » left — which is
  // why `dead()` and its flag are gone from the module (ticket 09).
  for (const c of groups.flatMap((g) => g.commands)) {
    assert.equal(c.enabled, true, c.id)
    assert.equal(c.reason, undefined, c.id)
  }
  // the three of Aide that act on the program, and the big button of Impression
  assert.equal(command(groups, 'help').enabled, true)
  assert.equal(command(groups, 'shortcuts').enabled, true)
  assert.equal(command(groups, 'about').enabled, true)
  assert.equal(command(groups, 'update').enabled, true)
  assert.equal(command(groups, 'print').enabled, true)
})

test('with an empty selection, the one command that needs a selection is disabled', () => {
  const none = editing(0)
  const create = command(none, 'create')
  assert.equal(create.enabled, false)
  assert.ok(create.reason)
  assert.equal(command(editing(1), 'create').enabled, true)
  assert.equal(command(editing(3), 'create').enabled, true)
  // nothing else cares about the selection
  const enabledOf = (groups: CommandGroup[]) => groups.flatMap((g) => g.commands).filter((c) => c.id !== 'create').map((c) => c.enabled)
  assert.deepEqual(enabledOf(none), enabledOf(editing(1)))
})

test('in Lecture, Général and Activité are absent — not greyed', () => {
  const groups = reading()
  assert.deepEqual(groups.map((g) => g.id), ['file', 'display', 'print', 'help'])
  assert.equal(command(groups, 'hours'), undefined)
  assert.equal(command(groups, 'create'), undefined)
})

test('in Lecture, what changes the planning is disabled with a reason; saving and the theme are not', () => {
  const groups = reading()
  for (const id of ['blocks', 'time-scale', 'row-height', 'width', 'date-format']) {
    const c = command(groups, id)
    assert.equal(c.enabled, false, id)
    assert.ok(c.reason, id)
    assert.equal(command(editing(), id).enabled, true, id)
  }
  assert.equal(command(groups, 'theme').enabled, true)
  assert.equal(command(groups, 'save').enabled, true)
  assert.equal(command(groups, 'history').enabled, true)
})

test('every binding in the table appears in the shortcut sheet', () => {
  for (const groups of [editing(), editing(0), reading()]) {
    const sheet = shortcutSheet(groups).flatMap((s) => s.rows)
    for (const c of groups.flatMap((g) => g.commands)) {
      if (c.binding === null) continue
      assert.ok(sheet.some((r) => r.binding === c.binding && r.label === c.label), `${c.id} (${c.binding}) is missing from the sheet`)
    }
    for (const k of keyboardLines()) assert.ok(sheet.some((r) => r.binding === k.binding && r.label === k.label), k.binding)
  }
  // …and the sheet invents none: every row is a command's or a keyboard-only key's
  const all = editing().flatMap((g) => g.commands)
  for (const row of shortcutSheet(editing()).flatMap((s) => s.rows)) {
    assert.ok(all.some((c) => c.binding === row.binding) || keyboardLines().some((k) => k.binding === row.binding) || CARD_KEYS.some((k) => k.binding === row.binding), row.binding)
  }
})

test('the sheet is sectioned by group, skips groups with no key, and ends with the keyboard’s own', () => {
  const sections = shortcutSheet(editing())
  assert.deepEqual(sections.map((s) => s.title), ['File', 'Activity', 'Keyboard', 'Cards'])
  assert.deepEqual(sections[0].rows, [{ label: 'Save', binding: 'Ctrl+S' }])
  assert.deepEqual(sections[1].rows, [{ label: 'New activity', binding: 'N' }])
  // a group absent in Lecture has no section either
  assert.deepEqual(shortcutSheet(reading()).map((s) => s.title), ['File', 'Keyboard'])
  // no binding is given to two different commands
  const bindings = [...editing().flatMap((g) => g.commands.map((c) => c.binding)), ...keyboardLines().map((k) => k.binding)].filter(Boolean)
  assert.equal(new Set(bindings).size, bindings.length)
})

// ── the accordion ────────────────────────────────────────────────────────

const natural = { file: 200, general: 240, activity: 260, display: 300, print: 120, help: 120 } as const
const title = { file: 40, general: 50, activity: 50, display: 50, print: 50, help: 40 } as const
const ids: GroupId[] = [...GROUP_IDS]
const OPEN_ALL = ids.reduce((n, id) => n + natural[id], 0)
const foldedIds = (folds: ReturnType<typeof foldRow>) => folds.filter((f) => f.folded).map((f) => f.id)
const fold = (available: number, extra: Partial<Parameters<typeof foldRow>[0]> = {}) =>
  foldRow({ groups: ids, available, natural, folded: title, ...extra })

test('the opening priority runs Aide to Fichier, folding from the right', () => {
  assert.deepEqual([...OPENING_PRIORITY], ['help', 'print', 'display', 'activity', 'general', 'file'])
})

test('at a width fitting all six, nothing folds', () => {
  assert.deepEqual(foldedIds(fold(OPEN_ALL)), [])
  assert.deepEqual(foldedIds(fold(5000)), [])
})

test('one pixel short folds Aide alone; four open leave Impression and Aide folded', () => {
  assert.deepEqual(foldedIds(fold(OPEN_ALL - 1)), ['help'])
  // 200 + 240 + 260 + 300 open, the last two as titles
  const four = natural.file + natural.general + natural.activity + natural.display + title.print + title.help
  assert.deepEqual(foldedIds(fold(four)), ['print', 'help'])
  assert.deepEqual(foldedIds(fold(four - 1)), ['display', 'print', 'help'])
})

test('at a width fitting none, every group is folded to its title and the row keeps its order', () => {
  const folds = fold(10)
  assert.deepEqual(folds.map((f) => f.id), ids)
  assert.ok(folds.every((f) => f.folded))
})

test('the gap between groups is counted', () => {
  assert.deepEqual(foldedIds(fold(OPEN_ALL, { gap: 8 })), ['help'])
  assert.deepEqual(foldedIds(fold(OPEN_ALL + 5 * 8, { gap: 8 })), [])
})

test('within a session the group used longest ago gives way, never-used ones first', () => {
  let use = recordUse({}, 'file', 1)
  use = recordUse(use, 'display', 2)
  // never used: general, activity, print, help → they fold in priority order
  assert.deepEqual(foldedIds(fold(OPEN_ALL - 1, { use })), ['help'])
  const room = OPEN_ALL - natural.help - natural.print + title.help + title.print
  assert.deepEqual(foldedIds(fold(room - 1, { use })), ['activity', 'print', 'help'])
  // everything used: the oldest use folds, not the rightmost
  const all = ids.reduce((log, id, i) => recordUse(log, id, 10 - i), {})
  assert.deepEqual(foldedIds(fold(OPEN_ALL - 1, { use: all })), ['help'])
  const reversed = ids.reduce((log, id, i) => recordUse(log, id, i), {})
  assert.deepEqual(foldedIds(fold(OPEN_ALL - 1, { use: reversed })), ['file'])
  // using a group moves the fold off it
  const touched = recordUse(reversed, 'file', 100)
  assert.deepEqual(foldedIds(fold(OPEN_ALL - 1, { use: touched })), ['general'])
})

test('the row’s order never changes, whatever folds', () => {
  const orders = new Set<string>()
  for (const available of [5000, OPEN_ALL, OPEN_ALL - 1, 900, 600, 300, 10]) {
    for (const use of [{}, recordUse({}, 'help', 5), recordUse({}, 'file', 5)]) {
      orders.add(fold(available, { use }).map((f) => f.id).join())
    }
  }
  assert.deepEqual([...orders], [ids.join()])
  // …also in Lecture, where two groups are absent
  const lecture: GroupId[] = ['file', 'display', 'print', 'help']
  assert.deepEqual(foldRow({ groups: lecture, available: 10, natural, folded: title }).map((f) => f.id), lecture)
})

test('a group folded by hand stays folded; one opened by hand folds last', () => {
  assert.deepEqual(foldedIds(fold(5000, { forced: { display: 'folded' } })), ['display'])
  const protectedOpen = fold(OPEN_ALL - 1, { forced: { help: 'open' } })
  assert.deepEqual(foldedIds(protectedOpen), ['print'])
  // with nothing else left, a protected group gives way too
  const only = foldRow({ groups: ['file', 'help'], available: 50, natural, folded: title, forced: { file: 'open', help: 'open' } })
  assert.ok(only.every((f) => f.folded))
})

test('folding is pure: the inputs are never touched', () => {
  const use = recordUse({}, 'file', 1)
  const snapshot = structuredClone(use)
  recordUse(use, 'help', 2)
  fold(300, { use })
  assert.deepEqual(use, snapshot)
})

test('while the sheets are on screen, only the file, the theme, the print settings, the way out and the help stay live', () => {
  const groups = commandGroups({ mode: 'edit', selected: 1, previewing: true })
  const live = groups.flatMap((g) => g.commands).filter((c) => c.enabled).map((c) => c.id).sort()
  assert.deepEqual(live, ['about', 'edit-copy', 'fit-days', 'fit-hours', 'footer', 'header', 'help', 'language', 'new-planning', 'orientation', 'print', 'print-now', 'save', 'shortcuts', 'theme', 'update'].sort())
  assert.equal(command(groups, 'create').reason, 'Leave the preview first')
})

test('the orientation button says the orientation the paper has, and a click turns it', () => {
  const label = (landscape: boolean) =>
    commandGroups({ mode: 'edit', selected: 0, landscape }).flatMap((g) => g.commands).find((c) => c.id === 'orientation')!.label
  assert.equal(label(true), 'Landscape')
  assert.equal(label(false), 'Portrait')
})

test('the door to the preview says so while it is open, and stays enabled', () => {
  const door = (previewing: boolean, mode: 'show' | 'edit') =>
    commandGroups({ mode, selected: 0, previewing }).flatMap((g) => g.commands).find((c) => c.id === 'print')!
  assert.equal(door(false, 'edit').label, 'Preview and print…')
  assert.equal(door(true, 'edit').label, 'Close the preview')
  assert.equal(door(true, 'edit').enabled, true)
  assert.equal(door(true, 'show').enabled, true, 'in Lecture too')
})

test('the orientation button follows the print button, and the two small ones with it', () => {
  const ids = commandGroups({ mode: 'edit', selected: 0 }).find((g) => g.id === 'print')!.commands.map((c) => c.id)
  assert.deepEqual(ids.slice(0, 3), ['print', 'print-now', 'orientation'])
})

test('the sheet lists T and the keys of the cards, in Édition only', () => {
  const sheet = shortcutSheet(editing())
  assert.equal(sheet.flatMap((s) => s.rows).some((r) => r.label === 'New annotation' && r.binding === 'T'), true)
  const cards = sheet.find((s) => s.title === 'Cards')
  assert.deepEqual(cards?.rows.map((r) => r.binding), ['Enter', 'Ctrl+Enter', 'Ctrl+Shift+Enter', 'Shift+Enter', 'Escape'])
  assert.equal(shortcutSheet(reading()).some((s) => s.title === 'Cards'), false)
})
