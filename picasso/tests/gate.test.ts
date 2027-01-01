// The gate in front of Édition: its trigger as a pure function of
// (timestamp, now, 21 days), driven by a plain Map and an injected clock
// (ruban slice, ticket 05), and the identity question it became (slice
// « nouveau picasso, identité, mettre à jour », ticket 05 — second half of
// this file).

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

import { GATE_DAYS, GATE_WEEKS, copyTitle, editedKey, gateOutcome, gateReason, lastEdited, needsGate, rememberEdit } from '../src/gate.ts'
import type { GateAnswer } from '../src/gate.ts'
import { createHistory } from '../src/history.ts'
import type { HistoryClock, HistoryEntry, HistoryStorage } from '../src/history.ts'
import { copyPlanningFrom, setNotes } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'
import { catalogue } from '../src/locale.ts'
import type { ModeMemory } from '../src/mode.ts'
import { camp } from './board-fixtures.ts'

/** The French column, as a plain map: this file only ever wanted the words
 *  a leader reads, not the table they are stored in. */
const FR = catalogue('fr')

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.UTC(2026, 10, 13, 12)

function memory(): ModeMemory & { seen: Map<string, string> } {
  const seen = new Map<string, string>()
  return { seen, get: (key) => seen.get(key) ?? null, set: (key, value) => { seen.set(key, value) } }
}

test('a document never edited here asks', () => {
  assert.equal(needsGate(memory(), 'camp-ete', NOW), true)
})

test('edited yesterday: no question; at 20 days: none; at 21: asks; at 22: asks', () => {
  const m = memory()
  for (const [ago, asks] of [[1, false], [20, false], [20.99, false], [21, true], [22, true]] as const) {
    rememberEdit(m, 'camp-ete', NOW - ago * DAY)
    assert.equal(needsGate(m, 'camp-ete', NOW), asks, `${ago} days`)
  }
  assert.equal(GATE_DAYS, 21)
})

test('what was remembered is the last edit of THAT document only', () => {
  const m = memory()
  rememberEdit(m, 'camp-ete', NOW)
  assert.equal(needsGate(m, 'camp-ete', NOW), false)
  assert.equal(needsGate(m, 'camp-paques', NOW), true)
  assert.deepEqual([...m.seen.keys()], [editedKey('camp-ete')])
  assert.ok(editedKey('camp-ete').includes('camp-ete'))
  assert.equal(lastEdited(m, 'camp-ete'), NOW)
})

test('no storage at all, or a value that is not a time, asks rather than guesses', () => {
  const none: ModeMemory = { get: () => null, set: () => {} }
  assert.equal(needsGate(none, 'camp-ete', NOW), true)
  const m = memory()
  for (const junk of ['', ' ', 'edit', 'NaN', 'yesterday']) {
    m.seen.set(editedKey('camp-ete'), junk)
    assert.equal(lastEdited(m, 'camp-ete'), null, JSON.stringify(junk))
    assert.equal(needsGate(m, 'camp-ete', NOW), true, JSON.stringify(junk))
  }
})

test('a clock set back does not ask', () => {
  const m = memory()
  rememberEdit(m, 'camp-ete', NOW + 5 * DAY)
  assert.equal(needsGate(m, 'camp-ete', NOW), false)
})

test('a copy is offered under the title with the suffix, once', () => {
  assert.equal(copyTitle('Camp d’été', '(copie)'), 'Camp d’été (copie)')
  assert.equal(copyTitle('Camp d’été (copie)', '(copie)'), 'Camp d’été (copie)')
})

// ---------------------------------------------------------------------------
// The question in front of Édition — « ce planning a-t-il déjà été modifié
// ici ? » — and what each of its three answers commits the session to
// (spec: .scratch/picasso-new-and-update/, ticket 05; notes 405–408).
//
// The dialog has no test seam (no jsdom, by the project's standing
// arrangement), so what is pinned here is everything the dialog only SHOWS:
// which branch arms the next save, which identity is remembered, what the
// subtitle says, and — black-box, through the model and the history driven the
// way the shell drives them — that re-identifying a file mints an identity,
// drops `collab`, takes the title from the field, leaves the old identity's
// entries alone and opens an empty timeline.

test('every answer says what it commits the session to', () => {
  // Édition begins on three of the four, and only Annuler changes nothing
  assert.deepEqual(gateOutcome('continue'), { edit: true, reidentify: false, arm: false, remember: true })
  assert.deepEqual(gateOutcome('new-planning'), { edit: true, reidentify: true, arm: false, remember: true })
  assert.deepEqual(gateOutcome('copy'), { edit: true, reidentify: false, arm: true, remember: false })
  assert.deepEqual(gateOutcome('cancel'), { edit: false, reidentify: false, arm: false, remember: false })
})

test('only the copy arms the next save, and only the copy remembers nothing', () => {
  const answers: GateAnswer[] = ['continue', 'new-planning', 'copy', 'cancel']
  assert.deepEqual(answers.filter((a) => gateOutcome(a).arm), ['copy'])
  assert.deepEqual(answers.filter((a) => gateOutcome(a).remember), ['continue', 'new-planning'])
  // the two safe branches write to no second file and mint nothing at save time
  assert.equal(gateOutcome('continue').reidentify, false)
  assert.equal(gateOutcome('copy').reidentify, false)
})

test('the first line says which of the two cases this is, and nothing else', () => {
  // The age it used to carry is gone on purpose (Julien, 2026-12-05): the
  // line says the THRESHOLD, which is the fact that explains the question.
  const m = memory()
  assert.deepEqual(gateReason(m, 'camp-ete'), { kind: 'never' })
  for (const ago of [21, 40, 243, 700]) {
    rememberEdit(m, 'camp-ete', NOW - ago * DAY)
    assert.deepEqual(gateReason(m, 'camp-ete'), { kind: 'stale' }, `${ago} days ago`)
  }
})

test('the threshold the sentence names is the threshold the rule applies', () => {
  // the words cannot drift from the rule: one is derived from the other
  assert.equal(GATE_WEEKS, GATE_DAYS / 7)
  assert.equal(GATE_WEEKS, 3)
})

test('a stored value that is not a time reads as never edited here, not as an age', () => {
  const m = memory()
  m.seen.set(editedKey('camp-ete'), 'edit')
  assert.deepEqual(gateReason(m, 'camp-ete'), { kind: 'never' })
})

/** Last year's camp as a shared file holds it: a planning, with a room and
 *  its keys under `collab` — which is an opaque `unknown` to the model. */
function sharedFile(): PlanningDoc {
  const doc = camp(3, ['Éclaireurs', 'Louveteaux'], '2026-07-20')
  return { ...doc, title: 'Camp des Hauts-Bois 2026', collab: { room: 'r-1', readKey: 'k-1' } }
}

test('« c’est un nouveau planning » mints an identity, drops the keys, and keeps the camp', () => {
  const file = sharedFile()
  // exactly what the branch calls: the title the dialog's field held, and the
  // start date the planning already had
  const minted = copyPlanningFrom(file, { title: 'Camp des Hauts-Bois 2027', startDate: file.startDate })
  assert.notEqual(minted.docId, file.docId)
  assert.match(minted.docId, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
  assert.equal(minted.collab, undefined)
  assert.equal(minted.title, 'Camp des Hauts-Bois 2027')
  assert.equal(minted.startDate, '2026-07-20')
  // it is this camp's planning still — only no longer the same document
  assert.deepEqual(minted.days.map((d) => d.id), file.days.map((d) => d.id))
  assert.deepEqual(minted.tracks.map((t) => t.label), ['Éclaireurs', 'Louveteaux'])
  // and the file it came from is untouched: nothing reaches the disk here
  assert.equal(file.title, 'Camp des Hauts-Bois 2026')
  assert.notEqual(file.collab, undefined)
})

test('the 21-day memory is written for the identity that ends up being edited', () => {
  const m = memory()
  const file = sharedFile()
  const minted = copyPlanningFrom(file, { title: 'Camp 2027', startDate: file.startDate })
  // what the shell does once the identity is minted: Édition begins under it
  rememberEdit(m, minted.docId, NOW)
  assert.equal(needsGate(m, minted.docId, NOW), false)
  // a week later the question does not come back
  assert.equal(needsGate(m, minted.docId, NOW + 7 * DAY), false)
  // and the file's own identity was never claimed as edited here: opening the
  // original — wherever it is — still asks
  assert.equal(needsGate(m, file.docId, NOW), true)
  assert.deepEqual([...m.seen.keys()], [editedKey(minted.docId)])
})

/** A history driven the way the shell drives it, against a storage in memory
 *  and a clock that never moves: writes are asked for with `flush`, so no
 *  pause has to be waited out. */
function timeline() {
  const rows = new Map<number, HistoryEntry>()
  let next = 1
  const storage: HistoryStorage = {
    async list(docId) {
      return [...rows.values()].filter((e) => e.docId === docId).sort((a, b) => b.at - a.at || b.id! - a.id!)
    },
    async put(entry) {
      const id = entry.id ?? next++
      rows.set(id, { ...entry, id })
      return id
    },
    async remove(ids) { for (const id of ids) rows.delete(id) },
    async clear(docId) { for (const [id, e] of rows) if (e.docId === docId) rows.delete(id) },
  }
  const clock: HistoryClock = { now: () => NOW, later: () => () => {} }
  const hash = async (text: string): Promise<string> => createHash('sha256').update(text).digest('hex')
  const under = (docId: string): HistoryEntry[] => [...rows.values()].filter((e) => e.docId === docId)
  return { history: createHistory({ storage, clock, hash }), under }
}

test('re-identifying a file leaves the old timeline alone and opens an empty one', async () => {
  const { history, under } = timeline()
  const file = sharedFile()
  // last month, on this computer: the file was opened and worked on
  assert.equal(await history.open(file), null)
  const worked = setNotes(file, 'Prévoir la veillée du jeudi')
  history.changed(worked, true)
  await history.flush()
  const before = under(file.docId)
  assert.equal(before.length, 1)

  // today the leader says « c'est un nouveau planning »
  const minted = copyPlanningFrom(worked, { title: 'Camp des Hauts-Bois 2027', startDate: worked.startDate })
  assert.equal(await history.open(minted), null)
  // the new identity starts with nothing: this is a planning nobody has
  // edited yet, whatever the file it came out of has behind it
  assert.deepEqual(await history.list(), [])

  // the work that follows is written under the new identity
  history.changed(setNotes(minted, 'Hauts-Bois, deuxième année'), true)
  await history.flush()
  const after = under(minted.docId)
  assert.equal(after.length, 1)
  assert.equal(after[0].title, 'Camp des Hauts-Bois 2027')
  // and the old identity's entries are exactly as they were — the original
  // file, wherever it is, keeps its own timeline (notes 407)
  assert.deepEqual(under(file.docId), before)
  // no entry of either timeline carries the room or its keys
  for (const entry of [...before, ...after]) assert.equal(JSON.parse(entry.json).collab, undefined)
})

test('the wording that is the mitigation says what it costs, in both languages', () => {
  // The destructive consequence followed its branch: it is now the warning of
  // the dialog that NAMES the new planning, which is where that decision is
  // confirmed (amended 2026-12-05). The emphasised word is what the dialog
  // shows in bold, and a translation that drops it drops the mitigation —
  // the one thing here worth a test (notes 406).
  const warning = 'This file becomes a planning of its own, from what it holds now. When you save, you will **replace** this file.'
  assert.equal(warning.split('**')[1], 'replace')
  assert.equal(FR[warning], 'Ce fichier devient un planning distinct, à partir du contenu actuel. En enregistrant, vous **remplacerez** ce fichier.')
  assert.equal(FR[warning].split('**')[1], 'remplacerez')
  // The note under the three answers says why the question exists at all, in
  // terms of the two things an identity carries.
  const note = FR['Picasso knows a planning by an invisible identity: its history is kept under it, and editing together will use it. Two files sharing one identity share one history — so if you duplicated this file to start a new camp, say so here.']
  assert.match(note, /historique/)
  assert.match(note, /plusieurs/)
  assert.match(note, /dupliqué/)
  // and every line of the question is in French, placeholder kept
  for (const key of [
    'This file has never been edited on this computer.',
    'This file has not been edited on this computer for more than {weeks} weeks.',
    'Do not modify this planning and edit a copy',
    'This planning is already a new copy of another planning',
    'This is not a new planning, I want to edit it',
    'This is a new planning. Would you like to change its name?',
    'Title of the new planning', 'Name the copy', 'Title of the copy',
  ]) {
    assert.ok(FR[key] !== undefined && FR[key] !== '', key)
    for (const placeholder of key.match(/\{\w+\}/g) ?? []) {
      assert.ok(FR[key]!.includes(placeholder), `${key} lost ${placeholder}`)
    }
  }
})
