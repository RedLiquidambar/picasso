// Black-box tests for the Notes bloc's renderer (ruban ticket 09): each
// construct of the subset, nesting, and the refusals that keep a note text.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { parseMarkdown } from '../src/board/markdown.ts'
import type { Block, Inline } from '../src/board/markdown.ts'

const txt = (text: string): Inline => ({ t: 'text', text })
const para = (...inline: Inline[]): Block => ({ t: 'para', inline })

test('headings of three levels; a fourth hash is just text', () => {
  assert.deepEqual(parseMarkdown('# A\n## B\n### C'), [
    { t: 'heading', level: 1, inline: [txt('A')] },
    { t: 'heading', level: 2, inline: [txt('B')] },
    { t: 'heading', level: 3, inline: [txt('C')] },
  ])
  assert.deepEqual(parseMarkdown('#### D'), [para(txt('#### D'))])
})

test('bold, italic and inline code, alone and nested', () => {
  assert.deepEqual(parseMarkdown('a **b** *c* `d`'), [para(
    txt('a '), { t: 'strong', children: [txt('b')] }, txt(' '),
    { t: 'em', children: [txt('c')] }, txt(' '), { t: 'code', text: 'd' },
  )])
  assert.deepEqual(parseMarkdown('**a *b* c**'), [para(
    { t: 'strong', children: [txt('a '), { t: 'em', children: [txt('b')] }, txt(' c')] },
  )])
  // the markup inside code is not markup
  assert.deepEqual(parseMarkdown('`**x**`'), [para({ t: 'code', text: '**x**' })])
})

test('an unclosed marker, a spaced star and a snake_case word stay literal', () => {
  assert.deepEqual(parseMarkdown('2 * 3 * 4'), [para(txt('2 * 3 * 4'))])
  assert.deepEqual(parseMarkdown('**open'), [para(txt('**open'))])
  assert.deepEqual(parseMarkdown('a_b_c'), [para(txt('a_b_c'))])
})

test('bullet and numbered lists, with nesting by indentation', () => {
  assert.deepEqual(parseMarkdown('- a\n- b\n  - c\n- d'), [{
    t: 'list', ordered: false, items: [
      { checked: null, inline: [txt('a')], children: [] },
      { checked: null, inline: [txt('b')], children: [{
        t: 'list', ordered: false, items: [{ checked: null, inline: [txt('c')], children: [] }],
      }] },
      { checked: null, inline: [txt('d')], children: [] },
    ],
  }])
  const numbered = parseMarkdown('1. un\n2. deux')[0]
  assert.equal(numbered.t === 'list' && numbered.ordered, true)
})

test('checkboxes are items that say whether they are ticked', () => {
  const list = parseMarkdown('- [ ] à faire\n- [x] fait')[0]
  assert.deepEqual(list.t === 'list' && list.items.map((i) => [i.checked, i.inline]), [
    [false, [txt('à faire')]], [true, [txt('fait')]],
  ])
})

test('a quote holds blocks, a rule is a rule, a newline is a hard break', () => {
  assert.deepEqual(parseMarkdown('> a\n> **b**'), [{ t: 'quote', blocks: [
    para(txt('a'), { t: 'br' }, { t: 'strong', children: [txt('b')] }),
  ] }])
  assert.deepEqual(parseMarkdown('a\n\n---\n\nb'), [para(txt('a')), { t: 'rule' }, para(txt('b'))])
  assert.deepEqual(parseMarkdown('one\ntwo'), [para(txt('one'), { t: 'br' }, txt('two'))])
})

test('a link is a link when its address is http, https or mailto', () => {
  assert.deepEqual(parseMarkdown('[camp](https://example.org/x)'), [para(
    { t: 'link', href: 'https://example.org/x', children: [txt('camp')] },
  )])
  assert.deepEqual(parseMarkdown('[m](mailto:a@example.org)')[0], para(
    { t: 'link', href: 'mailto:a@example.org', children: [txt('m')] },
  ))
})

test('the refusals: raw HTML stays text, and a javascript: link is not a link', () => {
  assert.deepEqual(parseMarkdown('<script>alert(1)</script>'), [para(txt('<script>alert(1)</script>'))])
  assert.deepEqual(parseMarkdown('a <b>x</b>'), [para(txt('a <b>x</b>'))])
  assert.deepEqual(parseMarkdown('[x](javascript:alert(1))'), [para(txt('[x](javascript:alert(1))'))])
  assert.deepEqual(parseMarkdown('[x](JaVaScRiPt:alert)'), [para(txt('[x](JaVaScRiPt:alert)'))])
  assert.deepEqual(parseMarkdown('[x](data:text/html,hi)'), [para(txt('[x](data:text/html,hi)'))])
  // no image, no table: plain text
  assert.deepEqual(parseMarkdown('![i](https://example.org/i.png)')[0].t, 'para')
  assert.equal(JSON.stringify(parseMarkdown('![i](https://example.org/i.png)')).includes('"img"'), false)
})

test('empty and blank text give no blocks', () => {
  assert.deepEqual(parseMarkdown(''), [])
  assert.deepEqual(parseMarkdown('  \n\n '), [])
})
