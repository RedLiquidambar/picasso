// SPDX-License-Identifier: MIT
// Builds THE file: one self-contained picasso.html carrying its own runtime
// and its own planning. Anatomy: docs/architecture.md §1, contract:
// docs/PLATFORM.md §2.
//
// Nothing here may emit a file that reaches off itself — no <link>, no src,
// no font URL. That is not a nicety: a picasso has to open from a USB stick
// in a tent, and it has to keep opening in ten years when whatever CDN it
// might have leaned on is gone.

import esbuild from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const OUT_DIR = path.join(here, 'dist-single')
const OUT_FILE = path.join(OUT_DIR, 'picasso.html')

// Built by concatenation so these literals never appear in a file that might
// one day be inlined — the same discipline kernel/src/save.ts keeps. Note the
// close forms carry no ">": an HTML parser ends a raw-text element at
// `</script` or `</style` followed by whitespace, `/` or `>`, so the untidy
// form closes it just as surely (kernel/src/save.ts says the same).
const CLOSE_START = { script: '</scr' + 'ipt', style: '</sty' + 'le' }

/**
 * Refuse to write a file that would truncate itself.
 *
 * `<script>` and `<style>` are RAW TEXT elements: what we inline is written
 * verbatim, and the parser ends the element at that element's OWN close
 * token — everything after it becomes page text. Which token matters depends
 * on where the payload lands: a `</script>` sitting inside `<style>` is
 * inert, and guarding the CSS against it (as this did at first) both refuses
 * valid stylesheets and leaves the one token that could truncate the file
 * unguarded.
 *
 * esbuild currently escapes both cases on its own — `"<\/script>"` in JS,
 * `"<\/style>"` in CSS — so this is a belt over its braces. It stays because
 * the guarantee belongs to the build, not to a minifier's current behaviour.
 */
function refuseSelfClose(what, text, element) {
  const token = CLOSE_START[element]
  const at = text.toLowerCase().indexOf(token)
  if (at !== -1) {
    throw new Error(
      `build: the inlined ${what} contains a literal ${token}> at offset ${at}, ` +
      `which would end its own <${element}> block. Build that string by concatenation instead.`)
  }
}

/**
 * Refuse a file that reaches off itself.
 *
 * Checked against the MARKUP and the stylesheet, never against the bundled
 * runtime: minified JS legitimately contains `src=` (an iframe's src is how
 * printing works — docs/architecture.md §6) and the word `fetch`, so
 * grepping it produces false alarms that would block later tickets while
 * proving nothing. Runtime network access has a real choke point already,
 * `kernel/src/net.ts`.
 *
 * The gate (tests/shell.test.ts) runs its own copy of these patterns over
 * the finished artifact — deliberately a copy, not a shared helper: if this
 * guard is ever loosened, a gate sharing its code would go quiet at the
 * same moment.
 */
/**
 * Refuse a template that carries a close token of its own.
 *
 * `refuseSelfClose` above guards what the build INLINES; nothing guarded the
 * markup the payloads are spliced into, so a `</script>` written into the
 * body — outside all three raw-text elements, the one place neither guard
 * looked — shipped happily and ended the runtime's block early for every
 * reader. Counting is what catches it: the template's close tokens are
 * exactly the three that end its own blocks (the document block, the module,
 * the stylesheet), so a fourth is someone's typo or someone's payload.
 *
 * The gate (tests/shell.test.ts) counts the same thing on the finished
 * artifact, deliberately as its own copy — if this guard is ever loosened, a
 * gate sharing its code would go quiet at the same moment.
 */
function refuseStrayCloses(template) {
  const expected = { script: 2, style: 1 }
  for (const [element, want] of Object.entries(expected)) {
    const token = CLOSE_START[element]
    const got = template.toLowerCase().split(token).length - 1
    if (got !== want) {
      throw new Error(
        `build: the shell template carries ${got} ${token}> token(s) where ${want} end its own ` +
        `<${element}> block(s) — a stray one would end that block early and turn the rest of the ` +
        `file into page text. Write it by concatenation instead.`)
    }
  }
}

function refuseExternalRefs(template, styles) {
  const offenders = [
    [template, /<link\b/i, '<link> element'],
    [template, /\bsrc\s*=/i, 'src attribute'],
    [template, /\bhref\s*=/i, 'href attribute'],
    [styles, /@import\b/i, 'CSS @import'],
    [styles, /url\(\s*["']?(?:https?:)?\/\//i, 'remote url() in CSS'],
  ]
  for (const [text, pattern, what] of offenders) {
    const m = text.match(pattern)
    if (m) throw new Error(`build: the shell carries a ${what} (${JSON.stringify(m[0])}) — it must be self-contained`)
  }
}

const [template, styleSource, manifest] = await Promise.all([
  readFile(path.join(here, 'shell.html'), 'utf8'),
  readFile(path.join(here, 'src', 'style.css'), 'utf8'),
  readFile(path.join(here, 'package.json'), 'utf8'),
])

// THE version of this build, read once, from the one place that declares it.
// It is injected under a single name: `src/about.ts` reads it, and the app
// hands that same string to the kernel through configureApp(), so the version
// a file shows and the version an update compares against cannot be two
// different things. They were, for ten slices — the kernel read a define this
// build never injected, so every comparison went against '0.0.0', and every
// version is newer than that (notes 392).
const version = JSON.parse(manifest).version
if (!/^\d+\.\d+\.\d+$/.test(version)) {
  throw new Error(`build: package.json says version ${JSON.stringify(version)} — a release is compared against this, so it must be a dotted number`)
}

const bundled = await esbuild.build({
  entryPoints: [path.join(here, 'src', 'main.ts')],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: true,
  charset: 'utf8',
  legalComments: 'none',
  write: false,
  define: { __PICASSO_VERSION__: JSON.stringify(version) },
})
const runtime = bundled.outputFiles[0].text.trim()

const styles = (await esbuild.transform(styleSource, { loader: 'css', minify: true, charset: 'utf8' })).code.trim()

refuseSelfClose('runtime', runtime, 'script')
refuseSelfClose('stylesheet', styles, 'style')
refuseExternalRefs(template, styles)

// split/join, never String.replace: a `$&` or `$1` anywhere in minified JS
// would be read as a replacement pattern and silently corrupt the bundle.
const html = template
  .split('__PICASSO_CSS__').join(styles)
  .split('__PICASSO_JS__').join(runtime)

if (!/<script\s+type="application\/picasso\+json"\s+id="picasso-doc">/.test(html)) {
  throw new Error('build: the shell has no #picasso-doc block — a file with nowhere to put the planning')
}

// After the block check, not before: a template missing its document block is
// missing one of the closes counted here too, and that shell has a refusal of
// its own which says the more useful thing.
refuseStrayCloses(template)

await mkdir(OUT_DIR, { recursive: true })
await writeFile(OUT_FILE, html)

const kb = (Buffer.byteLength(html) / 1024).toFixed(1)
console.log(`picasso.html — ${kb} kB  →  ${path.relative(process.cwd(), OUT_FILE)}`)
