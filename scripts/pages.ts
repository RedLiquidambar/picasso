// SPDX-License-Identifier: MIT
// The site's pages, as text — the part of `release.mjs` that can be wrong in
// a way reading the page cannot catch (ticket 09).
//
// Three jobs, all of them plain string arithmetic and none of them touching a
// file, so `picasso/tests/site.test.ts` judges them without publishing
// anything:
//
//   - `fill`    a template's placeholders, and the refusal when one is left;
//   - `changelogHtml`  `CHANGELOG.md` as the page a leader reads;
//   - `shortcutsHtml`  the shortcut table, from the app's OWN command table.
//
// The last one is the reason the help page cannot drift from the app: it is
// the same `shortcutSheet` the in-app sheet reads, worded through the same
// French catalogue, so a key that moves moves on both at once.

import { commandGroups, shortcutSheet } from '../picasso/src/commands.ts'
import { catalogue } from '../picasso/src/locale.ts'

/** The French column, as a plain map: this file only ever wanted the words
 *  a leader reads, not the table they are stored in. */
const FR = catalogue('fr')

/**
 * Markup can only come from THIS file: everything that arrives from a
 * document, a catalogue or the changelog goes through here first.
 *
 * The quote is in the list and not only the three obvious characters,
 * because this escapes text that lands INSIDE an attribute as well as text
 * that lands between tags: a changelog link written
 * `[x](a.html"onmouseover="…)` otherwise closed `href="` and added an
 * attribute of its own. Low stakes — the source is this repository's own
 * `CHANGELOG.md` — but an escape with a hole in it is not an escape, and the
 * sentence above would have been false.
 */
export const escape = (text: string): string => text
  .split('&').join('&amp;')
  .split('<').join('&lt;')
  .split('>').join('&gt;')
  .split('"').join('&quot;')

/**
 * The inline marks the changelog uses, and no others: code, a link, bold,
 * italic.
 *
 * Escaped first, so nothing in the prose can become markup. Then the
 * backquoted runs are held ASIDE rather than merely replaced first — written
 * the obvious way, `**` inside a `<code>` run was still turned into
 * `<strong>`, because a replacement does not protect what it has just
 * emitted. A run of NULs cannot arrive in text that has to come back out of
 * the placeholders, so they are dropped before any is made.
 */
export function inline(text: string): string {
  const codes: string[] = []
  const held = (body: string): string => `\u0000${codes.push(body) - 1}\u0000`
  let out = escape(text).split('\u0000').join('').replace(/`([^`]+)`/g, (_whole, body: string) => held(body))
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  out = out.replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')
  return out.replace(/\u0000(\d+)\u0000/g, (_whole, at: string) => `<code>${codes[Number(at)]}</code>`)
}

/**
 * `CHANGELOG.md` as the page a leader reads.
 *
 * From the first `## ` heading only: everything above it is the file's own
 * note about Keep a Changelog conventions, addressed to whoever WRITES the
 * changelog and not to whoever reads it.
 *
 * The subset is exactly what the file uses — `##` and `###` headings, one
 * level of `-` bullets whose continuation lines are indented, and the four
 * inline marks above. Anything else arrives as an escaped paragraph. There is
 * no markdown library here and there will not be one: a project whose whole
 * promise is a file that depends on nothing does not grow a dependency to
 * publish its own notes.
 */
export function changelogHtml(markdown: string): string {
  const lines = markdown.split('\n')
  const start = lines.findIndex((line) => line.startsWith('## '))
  const out: string[] = []
  let item: string | null = null
  let open = false
  const closeItem = (): void => { if (item !== null) { out.push(`<li>${inline(item)}</li>`); item = null } }
  const closeList = (): void => { closeItem(); if (open) { out.push('</ul>'); open = false } }
  for (const line of lines.slice(start === -1 ? lines.length : start)) {
    if (line.startsWith('## ')) { closeList(); out.push(`<h2>${inline(line.slice(3).trim())}</h2>`); continue }
    if (line.startsWith('### ')) { closeList(); out.push(`<h3>${inline(line.slice(4).trim())}</h3>`); continue }
    if (line.startsWith('- ')) {
      closeItem()
      if (!open) { out.push('<ul>'); open = true }
      item = line.slice(2).trim()
      continue
    }
    if (line.trim() === '') { closeItem(); continue }
    // an indented line under a bullet is that bullet's own sentence, wrapped
    if (item !== null && /^\s/.test(line)) { item += ` ${line.trim()}`; continue }
    closeList()
    out.push(`<p>${inline(line.trim())}</p>`)
  }
  closeList()
  return out.join('\n')
}

/**
 * The shortcut table, from the app's own command table and keymap: the same
 * `shortcutSheet` the in-app sheet reads, in Édition and with something
 * selected, so the table describes the app and not a mode. Two spellings of
 * one action share a line, as they do in the sheet.
 */
export function shortcutsHtml(): string {
  const fr = (key: string): string => FR[key] ?? key
  const out: string[] = []
  for (const section of shortcutSheet(commandGroups({ mode: 'edit', selected: 1 }))) {
    out.push(`<h3>${escape(fr(section.title))}</h3>`, '<dl class="keys">')
    const merged = new Map<string, string[]>()
    for (const row of section.rows) merged.set(row.label, [...(merged.get(row.label) ?? []), row.binding])
    for (const [label, bindings] of merged)
      out.push(`<dt>${escape(fr(label))}</dt><dd>${escape(bindings.join('  /  '))}</dd>`)
    out.push('</dl>')
  }
  return out.join('\n')
}

/**
 * A template with its placeholders filled in — and a refusal when one is
 * left, because a page published with `__VERSION__` in it is a page nobody
 * notices until a leader reads it.
 *
 * The refusal reads the TEMPLATE and not the finished page: the changelog
 * goes into one of these pages, and `__APP_VERSION__` and
 * `__PICASSO_VERSION__` are real identifiers this project writes about
 * (notes 392). A guard that scanned the result would refuse a release
 * because a release note mentioned a build-time define.
 */
export function fill(name: string, template: string, values: Readonly<Record<string, string>>): string {
  let left = template
  for (const token of Object.keys(values)) left = left.split(token).join('')
  const stray = /__[A-Z_]+__/.exec(left)
  if (stray !== null) throw new Error(`${name} still carries ${stray[0]} — a page published with a placeholder in it`)
  let text = template
  for (const [token, value] of Object.entries(values)) text = text.split(token).join(value)
  return text
}
