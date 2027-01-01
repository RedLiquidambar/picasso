// The table, checked against itself and against the code that calls t().
// None of this needs a DOM: a catalogue is plain data, and the strings the
// app asks for are readable in its sources.
//
// What a table can get wrong without anyone noticing until a leader reads it:
// a cell left out of one column, a `{placeholder}` dropped in translation (the
// sentence then shows a hole where a number belonged), a `**bold**` marker
// left unpaired, and — for German — a « ß » where this project writes « ss ».
// Since 2026-12-19 the English sentence is stored once, as the row's key, so
// « the same keys in every language » is no longer something to check: it is
// what the shape guarantees.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { LOCALES, TABLE, catalogue } from '../src/locale.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

test('every declared column is filled, in every row', () => {
  // The rule for adding a language: a column is declared in `LOCALES` when it
  // is complete, and the list this prints is the translator's checklist until
  // then. A cell may legitimately be absent at RUNTIME — the kernel falls back
  // to the English key — but a language we offer in the picker is a language
  // we promise, so nothing may be missing from a declared one.
  for (const [column, code] of LOCALES.entries()) {
    const missing = Object.entries(TABLE)
      .filter(([, row]) => typeof row[column] !== 'string' || row[column] === '')
      .map(([key]) => key)
    assert.deepEqual(missing, [], `${code} is missing ${missing.length} of ${Object.keys(TABLE).length}`)
  }
})

test('no row carries a cell no column will ever read', () => {
  // A column may be filled BEFORE it is declared — that is how a translation
  // lands in pieces — but once every column is declared, a longer row is a
  // cell someone wrote into nothing, or a column that was removed and left
  // its cells behind.
  for (const [key, row] of Object.entries(TABLE)) {
    assert.ok(row.length <= LOCALES.length, `${key} has ${row.length} cells for ${LOCALES.length} columns`)
  }
})

test('a placeholder survives every translation', () => {
  // The keys ARE the English sentences, so `{n}` in a key must come out the
  // other side: `t()` interpolates by name and silently leaves a missing one
  // out of the sentence.
  for (const [key, row] of Object.entries(TABLE)) {
    for (const [column, code] of LOCALES.entries()) {
      const cell = row[column]
      if (typeof cell !== 'string') continue
      for (const name of key.match(/\{\w+\}/g) ?? []) {
        assert.ok(cell.includes(name), `${code}: ${key} loses ${name}`)
      }
      // and no translation invents one the sentence will never be handed
      for (const name of cell.match(/\{\w+\}/g) ?? []) {
        assert.ok(key.includes(name), `${code}: ${key} invents ${name}`)
      }
    }
  }
})

test('a bold marker stays paired', () => {
  // `**…**` in a dialog's description is shown in bold, and the translator
  // chooses which word carries the weight — but an odd number of markers
  // prints asterisks at a leader.
  for (const [key, row] of Object.entries(TABLE)) {
    if (!key.includes('**')) continue
    for (const cell of row) {
      if (typeof cell !== 'string') continue
      assert.equal((cell.match(/\*\*/g) ?? []).length % 2, 0, key)
    }
  }
})

test('the Italian column is punctuated the Italian way', () => {
  // The slip this pins: translating the French cell and keeping its spacing.
  // French writes « mot ? » and « guillemets », Italian writes none of those
  // spaces — and a cell copied from the column to its left is where they come
  // from, so the check is on the column, not on the translator's memory.
  for (const [key, cell] of Object.entries(catalogue('it'))) {
    assert.doesNotMatch(cell, / [?!;:»%]/, `${key} -> ${cell}`)
    assert.doesNotMatch(cell, /« /, `${key} -> ${cell}`)
    assert.ok(!cell.includes('„'), `${key} -> ${cell}`)
  }
})

test('the German column is spelled the Swiss way', () => {
  // Settled before the first German line was written: « ss », never « ß ».
  // The readers are Swiss scouts, where « ß » reads as foreign.
  for (const [key, cell] of Object.entries(catalogue('de'))) {
    assert.ok(!cell.includes('ß'), `${key} -> ${cell}`)
  }
})

test('a column reads back as the language it names', () => {
  // `catalogue()` is the only place that turns a column back into a map (a
  // test and the release factory's page generator want one), and getting its
  // index wrong would hand French to a German reader without failing
  // anything else.
  assert.equal(catalogue('fr')['Close'], 'Fermer')
  assert.equal(catalogue('de')['Close'], 'Schliessen')
  assert.equal(catalogue('it')['Close'], 'Chiudi')
  assert.equal(Object.keys(catalogue('fr')).length, Object.keys(TABLE).length)
})

test('every sentence the app asks for by name is in the table', () => {
  // The guard that makes adding a string to the app a job in every language:
  // a `t('…')` written with a literal is a sentence a reader will meet, so it
  // belongs in the table. A `t(SOME_CONST)` is not matched here — the
  // constant's own value is what the table is keyed by, and there are few
  // enough of those to be covered by their own tests (about.test.ts).
  for (const [key, where] of literalKeys()) {
    assert.ok(key in TABLE, `the table has no ${JSON.stringify(key)} (${where})`)
  }
})

/** Every `t('…')` in the app's sources, with the file it was found in. The
 *  table itself is skipped: its keys are the question, not the answer. */
function literalKeys(): Map<string, string> {
  const found = new Map<string, string>()
  const walk = (dir: string): void => {
    for (const entry of readdirSync(path.join(root, dir)).sort()) {
      const rel = `${dir}/${entry}`
      if (statSync(path.join(root, rel)).isDirectory()) { walk(rel); continue }
      if (!entry.endsWith('.ts') || entry === 'locale.ts') continue
      const source = readFileSync(path.join(root, rel), 'utf8')
      for (const match of source.matchAll(/\bt\(\s*'((?:[^'\\]|\\.)*)'/g)) {
        found.set(match[1]!.replace(/\\'/g, "'"), rel)
      }
    }
  }
  walk('src')
  return found
}
