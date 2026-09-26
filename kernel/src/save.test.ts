// SPDX-License-Identifier: MIT
// What a saved file gets called.
//
// Co-located with the code rather than in a tests/ directory: the kernel has
// no test runner of its own, so this file is reached by the app's runner (see
// picasso/package.json) and is excluded from the kernel's typecheck, which
// cannot resolve node's own type definitions from here. Both are temporary —
// .scratch/kernel-save-findings/issues/03 is about giving the shared zone a
// real place for tests.
//
// Every title below is invented. The structure comes from real camp files;
// the words never do.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { suggestedFileName } from './save.ts'

const name = (title: string, suffix?: string) => suggestedFileName({ docId: 'd', title }, suffix)

test('French accents survive — the bug this all started with', () => {
  // `\w` is ASCII: the old filter deleted every accented letter, so « été »
  // left only `t` behind and the name read Camp_d_t_2026.
  assert.equal(name("Camp d'été 2026"), 'Camp_d_été_2026.picasso.html')
})

test('letters from any script survive', () => {
  assert.equal(name('Лагерь'), 'Лагерь.picasso.html')
  assert.equal(name('夏キャンプ'), '夏キャンプ.picasso.html')
})

test('a combining mark survives however the title is encoded', () => {
  // NFD input: "e" + U+0301. Without the NFC pass the mark is what would
  // survive while the letter it belongs to is torn off.
  assert.match(name('Camp dété 2026'), /été/)
  // A Devanagari matra is a mark, not a letter: dropping it mangles the word.
  assert.equal(name('शिविर'), 'शिविर.picasso.html')
})

test('an emoji presentation sequence leaves nothing invisible behind', () => {
  // U+FE0F is a MARK, so keeping marks kept it while the emoji it modifies was
  // replaced — a name ending in a character nobody can see, retype or glob for.
  assert.equal(name('Sortie ⛺️'), 'Sortie.picasso.html')
  assert.equal(name('Camp \u{1F3D5}️ 2026'), 'Camp_2026.picasso.html')
  for (const n of [name('Sortie ⛺️'), name('Camp \u{1F3D5}️ 2026')]) {
    assert.ok(!/\p{Default_Ignorable_Code_Point}/u.test(n), `invisible codepoint in ${JSON.stringify(n)}`)
  }
})

test('a title can never build a path or steer a picker', () => {
  assert.equal(name('a/b\\c:d*e'), 'a_b_c_d_e.picasso.html')
  assert.ok(!name('../../etc/passwd').includes('/'))
  // NFC and not NFKC: compatibility folding would turn U+FF0F into a real `/`.
  assert.ok(!name('a／b').includes('/'))
})

test('separators are trimmed, hyphens are kept', () => {
  assert.equal(name('!!!été!!!'), 'été.picasso.html')
  assert.equal(name('camp-2026'), 'camp-2026.picasso.html')
})

test('a title with nothing usable falls back', () => {
  assert.equal(name('!!!'), 'Untitled.picasso.html')
  assert.equal(name(''), 'Untitled.picasso.html')
})

test('the purpose suffix lands before the frozen extension', () => {
  assert.equal(name('Été', 'copy'), 'Été-copy.picasso.html')
})
