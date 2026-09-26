// SPDX-License-Identifier: MIT
// `npm run build:sample` — the built file with the development camp inside,
// for judging the Board at the size of a real camp.
//
// A SEPARATE file (dist-single/picasso-sample.html), made from the released
// one after the fact: picasso.html itself is never touched, so the sample
// cannot reach a release by a forgotten flag. The planning is written into
// the document block with the escaping docs/PLATFORM.md §2 mandates, exactly
// as a save would leave it.

import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { sampleCamp } from './sample-camp.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const BLOCK_OPEN = '<script type="application/picasso+json" id="picasso-doc">'

const shell = readFileSync(path.join(root, 'dist-single', 'picasso.html'), 'utf8')
const at = shell.indexOf(BLOCK_OPEN)
if (at === -1) throw new Error('build-sample: dist-single/picasso.html has no document block — run the build first')
const from = at + BLOCK_OPEN.length
const to = shell.indexOf('</scr' + 'ipt', from)

const doc = sampleCamp()
const json = JSON.stringify(doc).replace(/</g, '\\u003c')
const out = path.join(root, 'dist-single', 'picasso-sample.html')
writeFileSync(out, shell.slice(0, from) + '\n' + json + '\n' + shell.slice(to))
console.log(`picasso-sample.html — ${doc.days.length} days, ${doc.tracks.length} tracks, ${doc.activities.length} activities  →  ${path.relative(process.cwd(), out)}`)
