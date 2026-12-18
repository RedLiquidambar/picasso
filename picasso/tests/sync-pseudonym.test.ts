// A pseudonym is whatever a stranger's presence says: bounded and cleaned where
// it is read (decision 500). Pure.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { PSEUDONYM_MAX, capPseudonym, cleanPseudonym, peerName, tidyStoredPseudonym } from '../src/sync/pseudonym.ts'

test('a plain name is kept as it is', () => {
  assert.equal(cleanPseudonym('Léa'), 'Léa')
})

test('spaces are trimmed and runs of them reduced to one', () => {
  assert.equal(cleanPseudonym('  Léa   la   Loutre \t'), 'Léa la Loutre')
})

test('more than 30 characters are cut, counting code points, not UTF-16 units', () => {
  assert.equal(PSEUDONYM_MAX, 30)
  assert.equal(Array.from(cleanPseudonym('x'.repeat(31))).length, 30)
  const emojis = '🦦'.repeat(40)
  assert.equal(cleanPseudonym(emojis), '🦦'.repeat(30))
  assert.equal(cleanPseudonym('é'.repeat(30)), 'é'.repeat(30))
})

test('a cut never leaves a trailing space', () => {
  assert.equal(cleanPseudonym(`${'a'.repeat(29)} bcd`), 'a'.repeat(29))
})

test('control, zero-width and directional characters are removed', () => {
  assert.equal(cleanPseudonym('Lé\u0000a\u0007'), 'Léa')
  assert.equal(cleanPseudonym('A​d‏m‮i‪n⁦⁩﻿'), 'Admin')
  assert.equal(cleanPseudonym('\u0085\u009Fx\u007F'), 'x')
})

test('nothing left is the empty string', () => {
  assert.equal(cleanPseudonym('   ​‮  '), '')
  assert.equal(cleanPseudonym(''), '')
})

test('a name read from presence: cleaned, and « Guest » when nothing is left or it is not text', () => {
  assert.equal(peerName('  Tom‮ '), 'Tom')
  assert.equal(peerName('​'), 'Guest')
  assert.equal(peerName(undefined), 'Guest')
  assert.equal(peerName(42), 'Guest')
})

const graphemes = (text: string): number => Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)).length

test('the cut is by grapheme: a flag, a family or a skin-toned emoji at the border is whole or gone', () => {
  const flag = '🇫🇷'
  const family = '👨‍👩‍👧‍👦'
  const hand = '👍🏽'
  for (const unit of [flag, family, hand]) {
    const cleaned = cleanPseudonym(`${'a'.repeat(29)}${unit}${unit}`)
    assert.equal(graphemes(cleaned), 30, unit)
    assert.ok(cleaned.endsWith(unit), unit)
    assert.equal(cleanPseudonym(unit.repeat(40)), unit.repeat(30), unit)
  }
  // a family keeps its joiners, an emoji presentation selector is kept after a pictograph
  assert.equal(cleanPseudonym(family), family)
  assert.equal(cleanPseudonym('❤️'), '❤️')
})

test('zero-width joiners and selectors that do not belong to an emoji are removed', () => {
  assert.equal(cleanPseudonym('a‍b️c︎d'), 'abcd')
})

test('tags, variation selectors, invisible operators and blank look-alikes are removed', () => {
  const hidden = '\u{E0041}\u{E007F}\u{E0100}⁠⁡⁤⁪⁯؜­͏᠎ᅟᅠㅤﾠ⠀￹￺￻'
  assert.equal(cleanPseudonym(`A${hidden}B`), 'AB')
  assert.equal(cleanPseudonym(hidden), '')
  assert.equal(peerName(hidden), 'Guest', 'a name that is all invisible is the guest')
})

test('stacked combining marks are bounded: at most three on a letter', () => {
  const zalgo = `e${'́̂̃̄̅̆'.repeat(10)}`
  assert.equal(cleanPseudonym(zalgo), 'é̂̃')
  assert.equal(graphemes(cleanPseudonym('é'.repeat(40))), 30)
})

test('cleaning is idempotent', () => {
  const samples = ['  Léa   la  Loutre ', 'x'.repeat(100), `${'a'.repeat(29)}👨‍👩‍👧‍👦👨‍👩‍👧‍👦`, '‮Admin​', 'é̂̃̄̅', '🇫🇷🇫🇷🇫🇷', '', '‍‍', 'a‍b', '❤️ ❤️']
  for (const raw of samples) assert.equal(cleanPseudonym(cleanPseudonym(raw)), cleanPseudonym(raw), JSON.stringify(raw))
})

test('what is typed keeps its spaces; it is capped and cleaned of the invisible only', () => {
  assert.equal(capPseudonym('Léa '), 'Léa ')
  assert.equal(capPseudonym('a‮b  c'), 'ab  c')
  assert.equal(graphemes(capPseudonym('x'.repeat(100))), 30)
})

test('a long or hostile value stored before the limits is rewritten clean at start, once', () => {
  let value: string | null = `Admin‮${'x'.repeat(500)}`
  const storage = { get: () => value, set: (v: string) => { value = v } }
  assert.equal(tidyStoredPseudonym(storage), true)
  assert.equal(graphemes(value ?? ''), 30)
  assert.ok(!(value ?? '').includes('‮'))
  assert.equal(tidyStoredPseudonym(storage), false, 'already clean: nothing written')
  value = null
  assert.equal(tidyStoredPseudonym(storage), false, 'nothing stored: nothing written')
  assert.equal(value, null)
})

test('a peer who sends 10 000 characters is brought back to 30', () => {
  assert.equal(Array.from(peerName('Z'.repeat(10_000))).length, 30)
})
