// What the app says about itself: its version, its release channel, and the
// rows of the language picker. All three are pure — the dialog that shows
// them is DOM and has no test seam (there is no jsdom here, deliberately),
// so everything that can be decided outside it is decided here.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { LINKS, MANIFEST_URL, NETWORK_NOTICE, SITE_URL, languageRows } from '../src/about.ts'
import { LOCALES, LOCALE_CHOICES, TABLE, catalogue } from '../src/locale.ts'
import { syncMark } from '../src/sync/status.ts'
import { createPlanning } from '../src/model.ts'

/** The French column, as a plain map: this file only ever wanted the words
 *  a leader reads, not the table they are stored in. */
const FR = catalogue('fr')

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as { version: string }

test('package.json declares a version a release can be compared against', () => {
  // The bug this pins: the package said `0.0.0`, and every version is newer
  // than that — a shipped file would have accepted whatever manifest it was
  // handed as an upgrade. The dotted shape matters too: `compareVersions`
  // reads the parts as numbers, so anything else compares as zeroes.
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/)
  assert.notEqual(pkg.version, '0.0.0')
  assert.ok(pkg.version.split('.').some((part) => Number(part) > 0))
})

test('the build injects that version under the one name the app reads', () => {
  // Read as text on purpose: build.mjs is a script that writes a file, so it
  // cannot be imported, and the thing worth asserting is the wiring — the
  // define the build makes and the define `about.ts` declares are the same
  // name, and its value comes from package.json rather than from a literal
  // somebody will forget to bump.
  const build = readFileSync(path.join(root, 'build.mjs'), 'utf8')
  const about = readFileSync(path.join(root, 'src', 'about.ts'), 'utf8')
  const declared = [...about.matchAll(/declare const (__[A-Z_]+__)/g)].map((m) => m[1])
  assert.deepEqual(declared, ['__PICASSO_VERSION__'])
  assert.match(build, /define: \{ __PICASSO_VERSION__: JSON\.stringify\(version\) \}/)
  assert.match(build, /const version = JSON\.parse\(manifest\)\.version/)
  // and nothing else in the app invents a version of its own
  assert.deepEqual(sourcesMentioning(/__[A-Z_]+VERSION__/), ['src/about.ts'])
})

test('the shell takes its version and its channel from that one place, and guards the network', () => {
  // `main.ts` is the boot path and has no test seam (no jsdom, deliberately),
  // so this reads it. Weak as a test, but each of the three lines is a
  // contract a refactor could drop in silence: a hard-coded URL or version
  // beside the one in about.ts would be the two-constants bug returning, and
  // an unguarded boot lets a stray fetch out of a file that promises not to
  // reach the network (notes 390, 392, 394).
  const main = readFileSync(path.join(root, 'src', 'main.ts'), 'utf8')
  assert.match(main, /^startNetGuard\(\)$/m)
  assert.match(main, /^\s+manifestUrl: MANIFEST_URL,$/m)
  assert.match(main, /^\s+version: VERSION,$/m)
})

test('the channel is the Pages address, and the dead one is gone', () => {
  // Pages because a GitHub Release asset redirects to a host that sends no
  // `Access-Control-Allow-Origin`, and a picasso opened from file:// has an
  // opaque origin (notes 387).
  assert.equal(SITE_URL, 'https://redliquidambar.github.io/picasso/')
  assert.equal(MANIFEST_URL, `${SITE_URL}manifest.json`)
  assert.ok(MANIFEST_URL.startsWith('https://'))
  // spelled out in full, so the address can be read out of a built file: a
  // minifier keeps a template literal as a concatenation
  const about = readFileSync(path.join(root, 'src', 'about.ts'), 'utf8')
  assert.ok(about.includes(`'${MANIFEST_URL}'`))
  assert.deepEqual(sourcesMentioning(/picasso\.invalid/), [])
})

test('À propos offers the site, and every link leaves by https', () => {
  assert.ok(LINKS.some((link) => link.href === SITE_URL))
  for (const link of LINKS) {
    assert.match(link.href, /^https:\/\//)
    // the label is an English key, as every string the interface shows is
    assert.match(link.label, /^[A-Z]/)
  }
})

// The engine's own list, imported rather than copied: `LOCALE_CHOICES` is
// plain data in `src/locale.ts`, which touches no DOM. `src/i18n.ts` is the
// one thing that cannot be imported here — it reaches the kernel, which reads
// `navigator.language`, and this project is compiled without the DOM on
// purpose — so what IT does with the list is read as text below.
const choices = LOCALE_CHOICES

test('the registry is handed the whole table, and every column is a choice', () => {
  const i18n = readFileSync(path.join(root, 'src', 'i18n.ts'), 'utf8')
  // one registration, of the packed table, and no per-language map beside it
  assert.match(i18n, /registerI18n\(\{ packed: PACKED, choices: LOCALE_CHOICES \}\)/)
  assert.doesNotMatch(i18n, /catalogs:/)
  // every column of the table is offered in the picker, and English is
  // offered although it has no column — it is the key
  for (const code of LOCALES) assert.ok(choices.some((c) => c.code === code), code)
  assert.ok(choices.some((c) => c.code === 'en'))
  assert.equal(choices.length, LOCALES.length + 1)
})

test('the picker marks the language being read, in the engine’s own order', () => {
  assert.deepEqual(languageRows(choices, 'fr'), [
    { code: 'en', label: 'English', active: false },
    { code: 'fr', label: 'Français', active: true },
    { code: 'de', label: 'Deutsch', active: false },
    { code: 'it', label: 'Italiano', active: false },
  ])
  assert.deepEqual(languageRows(choices, 'en').map((row) => row.active), [true, false, false, false])
  assert.deepEqual(languageRows(choices, 'de').map((row) => row.active), [false, false, true, false])
  assert.deepEqual(languageRows(choices, 'it').map((row) => row.active), [false, false, false, true])
})

test('a language this file carries no catalogue for IS English', () => {
  // A browser set to Spanish resolves to English today, and a hand-set
  // `picasso-lang` can name anything at all — including a language a later
  // version carried and this one does not. Either way the row the reader sees
  // lit must be the language they are actually reading. `de-CH` and `it-CH`
  // are in the list because a REGION of a language we carry is not that
  // language: the engine widens a browser's `de-CH` to `de`, but nothing
  // widens a stored override, so the row that lights is English.
  for (const unknown of ['es', 'es-ES', 'de-CH', 'it-CH', 'zh-Hans', '']) {
    assert.deepEqual(languageRows(choices, unknown).map((row) => row.active), [true, false, false, false], unknown)
  }
})

test('the picker shows the language’s own name, never a translated one', () => {
  // « Français » is what someone looking for French looks for, whatever the
  // interface currently speaks — so no label is a row of the table, which is
  // the only way a label could reach t().
  for (const row of choices) assert.ok(!(row.label in TABLE), row.label)
})

test('nothing about a language enters the document', () => {
  // docs/PLATFORM.md §3: the interface's language never enters the format.
  // The choice lives in this browser's storage (`picasso-lang`) and a planning
  // sent to a co-leader carries nobody's preferences.
  const doc = createPlanning('Camp des Trois Fontaines', { dayCount: 3 })
  const keys = new Set<string>()
  JSON.parse(JSON.stringify(doc), (key) => { keys.add(key); return null })
  for (const key of keys) assert.doesNotMatch(key, /lang|locale/i)
})

test('À propos tells that opening a picasso contacts an encrypted relay, in both languages', () => {
  // The project no longer promises « nothing over the network without an
  // action » (docs/DECISIONS.md, 2026-12-15); what it promises instead is that
  // this is SAID, here, in words a leader reads.
  assert.match(NETWORK_NOTICE, /relay/)
  assert.match(NETWORK_NOTICE, /encrypted/)
  assert.match(NETWORK_NOTICE, /never the planning/)
  assert.match(NETWORK_NOTICE, /until you agree/)
  assert.match(FR[NETWORK_NOTICE] ?? '', /relais chiffré/)
  // the box shows it
  assert.match(readFileSync(path.join(root, 'src', 'chrome', 'help.ts'), 'utf8'), /t\(NETWORK_NOTICE\)/)
  // and the marks the first row can show are translated too
  const marks = [syncMark('closed', 'none'), syncMark('open', 'update-me'), syncMark('open', 'update-them')]
  for (const mark of marks) assert.ok(mark !== null && FR[mark.text] !== undefined, mark?.kind)
})

/** The app's own sources that mention `pattern`, as repo-relative paths. The
 *  kernel is a shared zone and is not scanned: what it reads is its own. */
function sourcesMentioning(pattern: RegExp): string[] {
  const hits: string[] = []
  const walk = (dir: string): void => {
    for (const entry of readdirSync(path.join(root, dir)).sort()) {
      const rel = `${dir}/${entry}`
      if (statSync(path.join(root, rel)).isDirectory()) walk(rel)
      else if (entry.endsWith('.ts') && pattern.test(readFileSync(path.join(root, rel), 'utf8'))) hits.push(rel)
    }
  }
  walk('src')
  return hits
}
