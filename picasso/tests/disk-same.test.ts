// The disk guard's one exception (sync spec, ticket 03): a file that changed to
// exactly what is on screen is adopted as the baseline, and is not a conflict.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { diskEqualsScreen } from '../src/disk-same.ts'
import { touchModified } from '../src/model.ts'
import { camp, place } from './board-fixtures.ts'

const screen = () => {
  const base = camp(2, ['Hiboux', 'Loutres'])
  const [doc] = place(base, { dayId: base.days[0].id, start: '09:00', end: '10:00', label: 'Montage' })
  return doc
}

test('a file equal to the screen but for the stamp is the new baseline', () => {
  const doc = screen()
  const disk = touchModified(doc, '2026-12-15T09:00:00.000Z')
  const adopted = diskEqualsScreen(JSON.stringify(disk), doc, 'Sans titre')
  assert.notEqual(adopted, null)
  assert.equal(adopted?.modified, '2026-12-15T09:00:00.000Z')
})

test('a file that differs, however slightly, is a conflict as ever', () => {
  const doc = screen()
  const other = { ...doc, title: `${doc.title} (2)` }
  assert.equal(diskEqualsScreen(JSON.stringify(other), doc, 'Sans titre'), null)
  const moved = { ...doc, activities: doc.activities.map((a) => ({ ...a, end: '10:30' })) }
  assert.equal(diskEqualsScreen(JSON.stringify(moved), doc, 'Sans titre'), null)
})

test('another identity is not the same planning', () => {
  const doc = screen()
  assert.equal(diskEqualsScreen(JSON.stringify({ ...doc, docId: 'autre' }), doc, 'Sans titre'), null)
})

test('a file that cannot be read as a planning is a conflict, never adopted', () => {
  const doc = screen()
  for (const text of [null, '', '   ', '{not json', JSON.stringify({ title: 'x' })]) {
    assert.equal(diskEqualsScreen(text, doc, 'Sans titre'), null, String(text))
  }
})
