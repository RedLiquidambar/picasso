// The shell gate: what the BUILT file must be, checked on the built file.
//
// This is Bento's shell-gate.mjs reborn as a test. It asserts the contract in
// docs/PLATFORM.md §2 — the document block's id, type and escaping — because
// that contract is what makes a saved planning openable, and breaking it
// would strand files that already exist on someone's disk.
//
// Everything here reads the artifact as text. Nothing asserts on how the
// build produced it: flags, template assembly and minifier choices are free
// to change, the shape of the file is not.
//
// Every assertion below has been checked to FAIL when the thing it guards is
// broken. An assertion that cannot fail is worse than none: it reports safety
// it never looked for.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { addActivity, addDay, addTrack, createEmptyPlanning, validatePlanning } from '../src/model.ts'
import type { PlanningDoc } from '../src/model.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/** The suite builds the shell itself: a gate that checked a stale artifact
 *  would pass while the build that matters was broken. On failure the build's
 *  own message is what matters, so it is re-thrown rather than swallowed. */
function build(): string {
  try {
    execFileSync('node', ['build.mjs'], { cwd: root, stdio: 'pipe' })
  } catch (err) {
    const e = err as { stderr?: Buffer; stdout?: Buffer }
    throw new Error(`the build refused to produce a shell:\n${e.stderr ?? ''}${e.stdout ?? ''}`)
  }
  return readFileSync(path.join(root, 'dist-single', 'picasso.html'), 'utf8')
}

const html = build()

// Frozen by docs/PLATFORM.md §2 and read back by kernel/src/save.ts. Changing
// either string orphans every planning already saved with the old one.
const BLOCK_OPEN = '<script type="application/picasso+json" id="picasso-doc">'
const MODULE_OPEN = '<script type="module">'
const STYLE_OPEN = '<style>'
// No ">": an HTML parser ends a raw-text element at `</script` followed by
// whitespace, `/` or `>` — the untidy form closes it just as surely.
const SCRIPT_CLOSE = '</scr' + 'ipt'
const STYLE_CLOSE = '</sty' + 'le'

/** Where a raw-text element's content starts and ends: from the end of its
 *  opening tag to the FIRST close token after it — the way a parser finds it,
 *  so that a payload which smuggles in a close token truncates what we read
 *  and the assertions below notice. */
function bounds(file: string, open: string, close: string): { from: number; to: number } {
  const at = file.indexOf(open)
  assert.notEqual(at, -1, `the built file has no ${open}`)
  const from = at + open.length
  const to = file.toLowerCase().indexOf(close, from)
  assert.notEqual(to, -1, `${open} is never closed`)
  return { from, to }
}

function contentOf(file: string, open: string, close: string): string {
  const { from, to } = bounds(file, open, close)
  return file.slice(from, to)
}

const readBlock = (file: string) => contentOf(file, BLOCK_OPEN, SCRIPT_CLOSE)

/**
 * Write a planning into the block, with the escaping docs/PLATFORM.md §2
 * mandates: every `<` becomes `<`, so the JSON can never contain a
 * script close and end its own block. The rule is restated here rather than
 * imported because the kernel's implementation of it (kernel/src/save.ts)
 * runs on a DOM — so what this proves is that the FILE tolerates any
 * planning, not that the kernel's writer is correct. That is exercised for
 * real in ticket 04, in a browser.
 */
function splice(file: string, doc: PlanningDoc): string {
  const { from, to } = bounds(file, BLOCK_OPEN, SCRIPT_CLOSE)
  return file.slice(0, from) + '\n' + JSON.stringify(doc).replace(/</g, '\\u003c') + '\n' + file.slice(to)
}

/** A planning carrying everything that could break a file if written raw:
 *  a script close, markup, quotes, backslashes, accents, an emoji. */
function hostilePlanning(): PlanningDoc {
  let doc = createEmptyPlanning('Camp </script><script>alert("xss")</script>')
  doc = addDay(doc, { date: '2026-07-01', label: 'Lundi <b>gras</b> & "cité"' })
  doc = addTrack(doc, doc.grid.days[0].id, { label: "1B \\ 2B </style>" })
  doc = addActivity(doc, {
    dayId: doc.grid.days[0].id,
    trackId: doc.grid.days[0].tracks[0].id,
    start: '09:00', end: '10:30',
    label: 'Veillée 🔥 <img src=x onerror=alert(1)>',
  })
  return doc
}

function count(haystack: string, needle: string): number {
  return haystack.toLowerCase().split(needle.toLowerCase()).length - 1
}

test('the built file carries exactly one document block, at the frozen id and type', () => {
  assert.equal(
    count(html, BLOCK_OPEN), 1,
    'expected exactly one #picasso-doc block: two would make "which one is the planning?" ambiguous')
  // the id and type are the frozen pair — kernel/src/save.ts looks them up
  assert.match(html, /<script[^>]*type="application\/picasso\+json"[^>]*id="picasso-doc"[^>]*>/)
})

test('a shipped shell carries no planning of its own', () => {
  // Whether an empty block then BOOTS as an empty planning is ticket 03's
  // job — the file can only show that it ships empty.
  assert.equal(readBlock(html).trim(), '')
})

test('a planning spliced into the block reads back unchanged', () => {
  const doc = hostilePlanning()
  const saved = splice(html, doc)
  assert.deepEqual(JSON.parse(readBlock(saved)), doc)
  // and what comes back is still a planning the model accepts
  assert.deepEqual(validatePlanning(JSON.parse(readBlock(saved))), { ok: true, problems: [] })
})

test('a hostile label cannot end the document block early', () => {
  const saved = splice(html, hostilePlanning())
  const body = readBlock(saved)

  // the label's own script close survived as an escape, not as markup
  assert.ok(body.includes('\\u003c'), 'the block JSON is not `<`-escaped')
  assert.ok(!body.toLowerCase().includes(SCRIPT_CLOSE), 'a script close reached the block body raw')
  assert.ok(!body.includes('<'), 'a raw `<` in the block can start markup a parser will act on')
  // the whole planning is inside the block: nothing spilled into the page
  assert.equal(JSON.parse(body).title, hostilePlanning().title)
})

test('splicing a planning in leaves the runtime around it byte-identical', () => {
  const saved = splice(html, hostilePlanning())
  const before = bounds(html, BLOCK_OPEN, SCRIPT_CLOSE)
  const after = bounds(saved, BLOCK_OPEN, SCRIPT_CLOSE)
  assert.equal(saved.slice(0, after.from), html.slice(0, before.from), 'saving changed the file BEFORE the planning')
  assert.equal(saved.slice(after.to), html.slice(before.to), 'saving changed the file AFTER the planning')
})

test('the file reaches for nothing outside itself', () => {
  // Deliberately a second, independent copy of build.mjs's check rather than
  // a shared helper: this one inspects the finished artifact, and if a build
  // guard is ever loosened or removed, a gate that shared its code would go
  // quiet at the same moment.
  const markup = html.replace(new RegExp(MODULE_OPEN + '[\\s\\S]*?' + SCRIPT_CLOSE + '>'), MODULE_OPEN)
  for (const [pattern, what] of [
    [/<link\b/i, '<link> element'],
    [/\bsrc\s*=/i, 'src attribute'],
    [/\bhref\s*=/i, 'href attribute'],
    [/@import\b/i, 'CSS @import'],
    [/url\(\s*["']?(?:https?:)?\/\//i, 'remote url() in CSS'],
  ] as const) {
    assert.ok(!pattern.test(markup), `the shell carries a ${what}: it must open with no network`)
  }
})

test('the runtime and the styles are really inlined, once each', () => {
  assert.equal(count(html, MODULE_OPEN), 1, 'expected exactly one inlined runtime')
  assert.equal(count(html, STYLE_OPEN), 1, 'expected exactly one inlined stylesheet')
  // measured INSIDE each element, not to the end of the file: an empty
  // <script type="module"></script> must not pass for a bundled runtime
  assert.ok(
    contentOf(html, MODULE_OPEN, SCRIPT_CLOSE).length > 100,
    'the runtime block is empty or near-empty — did inlining silently fail?')
  assert.ok(
    contentOf(html, STYLE_OPEN, STYLE_CLOSE).length > 100,
    'the style block is empty or near-empty — did inlining silently fail?')
  assert.ok(!html.includes('__PICASSO_'), 'a build placeholder was left unreplaced in the shipped file')
})

test('every raw-text element is closed exactly where the build meant it to be', () => {
  // Counting tokens across the whole file does NOT work, and getting this
  // wrong once is instructive: the bundled kernel contains the literal
  // "<script" and "</style" inside JS strings, both inert there — only
  // `</script` ends a <script>, only `</style` ends a <style>. So the check
  // is positional instead: cut each raw-text element's content at the FIRST
  // close token, and the markup left over must be exactly the template's.
  //
  // That is what a smuggled close token breaks. The element would end early,
  // its tail would fall into the skeleton, and the skeleton would stop
  // matching — while every parser and every slice, stopping at the same
  // token, would have seen nothing wrong.
  const template = readFileSync(path.join(root, 'shell.html'), 'utf8')
  assert.equal(skeleton(html), skeleton(template), 'the built file’s markup is not the shell template’s')
})

/** The file with each raw-text element's content replaced by a marker, so
 *  what remains is pure markup: the template's own shape. */
function skeleton(file: string): string {
  let out = file
  for (const [open, close] of [
    [BLOCK_OPEN, SCRIPT_CLOSE], [MODULE_OPEN, SCRIPT_CLOSE], [STYLE_OPEN, STYLE_CLOSE],
  ] as const) {
    const { from, to } = bounds(out, open, close)
    out = out.slice(0, from) + `«${open}»` + out.slice(to)
  }
  return out
}
