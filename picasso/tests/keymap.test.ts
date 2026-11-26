// The board's keymap as data: what each press asks of the editor, and that
// every line of the shortcut sheet is a press the table really answers. No
// DOM, no store — a press in, intents out.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { KEYMAP, bindingOf, keyPress, keyboardLines, matchKey, resolveKey } from '../src/keymap.ts'
import type { Example, HeldLetter, KeyIntent } from '../src/keymap.ts'

const ask = (press: Example['press'], ...held: HeldLetter[]): KeyIntent[] => resolveKey(keyPress(press), new Set(held))
const kinds = (intents: KeyIntent[]) => intents.map((i) => i.kind)

test('every line of the sheet is a press its own row answers', () => {
  for (const row of KEYMAP) {
    for (const { binding, example } of row.lines) {
      const hit = matchKey(keyPress(example.press), new Set(example.held ?? []))
      assert.equal(hit?.row.id, row.id, `${row.id}: « ${binding} » does not reach its row`)
    }
  }
})

test('rows are unique, and no sheet line is printed twice', () => {
  assert.equal(new Set(KEYMAP.map((r) => r.id)).size, KEYMAP.length)
  const bindings = KEYMAP.flatMap((r) => r.lines.map((l) => l.binding))
  assert.equal(new Set(bindings).size, bindings.length)
})

test('a command’s key is read off its row', () => {
  assert.equal(bindingOf('save'), 'Ctrl+S')
  assert.equal(bindingOf('create'), 'N')
  assert.equal(bindingOf('hours'), null)
  assert.ok(!keyboardLines().some((l) => l.binding === 'Ctrl+S' || l.binding === 'N'))
})

test('save is the bare chord, once; Ctrl or ⌘ alike', () => {
  assert.deepEqual(ask({ key: 's', ctrl: true }), [{ kind: 'save' }])
  assert.deepEqual(ask({ key: 'S', meta: true }), [{ kind: 'save' }])
  assert.deepEqual(ask({ key: 's', ctrl: true, shift: true }), [])
  assert.deepEqual(ask({ key: 's', ctrl: true, alt: true }), [])
  assert.deepEqual(ask({ key: 's', ctrl: true, repeat: true }), [])
  assert.deepEqual(ask({ key: 's' }), [])
})

test('undo and its two redo spellings; Ctrl+Shift+Y is not one', () => {
  assert.deepEqual(kinds(ask({ key: 'z', ctrl: true })), ['undo'])
  assert.deepEqual(kinds(ask({ key: 'z', meta: true, shift: true })), ['redo'])
  assert.deepEqual(kinds(ask({ key: 'y', ctrl: true })), ['redo'])
  assert.deepEqual(ask({ key: 'y', ctrl: true, shift: true }), [])
  assert.deepEqual(ask({ key: 'z', ctrl: true, alt: true }), [])
})

test('the clipboard chords leave text fields and key repeat alone', () => {
  assert.deepEqual(kinds(ask({ key: 'x', ctrl: true })), ['cut'])
  assert.deepEqual(kinds(ask({ key: 'c', meta: true })), ['copy'])
  assert.deepEqual(kinds(ask({ key: 'v', ctrl: true })), ['paste'])
  assert.deepEqual(ask({ key: 'c', ctrl: true, inText: true }), [])
  assert.deepEqual(ask({ key: 'v', ctrl: true, repeat: true }), [])
  assert.deepEqual(ask({ key: 'c', ctrl: true, shift: true }), [])
})

test('Enter opens the card, except from a control or a held key', () => {
  assert.deepEqual(kinds(ask({ key: 'Enter' })), ['edit'])
  assert.deepEqual(ask({ key: 'Enter', inControl: true }), [])
  assert.deepEqual(ask({ key: 'Enter', repeat: true }), [])
  assert.deepEqual(ask({ key: 'Enter', shift: true }), [])
})

test('Delete and Backspace delete, repeating, with Shift but not with Ctrl, ⌘ or Alt', () => {
  for (const key of ['Delete', 'Backspace']) {
    assert.deepEqual(kinds(ask({ key })), ['delete'])
    assert.deepEqual(kinds(ask({ key, repeat: true })), ['delete'])
    assert.deepEqual(kinds(ask({ key, shift: true })), ['delete'])
    for (const mod of ['ctrl', 'meta', 'alt'] as const) assert.deepEqual(ask({ key, [mod]: true }), [])
  }
})

test('N creates, as a plain press only', () => {
  assert.deepEqual(kinds(ask({ key: 'n' })), ['create'])
  assert.deepEqual(ask({ key: 'n', repeat: true }), [])
  assert.deepEqual(ask({ key: 'n', shift: true }), [])
  assert.deepEqual(ask({ key: 'n', ctrl: true }), [])
})

test('C, D and E are held letters, and a chord with them is not', () => {
  for (const letter of ['c', 'd', 'e'] as const) {
    assert.deepEqual(ask({ key: letter }), [{ kind: 'hold', letter }])
    assert.deepEqual(ask({ key: letter.toUpperCase(), shift: true }), [{ kind: 'hold', letter }])
    assert.deepEqual(ask({ key: letter, alt: true }), [])
  }
  // Ctrl+D is the browser's bookmark, and Ctrl+C is a copy, not a held C
  assert.deepEqual(ask({ key: 'd', ctrl: true }), [])
  assert.deepEqual(kinds(ask({ key: 'c', ctrl: true })), ['copy'])
  assert.deepEqual(ask({ key: 'q' }), [])
})

test('an arrow walks the selection, and Shift extends it', () => {
  assert.deepEqual(ask({ key: 'ArrowLeft' }), [{ kind: 'walk', direction: 'left', extend: false }])
  assert.deepEqual(ask({ key: 'ArrowUp', shift: true }), [{ kind: 'walk', direction: 'up', extend: true }])
  // Alt+arrow is the browser's Back; ⌘+arrow likewise
  for (const mod of ['ctrl', 'meta', 'alt'] as const) assert.deepEqual(ask({ key: 'ArrowLeft', [mod]: true }), [])
})

test('under D an arrow moves, under C it copies, and Shift is nobody’s', () => {
  assert.deepEqual(ask({ key: 'ArrowRight' }, 'd'), [{ kind: 'move', direction: 'right' }])
  assert.deepEqual(ask({ key: 'ArrowRight' }, 'c'), [{ kind: 'copy-step', direction: 'right' }])
  assert.deepEqual(ask({ key: 'ArrowRight', shift: true }, 'd'), [])
  assert.deepEqual(ask({ key: 'ArrowRight', shift: true }, 'c'), [])
  assert.deepEqual(ask({ key: 'ArrowRight', alt: true }, 'd'), [])
})

test('under E ↑/↓ resize an edge, the end by default and the start with Shift', () => {
  assert.deepEqual(ask({ key: 'ArrowDown' }, 'e'), [{ kind: 'resize', edge: 'end', direction: 'down' }])
  assert.deepEqual(ask({ key: 'ArrowUp', shift: true }, 'e'), [{ kind: 'resize', edge: 'start', direction: 'up' }])
})

test('under E ← and → flip the whole day, and fall back to walking when the editor declines', () => {
  assert.deepEqual(ask({ key: 'ArrowRight' }, 'e'), [
    { kind: 'span', direction: 'right' }, { kind: 'walk', direction: 'right', extend: false },
  ])
  // Shift means nothing sideways under E: the board's own extending walk
  assert.deepEqual(ask({ key: 'ArrowLeft', shift: true }, 'e'), [{ kind: 'walk', direction: 'left', extend: true }])
})

test('Escape gives up the gesture, whatever is held', () => {
  assert.deepEqual(ask({ key: 'Escape' }), [{ kind: 'abandon' }])
  assert.deepEqual(ask({ key: 'Escape' }, 'd', 'e'), [{ kind: 'abandon' }])
})

test('the keymap is a pure function of the press and the held letters', () => {
  const press = keyPress({ key: 'ArrowDown' })
  const held = new Set<string>(['d'])
  const first = resolveKey(press, held)
  assert.deepEqual(resolveKey(press, held), first)
  assert.deepEqual([...held], ['d'])
  assert.deepEqual(JSON.parse(JSON.stringify(first)), first)
})

test('typing into a field is not the board’s: only saving and giving up reach it from there', () => {
  const inField = { inText: true }
  for (const press of [
    { key: 'n' }, { key: 'd' }, { key: 'e' }, { key: 'c' }, { key: 'Delete' }, { key: 'Backspace' }, { key: 'Enter' },
    { key: 'ArrowDown' }, { key: 'ArrowUp', shift: true }, { key: 'z', ctrl: true }, { key: 'y', ctrl: true }, { key: 'v', ctrl: true },
  ]) assert.deepEqual(ask({ ...press, ...inField }), [], JSON.stringify(press))
  assert.deepEqual(kinds(ask({ key: 's', ctrl: true, ...inField })), ['save'])
  assert.deepEqual(kinds(ask({ key: 'Escape', ...inField })), ['abandon'])
  // …and the same presses still mean what they mean on the board
  assert.deepEqual(kinds(ask({ key: 'n' })), ['create'])
  assert.deepEqual(kinds(ask({ key: 'z', ctrl: true })), ['undo'])
})

test('Tab along a header row is on the sheet, and asks the board for nothing', () => {
  assert.ok(keyboardLines().some((l) => l.binding === 'Tab / Shift+Tab'))
  assert.deepEqual(ask({ key: 'Tab', inText: true }), [])
  // outside a field Tab stays the browser's
  assert.equal(matchKey(keyPress({ key: 'Tab' }), new Set()), null)
})

test('T asks for a new annotation, and only as a plain press', () => {
  assert.deepEqual(ask({ key: 't' }), [{ kind: 'create-note' }])
  assert.deepEqual(ask({ key: 'T' }), [{ kind: 'create-note' }])
  assert.deepEqual(ask({ key: 't', ctrl: true }), [])
  assert.deepEqual(ask({ key: 't', shift: true }), [])
  assert.deepEqual(ask({ key: 't', repeat: true }), [], 'autorepeat would pile up notes')
  assert.deepEqual(ask({ key: 't', inText: true }), [], 'a letter typed into a field')
  assert.equal(keyboardLines().some((l) => l.label === 'New annotation' && l.binding === 'T'), true, 'and it is on the sheet')
})
