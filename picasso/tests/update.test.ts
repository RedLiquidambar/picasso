// What « Mettre à jour » decides (ticket 07 of the slice « nouveau picasso,
// identité, mettre à jour »). The kernel's own half — the signature, the
// no-downgrade rule, the app check, the hash pin — is pinned by
// `kernel/src/manifest.test.ts` and is not re-tested here. What is here is
// everything the app decides on top of it, and every one of these is a
// decision a browser pass cannot catch being wrong: a « Plus tard » that
// silences the wrong version looks exactly like one that works, and a button
// promising the wrong write looks right until the file is gone.
//
// The flow itself (`src/chrome/update.ts`) is DOM and has no test seam —
// there is no jsdom here, deliberately — so it is judged in a browser.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { SITE_URL, MANIFEST_URL } from '../src/about.ts'
import { FORMAT_VERSION, createPlanning } from '../src/model.ts'
import {
  LATER_KEY,
  unsavedWarning, backupFileName, changelogUrl, remindLater, silenced, updateButtonLabel, updateWrite,
  writtenByNewer,
} from '../src/update.ts'
import {
  updateAvailable, updateCheckFailed, updateDiskChanged, updateFailure, updatePicked, upToDate,
  writtenByNewerPicasso,
} from '../src/messages.ts'
import { catalogue } from '../src/locale.ts'

/** The French column, as a plain map: this file only ever wanted the words
 *  a leader reads, not the table they are stored in. */
const FR = catalogue('fr')

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/** This machine's memory, as the kernel's storage presents it. */
const memory = () => {
  const store = new Map<string, string>()
  return {
    get: (key: string) => store.get(key) ?? null,
    set: (key: string, value: string) => { store.set(key, value) },
    keys: () => [...store.keys()],
  }
}

// ── « Plus tard » ────────────────────────────────────────────────────────

test('« Plus tard » silences that version and no other', () => {
  const m = memory()
  assert.equal(silenced(m, '1.1.0'), false)
  remindLater(m, '1.1.0')
  assert.equal(silenced(m, '1.1.0'), true)
  // the next release greets them: that is the whole difference between
  // putting a version off and turning the check off in À propos
  assert.equal(silenced(m, '1.2.0'), false)
  assert.equal(silenced(m, '1.1.1'), false)
  assert.equal(silenced(m, '1.1'), false)
  remindLater(m, '1.2.0')
  assert.equal(silenced(m, '1.2.0'), true)
  assert.equal(silenced(m, '1.1.0'), false, 'a version put off long ago is not remembered forever')
})

test('a postponement is written on this machine, under the picasso- convention, and nowhere else', () => {
  const m = memory()
  remindLater(m, '1.1.0')
  assert.deepEqual(m.keys(), [LATER_KEY])
  assert.equal(LATER_KEY, 'picasso-update-later')
  assert.match(LATER_KEY, /^picasso-/)
  // docs/PLATFORM.md §3: a preference of this computer never enters a planning
  const doc = createPlanning('Camp des Trois Fontaines', { dayCount: 2 })
  assert.ok(!JSON.stringify(doc).includes('update-later'))
})

// ── which of the two writes ──────────────────────────────────────────────

test('the button says which of the two it will do', () => {
  assert.equal(updateWrite(true), 'in-place')
  assert.equal(updateWrite(false), 'picked')
  assert.equal(updateButtonLabel(updateWrite(true)), 'Update this file')
  assert.equal(updateButtonLabel(updateWrite(false)), 'Download the new version')
  // both are keys of the catalog, in the leader's language
  assert.equal(FR['Update this file'], 'Mettre à jour ce fichier')
  assert.equal(FR['Download the new version'], 'Télécharger la nouvelle version')
})

// ── the rollback copy's name ─────────────────────────────────────────────

test('the rollback copy carries the version it came from, beside the file', () => {
  assert.equal(backupFileName('WE-juin.picasso.html', '0.10.0', 'anything'),
    'WE-juin.v0.10.0-backup.picasso.html')
  // the browser may not say what the open file is called: then the name a
  // save would have suggested
  assert.equal(backupFileName(null, '0.10.0', 'Camp-des-Trois-Fontaines.picasso.html'),
    'Camp-des-Trois-Fontaines.v0.10.0-backup.picasso.html')
  // a plain .html, and a name carrying dots of its own
  assert.equal(backupFileName('camp.html', '1.0.0', 'x'), 'camp.v1.0.0-backup.picasso.html')
  assert.equal(backupFileName('WE.2026.PICASSO.HTML', '1.0.0', 'x'), 'WE.2026.v1.0.0-backup.picasso.html')
  // never a double extension: the name the dialog shows is the name on disk
  assert.equal(backupFileName('WE-juin.picasso.html', '2.0.0', 'x').match(/picasso\.html/g)?.length, 1)
})

test('the name the dialog shows is the name the kernel writes', () => {
  // Two spellings of one name is a drift waiting to happen, and the one that
  // would be wrong is the one a leader READS before agreeing to a write. So
  // this reads the kernel's own line: move that template and this fails.
  const kernel = readFileSync(path.resolve(root, '..', 'kernel', 'src', 'update.ts'), 'utf8')
  assert.match(kernel, /\$\{base\}\.v\$\{appVersion\(\)\}-backup\.picasso\.html/)
  assert.match(kernel, /fileBase\(current \?\? suggestedFileName\(doc\)\)/)
  // and the stripping rule is the kernel's `fileBase`, character for character
  const save = readFileSync(path.resolve(root, '..', 'kernel', 'src', 'save.ts'), 'utf8')
  assert.ok(save.includes(`replace(/\\.picasso\\.html$/i, '').replace(/\\.html$/i, '')`))
})

// ── « Nouveautés » ───────────────────────────────────────────────────────

test('with no notesUrl the changelog sits beside the manifest', () => {
  // No release prose travels in the manifest (notes 396): the page carries
  // it, and the client derives the page from where it asked.
  assert.equal(changelogUrl(MANIFEST_URL), `${SITE_URL}changelog.html`)
  assert.equal(changelogUrl('https://example.test/picasso/manifest.json'),
    'https://example.test/picasso/changelog.html')
  // a manifest served from a root, and one behind a query
  assert.equal(changelogUrl('https://example.test/manifest.json'), 'https://example.test/changelog.html')
  assert.equal(changelogUrl('https://example.test/p/manifest.json?v=2'), 'https://example.test/p/changelog.html')
})

test('a notesUrl in the manifest wins, relative or absolute', () => {
  assert.equal(changelogUrl(MANIFEST_URL, 'https://example.test/notes/1.1.0.html'),
    'https://example.test/notes/1.1.0.html')
  assert.equal(changelogUrl('https://example.test/picasso/manifest.json', 'notes/1.1.0.html'),
    'https://example.test/picasso/notes/1.1.0.html')
  assert.equal(changelogUrl('https://example.test/picasso/manifest.json', '/notes.html'),
    'https://example.test/notes.html')
})

test('nothing but http and https ever comes back, and an unusable manifest URL still answers', () => {
  // The manifest is signed, so a hostile notesUrl means the signing key is
  // gone — but a URL handed to a new tab is worth one line of scepticism
  // (docs/security.md), and the derived page is the answer when it fails it.
  for (const hostile of ['javascript:alert(1)', 'data:text/html,<script>1</script>', 'file:///etc/passwd']) {
    assert.equal(changelogUrl('https://example.test/picasso/manifest.json', hostile),
      'https://example.test/picasso/changelog.html', hostile)
  }
  // an empty notesUrl is no notesUrl
  assert.equal(changelogUrl('https://example.test/p/manifest.json', ''), 'https://example.test/p/changelog.html')
  // and a manifest URL that is not a URL at all falls back to the site, never
  // to an empty href
  for (const broken of ['', 'not a url', 'picasso.invalid']) {
    assert.equal(changelogUrl(broken), `${SITE_URL}changelog.html`, broken)
    assert.match(changelogUrl(broken), /^https:\/\//)
  }
})

// ── a picasso from a newer Picasso ───────────────────────────────────────

test('only a whole format version ABOVE this build raises the second notice', () => {
  assert.equal(writtenByNewer({ version: FORMAT_VERSION }), false)
  assert.equal(writtenByNewer({ version: FORMAT_VERSION - 1 }), false)
  assert.equal(writtenByNewer({ version: FORMAT_VERSION + 1 }), true)
  assert.equal(writtenByNewer({ version: FORMAT_VERSION + 9 }), true)
  // today's own planning never raises it
  assert.equal(writtenByNewer(createPlanning('Camp des Trois Fontaines', { dayCount: 1 })), false)
  // and a build of its own, told what it is
  assert.equal(writtenByNewer({ version: 3 }, 2), true)
  assert.equal(writtenByNewer({ version: 2 }, 2), false)
})

test('a version that is no claim at all says nothing — that is validation’s business', () => {
  for (const version of [undefined, null, '4', 3.5, NaN, Infinity, {}, []]) {
    assert.equal(writtenByNewer({ version } as { version?: unknown }), false, String(version))
  }
  assert.equal(writtenByNewer({}), false)
})

// ── what it says ─────────────────────────────────────────────────────────

test('the notice names the version and carries the changelog as a link', () => {
  const notice = updateAvailable('1.1.0', 'https://example.test/p/changelog.html')
  assert.equal(notice.key, 'Picasso {version} is available')
  assert.deepEqual(notice.params, { version: '1.1.0' })
  // persistent: a leader about to print from a build that is months old must
  // not have it fade away
  assert.equal(notice.persistent, true)
  assert.deepEqual([...notice.links!], [{ label: 'What’s new', href: 'https://example.test/p/changelog.html' }])
  // « Mettre à jour » and « Plus tard » are NOT links: one writes a file and
  // the other writes a preference, and neither is a page
  assert.equal(notice.links!.length, 1)
})

test('the second notice does not fade, and says nothing is lost', () => {
  const notice = writtenByNewerPicasso()
  assert.equal(notice.persistent, true)
  assert.match(notice.key, /newer version of Picasso/)
  assert.match(notice.key, /nothing is lost/)
  assert.equal(notice.links, undefined)
  assert.match(FR[notice.key], /rien n’est perdu/)
  assert.match(FR[notice.key], /n’affiche peut-être pas tout/)
})

test('what fades and what waits to be read', () => {
  // only ever said when a leader asked, so it may fade
  assert.equal(upToDate('0.10.0').persistent, false)
  assert.deepEqual(upToDate('0.10.0').params, { version: '0.10.0' })
  // every way it can go wrong waits to be read
  assert.equal(updateCheckFailed('offline').persistent, true)
  assert.deepEqual(updateCheckFailed('offline').params, { error: 'offline' })
  assert.equal(updateFailure(new Error('integrity check')).persistent, true)
  assert.match(updateFailure(new Error('integrity check')).params!.error, /integrity check/)
  assert.equal(updateDiskChanged().persistent, true)
  assert.equal(updatePicked().persistent, true)
  // and the picker path says this window is still the old one, because this
  // page cannot know the leader pointed it at the file on screen
  assert.match(updatePicked().key, /still the old one/)
})

test('every word the update says has a French translation', () => {
  const messages = [
    updateAvailable('1.1.0', 'https://example.test/c.html'), upToDate('1.1.0'),
    updateCheckFailed('x'), updateFailure('x'), updateDiskChanged(), updatePicked(),
    writtenByNewerPicasso(),
  ]
  for (const message of messages) {
    assert.ok(FR[message.key], message.key)
    for (const link of message.links ?? []) assert.ok(FR[link.label], link.label)
  }
  // the two actions the shell offers beside them, and the dialog's own words
  for (const key of [
    'Update', 'Later', 'Update…', 'Update Picasso', 'Update this file', 'Download the new version',
    'Updating will also write your unsaved changes to the file.',
    'Update cancelled — nothing was written',
    'Picasso {version} is available. This file is running Picasso {running}.',
  ]) assert.ok(FR[key], key)
  // and the catalog's keys are the English sentences themselves, so a
  // placeholder must survive the translation
  for (const [key, value] of Object.entries(FR)) {
    for (const name of key.match(/\{\w+\}/g) ?? []) assert.ok(value.includes(name), `${key} loses ${name}`)
  }
})

test('the shell wires the command, the launch check and both notices', () => {
  // `main.ts` is the boot path and has no test seam (no jsdom, deliberately),
  // so this reads it — weak as a test, but each line is a contract a refactor
  // could drop in silence.
  const main = readFileSync(path.join(root, 'src', 'main.ts'), 'utf8')
  assert.match(main, /case 'update': updater\.check\(true\); break/)
  assert.match(main, /updater\.check\(false\)/)
  assert.match(main, /if \(writtenByNewer\(doc\)\) updater\.warnWrittenByNewer\(\)/)
  // the update writes the planning, so the session is clean and the reload
  // that follows is not fought over by the beforeunload guard
  assert.match(main, /written: \(sent\) => \{ store\.markSaved\(sent, sent\) \}/)
})

// ── what the dialog owes a leader about unsaved work ─────────────────────

test('a clean session is warned about nothing', () => {
  assert.equal(unsavedWarning(false, false), null)
  // and an armed copy with nothing unsaved has nothing to lose either
  assert.equal(unsavedWarning(false, true), null)
})

test('unsaved work is said to go into the file, and does not stop the update', () => {
  const warning = unsavedWarning(true, false)
  assert.equal(warning?.key, 'Updating will also write your unsaved changes to the file.')
  assert.equal(warning?.blocks, false)
  assert.equal(typeof FR[warning!.key], 'string', 'the warning has no French')
})

test('an armed copy REFUSES the update, and says which file would be written', () => {
  // The hazard the two tickets met over: « modifier une copie » leaves the
  // copy's edits on screen with no file of their own, and an update writes
  // the file that IS open — the original, under its identity — and would then
  // report the session saved. A sentence is not enough for that: the dialog
  // must not offer the update at all.
  const warning = unsavedWarning(true, true)
  assert.equal(warning?.blocks, true, 'the update would go ahead and write the wrong file')
  assert.notEqual(warning?.key, unsavedWarning(true, false)?.key)
  assert.match(warning!.key, /copy/)
  assert.match(warning!.key, /original/)
  assert.match(warning!.key, /Save the copy first/)
  assert.match(FR[warning!.key]!, /copie/)
  assert.match(FR[warning!.key]!, /original/)
})
