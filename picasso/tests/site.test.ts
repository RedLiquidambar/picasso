// What the published site is made of (slice 11, ticket 09). The script that
// writes it — `scripts/release.mjs` — builds, hashes, signs and writes files,
// and is tried by running it; what is here is the string arithmetic it leans
// on, where a mistake is invisible until a leader reads the page.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { changelogHtml, escape, fill, inline, shortcutsHtml } from '../../scripts/pages.ts'
import { commandGroups, shortcutSheet } from '../src/commands.ts'
import { catalogue } from '../src/locale.ts'

/** The French column, as a plain map: this file only ever wanted the words
 *  a leader reads, not the table they are stored in. */
const FR = catalogue('fr')

test('nothing that arrives as text can become markup', () => {
  assert.equal(escape('<script>alert("x")</script>'), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;')
  // & first, so an escape is never escaped twice
  assert.equal(escape('A & B'), 'A &amp; B')
  assert.equal(escape('&lt;'), '&amp;lt;')
  assert.equal(inline('un <b>gras</b> écrit à la main'), 'un &lt;b&gt;gras&lt;/b&gt; écrit à la main')
})

test('a link target cannot close its own attribute', () => {
  // written the obvious way, this closed href=" and added an attribute
  assert.equal(inline('voir [la page](a.html"onmouseover="x)'),
    'voir <a href="a.html&quot;onmouseover=&quot;x">la page</a>')
})

test('the four inline marks, and no others', () => {
  assert.equal(inline('un `code` bref'), 'un <code>code</code> bref')
  assert.equal(inline('voir [le site](https://example.invalid/a)'),
    'voir <a href="https://example.invalid/a">le site</a>')
  assert.equal(inline('**gras** et *italique*'), '<strong>gras</strong> et <em>italique</em>')
  // a mark inside a backquoted run stays literal: code is read first
  assert.equal(inline('`**pas gras**`'), '<code>**pas gras**</code>')
  // an underscore, a dash, a quote: prose, not markup
  assert.equal(inline("l'« aperçu » — rien n'y touche"), "l'« aperçu » — rien n'y touche")
})

test('the changelog starts at the first release heading: the file’s own note to writers is left out', () => {
  const html = changelogHtml([
    '# Changelog',
    '',
    'Follows Keep a Changelog loosely: group entries under `Added` / `Fixed`.',
    '',
    '## [0.10.0] — 2026-12-06',
    '',
    '- Something a leader can see.',
    '',
  ].join('\n'))
  assert.equal(html.includes('Keep a Changelog'), false)
  assert.equal(html.includes('<h1>'), false)
  assert.match(html, /<h2>\[0\.10\.0\] — 2026-12-06<\/h2>/)
  assert.match(html, /<ul>\n<li>Something a leader can see\.<\/li>\n<\/ul>/)
})

test('a bullet’s wrapped lines are that bullet’s own sentence', () => {
  const html = changelogHtml([
    '## [Unreleased]',
    '',
    '- A first entry that runs',
    '  over three lines',
    '  in the file.',
    '- A second one.',
    '',
  ].join('\n'))
  assert.match(html, /<li>A first entry that runs over three lines in the file\.<\/li>/)
  assert.match(html, /<li>A second one\.<\/li>/)
  // one list, not two: a blank line between entries does not end it
  assert.equal(html.split('<ul>').length - 1, 1)
})

test('a section heading closes the list before it, and a paragraph is a paragraph', () => {
  const html = changelogHtml([
    '## [0.9.0]',
    '### Added',
    '- One.',
    '### Fixed',
    '- Two.',
    '',
    'Une phrase seule.',
    '',
  ].join('\n'))
  assert.equal(html.split('<ul>').length - 1, 2)
  assert.equal(html.split('</ul>').length - 1, 2)
  assert.match(html, /<h3>Added<\/h3>/)
  assert.match(html, /<p>Une phrase seule\.<\/p>/)
  // every list that opens is closed, whatever follows it
  assert.equal(html.lastIndexOf('</ul>') > html.lastIndexOf('<ul>'), true)
})

test('a changelog with no release heading at all produces nothing rather than everything', () => {
  assert.equal(changelogHtml('# Changelog\n\nRien encore.\n'), '')
})

test('the real CHANGELOG.md goes through it, and carries no markup of its own', () => {
  const html = changelogHtml(readFileSync(path.join(import.meta.dirname, '..', '..', 'CHANGELOG.md'), 'utf8'))
  // the first thing on the page is a release heading — `[Unreleased]` while a
  // slice is open, `[0.10.0] - 2026-12-06` once it is published. The heading's
  // TEXT is the changelog's business; what this pins is that the page starts
  // there and not in the file's note to whoever writes it
  assert.match(html, /^<h2>\[[^\]]+\][^<]*<\/h2>\n/)
  // the only tags are the ones this module writes
  const tags = new Set([...html.matchAll(/<\/?([a-z0-9]+)/g)].map((m) => m[1]))
  assert.deepEqual([...tags].sort(), ['a', 'code', 'em', 'h2', 'h3', 'li', 'p', 'strong', 'ul'].filter((t) => tags.has(t)).sort())
})

test('the shortcut table is the app’s own, worded in French', () => {
  const html = shortcutsHtml()
  // every binding of the table, under its group's own French title
  for (const section of shortcutSheet(commandGroups({ mode: 'edit', selected: 1 }))) {
    assert.ok(html.includes(`<h3>${FR[section.title] ?? section.title}</h3>`), section.title)
    for (const row of section.rows) {
      assert.ok(html.includes(`<dd>`), 'a row is a definition')
      assert.ok(html.includes(FR[row.label] ?? row.label), row.label)
    }
  }
  assert.match(html, /<dt>Enregistrer<\/dt><dd>Ctrl\+S<\/dd>/)
  // two spellings of one action share a line, as in the in-app sheet
  assert.match(html, /<dd>Ctrl\+Y {2}\/ {2}Ctrl\+Shift\+Z<\/dd>/)
})

test('a placeholder left in the template is refused; one that arrives in a value is not', () => {
  assert.equal(fill('p.html', '<p>__A__ et __B__</p>', { __A__: 'un', __B__: 'deux' }), '<p>un et deux</p>')
  assert.throws(() => fill('p.html', '<p>__A__ et __B__</p>', { __A__: 'un' }), /__B__/)
  // the changelog goes into one of these pages and writes about the build's
  // own defines (notes 392): a release note naming one is not a placeholder
  assert.equal(fill('p.html', '<p>__A__</p>', { __A__: 'le define __APP_VERSION__' }),
    '<p>le define __APP_VERSION__</p>')
})
