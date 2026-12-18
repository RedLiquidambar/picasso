// The badges of the first row and the list behind them, as data (sync, ticket 08).
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { initialsOf, peersBar } from '../src/sync/peer-badges.ts'
import { peersOnBoard } from '../src/sync/peers-on-board.ts'
import type { PersonView } from '../src/sync/peers-on-board.ts'

const words = { guest: 'Invité', you: 'vous', away: 'onglet en arrière-plan' }
const person = (actor: string, name: string, extra: Partial<PersonView> = {}): PersonView =>
  ({ actor, name, color: '#f95040', away: false, me: false, ...extra })

test('the badge holds the first two letters, in capitals', () => {
  assert.equal(initialsOf('léa'), 'LÉ')
  assert.equal(initialsOf('Thomas Martin'), 'TH')
  assert.equal(initialsOf('  sam '), 'SA')
})

test('a name of one letter gives one letter', () => {
  assert.equal(initialsOf('x'), 'X')
})

test('a letter is never cut: an astral character, or a letter with its accent, counts as one', () => {
  assert.equal(initialsOf('𝒜𝒷cd'), '𝒜𝒷'.toLocaleUpperCase())
  assert.equal(initialsOf('𝒜𝒷cd').length, 4, 'two characters of two UTF-16 units each')
  assert.equal(initialsOf('émile'), 'ÉM', 'e and its combining accent stay together')
  assert.equal(initialsOf('😀😀😀'), '😀😀', 'with no letter in front, an emoji is a whole character, never half of one')
})

test('signs and spaces in front are skipped; a name with none still gives something', () => {
  assert.equal(initialsOf('J-P'), 'JP')
  assert.equal(initialsOf('  ~~léa'), 'LÉ')
  assert.equal(initialsOf('--'), '--')
})

test("one's own badge shows even when alone, and nothing shows before one has said yes", () => {
  const alone = peersBar([person('a', 'Léa', { me: true })], words)
  assert.deepEqual(alone.badges.map((b) => b.initials), ['LÉ'])
  assert.deepEqual(alone.rows.map((r) => r.label), ['Léa (vous)'])
  assert.deepEqual(peersBar([], words), { badges: [], rows: [] })
})

test("the machine's language never changes a badge", () => {
  const real = String.prototype.toLocaleUpperCase
  // a machine that reads « i » as the Turkish dotted capital
  String.prototype.toLocaleUpperCase = function (this: string) { return real.call(this, 'tr') }
  try {
    assert.equal('ilker'.toLocaleUpperCase(), 'İLKER', 'the stand-in really is Turkish')
    assert.equal(initialsOf('ilker'), 'IL')
  } finally { String.prototype.toLocaleUpperCase = real }
})

test('a letter whose capital is two letters stays within two', () => {
  assert.equal(initialsOf('ßa'), 'SS')
})

test('a decomposed accent stays with its letter', () => {
  assert.equal(initialsOf('e\u0301lise'), 'E\u0301L')
})

test('two people with the same initials stay apart by colour, and the list says who is who', () => {
  const room = peersOnBoard([
    { actor: 'a', name: 'Marie', since: 1, sel: [], me: true },
    { actor: 'b', name: 'Martin', since: 2, sel: [] },
  ], [])
  const { badges, rows } = peersBar(room.people, words)
  assert.equal(badges[0].initials, 'MA')
  assert.equal(badges[1].initials, 'MA')
  assert.notEqual(badges[0].color, badges[1].color)
  assert.deepEqual(rows.map((r) => r.label), ['Marie (vous)', 'Martin'])
})

test('the list carries the whole name, the colour, « (vous) » on oneself and the background tab', () => {
  const { rows, badges } = peersBar([person('a', 'Léa', { me: true, color: '#00a81c' }), person('b', 'Thomas Martin', { away: true, color: '#b28900' })], words)
  assert.deepEqual(rows.map((r) => [r.label, r.color, r.away]), [['Léa (vous)', '#00a81c', false], ['Thomas Martin', '#b28900', true]])
  assert.equal(rows[1].title, 'Thomas Martin — onglet en arrière-plan')
  assert.equal(rows[0].title, 'Léa')
  assert.equal(badges[1].away, true)
  assert.equal(badges.length, 2)
})

test('someone with no pseudonym is the guest, in the words of the screen', () => {
  const { rows, badges } = peersBar([person('a', 'Guest', { me: true }), person('b', '')], words)
  assert.deepEqual(rows.map((r) => r.label), ['Invité (vous)', 'Invité'])
  assert.equal(badges[0].initials, 'IN')
})

test('the words on a badge are black or white, whichever reads better on its colour', () => {
  const { badges } = peersBar([person('a', 'A', { color: '#000080' }), person('b', 'B', { color: '#ffff00' })], words)
  assert.deepEqual(badges.map((b) => b.ink), ['#ffffff', '#000000'])
})

test('the order is the room\'s: oneself first, then in order of arrival', () => {
  const room = peersOnBoard([
    { actor: 'c', name: 'Cé', since: 30, sel: [] },
    { actor: 'a', name: 'Al', since: 10, sel: [] },
    { actor: 'm', name: 'Moi', since: 20, sel: [], me: true },
  ], [])
  assert.deepEqual(peersBar(room.people, words).rows.map((r) => r.label), ['Moi (vous)', 'Al', 'Cé'])
})
