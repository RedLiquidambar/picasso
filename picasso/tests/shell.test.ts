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
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { UNTITLED, planningFrom } from '../src/boot.ts'
import { addActivity, createPlanning, renameTrack, validatePlanning } from '../src/model.ts'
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
function splice(file: string, doc: unknown): string {
  const { from, to } = bounds(file, BLOCK_OPEN, SCRIPT_CLOSE)
  return file.slice(0, from) + '\n' + JSON.stringify(doc).replace(/</g, '\\u003c') + '\n' + file.slice(to)
}

/** A planning carrying everything that could break a file if written raw:
 *  a script close, markup, quotes, backslashes, accents, an emoji. */
function hostilePlanning(): PlanningDoc {
  let doc = createPlanning('Camp </script><script>alert("xss")</script>', { dayCount: 1, startDate: '2026-07-01' })
  doc = renameTrack(doc, doc.tracks[0].id, 'Lundi <b>gras</b> & "cité" 1B \\ 2B </style>')
  doc = addActivity(doc, {
    dayId: doc.days[0].id,
    trackId: doc.tracks[0].id,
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

// ───────────────────────────────────────────────────────────────────────────
// What the tests above leave open, and the ticket that asked for it:
// .scratch/picasso-new-and-update/issues/08. Three gaps.
//
// 1. The round-trip was checked for a planning THIS build knows. The format
//    is additive (docs/PLATFORM.md §3): a file written by a later Picasso
//    carries fields this one has never heard of, and they must come back
//    byte-for-byte or the next save strips them.
// 2. `skeleton()` above compares the built file to the TEMPLATE, so a stray
//    close token sitting in the template passes — both sides carry it.
//    Counting the closes instead has no such blind spot.
// 3. Nothing drove the build over a shell that breaks the contract, so the
//    build's own refusals were never seen to fire.

const SHELL_TEMPLATE = readFileSync(path.join(root, 'shell.html'), 'utf8')

/**
 * Run the real build over a TAMPERED template, in a throwaway directory —
 * never over picasso/shell.html, which is the one a release is cut from.
 *
 * The directory holds a copy of build.mjs beside the files it reads by name
 * (package.json for the version, src/style.css, src/main.ts) and a symlink to
 * the installed node_modules. `src/main.ts` is a one-line import of the real
 * entry point, so the runtime that gets inlined is the real one and the
 * template is the only thing that differs.
 */
function buildFrom(shell: string): { refused: boolean; message: string; html: string | null } {
  const dir = mkdtempSync(path.join(tmpdir(), 'picasso-shell-gate-'))
  try {
    symlinkSync(path.join(root, 'node_modules'), path.join(dir, 'node_modules'), 'dir')
    copyFileSync(path.join(root, 'package.json'), path.join(dir, 'package.json'))
    copyFileSync(path.join(root, 'build.mjs'), path.join(dir, 'build.mjs'))
    writeFileSync(path.join(dir, 'shell.html'), shell)
    mkdirSync(path.join(dir, 'src'))
    copyFileSync(path.join(root, 'src', 'style.css'), path.join(dir, 'src', 'style.css'))
    writeFileSync(path.join(dir, 'src', 'main.ts'), `import ${JSON.stringify(path.join(root, 'src', 'main.ts'))}\n`)
    try {
      execFileSync('node', ['build.mjs'], { cwd: dir, stdio: 'pipe' })
    } catch (err) {
      const e = err as { stderr?: Buffer; stdout?: Buffer }
      return { refused: true, message: `${e.stdout ?? ''}${e.stderr ?? ''}`, html: null }
    }
    return { refused: false, message: '', html: readFileSync(path.join(dir, 'dist-single', 'picasso.html'), 'utf8') }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/**
 * The markup around the three inlined blocks must carry exactly the close
 * tokens that end them — two `</script` and one `</style`, no more. One
 * anywhere else ends a raw-text element where the build did not mean it to:
 * the rest of that element becomes page text, every parser agrees, and the
 * file is quietly truncated for all of them at once.
 *
 * Counted, not compared against the template, which is the point: the
 * skeleton test above would pass a template that carried the stray itself.
 * And build.mjs does not check this either — `refuseSelfClose` guards only
 * what the build INLINES (the bundled runtime, the stylesheet), never the
 * markup it inlines them into. So refusing it is this gate's own job.
 */
function refuseStrayCloses(file: string): void {
  const markup = skeleton(file)
  assert.equal(
    count(markup, SCRIPT_CLOSE), 2,
    'the markup must carry exactly two script closes — the document block’s and the runtime’s')
  assert.equal(
    count(markup, STYLE_CLOSE), 1,
    'the markup must carry exactly one style close — the stylesheet’s')
}

/** The template with its document block, opening tag and all, taken out. */
function withoutDocumentBlock(template: string): string {
  const { from, to } = bounds(template, BLOCK_OPEN, SCRIPT_CLOSE)
  const after = template.indexOf('>', to) + 1
  return template.slice(0, from - BLOCK_OPEN.length) + template.slice(after)
}

/** A planning a LATER Picasso saved: today's planning plus fields this build
 *  has no type for, at every level the format has one — including one whose
 *  value is itself hostile, because the escaping must cover a field the
 *  escaper knows nothing about. */
function fromANewerBuild(): unknown {
  const doc = hostilePlanning()
  return {
    ...doc,
    version: doc.version + 4,
    weather: { source: 'bulletin', note: 'orage ' + SCRIPT_CLOSE + '> annoncé' },
    grid: { ...doc.grid, zoom: 2 },
    days: doc.days.map((d) => ({ ...d, leaderIds: ['r-pas-encore-inventé'] })),
    tracks: doc.tracks.map((t) => ({ ...t, colour: '#8ab4c1' })),
    activities: doc.activities.map((a) => ({ ...a, repeat: { every: 'day', until: '2026-07-08' } })),
    categories: doc.categories.map((c) => ({ ...c, icon: '🪢' })),
  }
}

test('a planning from a later Picasso comes back whole — fields and all', () => {
  const doc = fromANewerBuild()
  const saved = splice(html, doc)
  // nothing added, nothing dropped, nothing re-ordered: the same document
  assert.deepEqual(JSON.parse(readBlock(saved)), doc)
  // …and the real reader of the block agrees. planningFrom is what boots a
  // file (src/boot.ts), so this is the round-trip a leader actually gets,
  // not just JSON.parse of our own JSON.stringify.
  const read = planningFrom(readBlock(saved), UNTITLED)
  assert.ok(read.ok, `the file a later Picasso wrote did not load back: ${JSON.stringify(read)}`)
  assert.deepEqual(read.doc, doc)
})

test('the markup carries no close token but the three that end the blocks', () => {
  refuseStrayCloses(html)
})

test('a shell carrying a literal script close outside the document block is refused', () => {
  // In the body, outside all three raw-text elements: the one place the
  // build's own guards do not look.
  const marker = '<p>' + SCRIPT_CLOSE + '></p>'
  const tampered = SHELL_TEMPLATE.replace('<div id="app"></div>', '<div id="app"></div>\n' + marker)
  assert.notEqual(tampered, SHELL_TEMPLATE, 'the tamper did not apply — shell.html changed shape')

  // The build refuses it — which is the better of the two refusals, and was
  // not true until this gate showed the stray reaching the artifact.
  const built = buildFrom(tampered)
  assert.ok(built.refused, 'the build shipped a shell carrying a stray script close')
  assert.match(built.message, /token/)

  // And if a later build ever loosens that guard, the gate itself still sees
  // it: the same tamper, applied to a finished artifact.
  const strayed = html.replace('<div id="app"></div>', '<div id="app"></div>\n' + marker)
  assert.notEqual(strayed, html, 'the tamper did not apply to the built file')
  assert.throws(() => refuseStrayCloses(strayed), /script closes/)
})

test('the build refuses a shell with no document block', () => {
  const tampered = withoutDocumentBlock(SHELL_TEMPLATE)
  assert.ok(!tampered.includes(BLOCK_OPEN), 'the tamper left the block in place')
  const built = buildFrom(tampered)
  assert.ok(built.refused, 'the build wrote a file with nowhere to put the planning')
  assert.match(built.message, /picasso-doc/)
})

test('the build refuses a document block at another id', () => {
  // The id is half of the frozen pair: every file already saved finds its
  // planning by it (docs/PLATFORM.md §2), so a release that moved it would
  // open those files blank.
  const tampered = SHELL_TEMPLATE.replace('id="picasso-doc"', 'id="picasso-document"')
  assert.notEqual(tampered, SHELL_TEMPLATE, 'the tamper did not apply')
  const built = buildFrom(tampered)
  assert.ok(built.refused, 'the build shipped a shell whose document block is at another id')
  assert.match(built.message, /picasso-doc/)
})

test('the build refuses a document block of another type', () => {
  const tampered = SHELL_TEMPLATE.replace('application/picasso+json', 'application/json')
  assert.notEqual(tampered, SHELL_TEMPLATE, 'the tamper did not apply')
  const built = buildFrom(tampered)
  assert.ok(built.refused, 'the build shipped a shell whose document block is of another type')
  assert.match(built.message, /picasso-doc/)
})
