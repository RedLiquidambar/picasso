// What a file's embedded document text MEANS — the one decision the boot
// path makes before anything is on screen, kept pure so it can be tested the
// way the model is: plain data in, plain data out, no DOM, nothing mocked.
//
// The DOM half (kernel wiring, mounting) is verified in a browser; this is
// the half where being wrong corrupts someone's planning rather than merely
// looking wrong.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { UNTITLED, planningFrom } from '../src/boot.ts'
import { addTrack, createPlanning, validatePlanning } from '../src/model.ts'

test('an absent or empty document block starts a new planning: one Day, one unnamed Track', () => {
  for (const text of [null, '', '   ', '\n\n']) {
    const result = planningFrom(text, 'Planning sans titre')
    assert.equal(result.ok, true, `expected ${JSON.stringify(text)} to start an empty planning`)
    if (!result.ok) return
    assert.equal(result.doc.days.length, 1)
    assert.deepEqual(result.doc.tracks.map((t) => t.label), [''])
    assert.deepEqual(result.doc.activities, [])
    // a real, valid planning — not a husk the rest of the app has to special-case
    assert.deepEqual(validatePlanning(result.doc), { ok: true, problems: [] })
    // the CALLER supplies the default title, already translated: the title
    // is document data, so a French reader's new planning must not be born
    // holding an English string the app would then never translate
    assert.equal(result.doc.title, 'Planning sans titre')
  }
})

test('each fresh planning gets its own identity', () => {
  const a = planningFrom(null, UNTITLED)
  const b = planningFrom(null, UNTITLED)
  assert.ok(a.ok && b.ok)
  assert.notEqual(a.doc.docId, b.doc.docId)
})

test('a block holding a planning yields that planning, unchanged', () => {
  let doc = createPlanning('Camp d’été 2026', { dayCount: 2, startDate: '2026-07-01' })
  doc = addTrack(doc, { label: 'Tout le camp' })

  const result = planningFrom(JSON.stringify(doc), UNTITLED)
  assert.ok(result.ok, 'a valid planning must load')
  assert.deepEqual(result.doc, doc)
})

test('a newer file keeps the fields this build has never heard of', () => {
  // The additive-format invariant reaches the boot path too: reading a file
  // must not quietly drop what a later version wrote into it, or the next
  // save would strip it (docs/PLATFORM.md §3).
  const doc = { ...createPlanning('Camp', { dayCount: 1 }), version: 7, printSettings: { paper: 'A3' } }
  const result = planningFrom(JSON.stringify(doc), UNTITLED)
  assert.ok(result.ok)
  assert.deepEqual(result.doc, doc)
})

test('a block that is not JSON reports it instead of throwing', () => {
  const result = planningFrom('{ ceci n’est pas du JSON', UNTITLED)
  assert.equal(result.ok, false)
  if (result.ok) return
  assert.equal(result.problems.length, 1)
  assert.equal(result.problems[0].path, '')
  assert.match(result.problems[0].message, /JSON/i)
})

test('a planning that fails validation reports every offending path', () => {
  const doc = createPlanning('Camp', { dayCount: 1 })
  const broken = {
    ...doc,
    activities: [{
      id: 'a1', dayId: 'aucun-jour', trackId: 't1',
      start: '09:00', end: '08:00', label: 'Constructions',
    }],
  }
  const result = planningFrom(JSON.stringify(broken), UNTITLED)
  assert.equal(result.ok, false)
  if (result.ok) return
  const paths = result.problems.map((p) => p.path)
  assert.ok(paths.includes('activities[0].dayId'), paths.join(', '))
  assert.ok(paths.includes('activities[0].end'), paths.join(', '))
  // the message names the offending value, so the report is actionable
  assert.match(result.problems.find((p) => p.path === 'activities[0].dayId')!.message, /aucun-jour/)
})

test('a file of the wrong format is refused rather than half-read', () => {
  const notAPicasso = JSON.stringify({ docId: 'x', title: 'Deck', format: 'bento/slides', version: 1 })
  const result = planningFrom(notAPicasso, UNTITLED)
  assert.equal(result.ok, false)
  if (result.ok) return
  assert.ok(result.problems.some((p) => p.path === 'format'), 'the format mismatch must be named')
})
