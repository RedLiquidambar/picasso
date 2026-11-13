// SPDX-License-Identifier: MIT
// The Notes bloc's renderer: a small subset of markdown, text in, a TREE OF
// PLAIN DATA out — never DOM nodes, never HTML. The shell paints the tree
// with `createElement` and `textContent` only, which is what makes « a note
// cannot run script » structurally true rather than a promise: a picasso is
// a self-writing file that travels between leaders, and a note someone else
// wrote must stay text (ruban notes 320).
//
// The subset: headings (3 levels), bold, italic, inline code, bullet and
// numbered lists (nested by indentation), checkboxes as glyphs, links, quote,
// horizontal rule, hard line breaks. No tables, no footnotes, no images, and
// no raw HTML, ever: `<script>` and `<b>` are just characters.
//
// Pure and DOM-free.

export type Inline =
  | { t: 'text'; text: string }
  | { t: 'strong'; children: Inline[] }
  | { t: 'em'; children: Inline[] }
  | { t: 'code'; text: string }
  | { t: 'link'; href: string; children: Inline[] }
  | { t: 'br' }

export interface ListItem {
  /** null for a plain item; a ticked or unticked box otherwise. Ticked by
   *  editing the text, never by clicking (notes 320). */
  checked: boolean | null
  inline: Inline[]
  /** Lists nested under this item by indentation. */
  children: Block[]
}

export type Block =
  | { t: 'heading'; level: 1 | 2 | 3; inline: Inline[] }
  | { t: 'para'; inline: Inline[] }
  | { t: 'list'; ordered: boolean; items: ListItem[] }
  | { t: 'quote'; blocks: Block[] }
  | { t: 'rule' }

/** The only schemes a link may carry. Anything else — `javascript:`, `data:`,
 *  a relative path in a file that has no base — is not a link. */
const SAFE_HREF = /^(https?:\/\/|mailto:)[^\s]+$/i

/** Inline markup of one line or paragraph. An unclosed marker is literal. */
export function parseInline(src: string): Inline[] {
  const out: Inline[] = []
  let text = ''
  const flush = () => { if (text !== '') { out.push({ t: 'text', text }); text = '' } }
  let i = 0
  while (i < src.length) {
    const c = src[i]
    if (c === '\\' && i + 1 < src.length && /[\\`*_[\]()<>#-]/.test(src[i + 1])) {
      text += src[i + 1]
      i += 2
      continue
    }
    if (c === '`') {
      const end = src.indexOf('`', i + 1)
      if (end > i + 1) { flush(); out.push({ t: 'code', text: src.slice(i + 1, end) }); i = end + 1; continue }
    }
    if (c === '[') {
      const m = /^\[([^\]]+)\]\(([^)\s]+)\)/.exec(src.slice(i))
      if (m) {
        if (SAFE_HREF.test(m[2])) {
          flush()
          out.push({ t: 'link', href: m[2], children: parseInline(m[1]) })
        } else {
          // not a link: what was typed stays, as text
          text += m[0]
        }
        i += m[0].length
        continue
      }
    }
    if (c === '*' || c === '_') {
      const double = src[i + 1] === c
      const mark = double ? c + c : c
      const end = src.indexOf(mark, i + mark.length)
      // a marker must wrap something and not be spaced off from it
      if (end > i + mark.length && !/\s/.test(src[i + mark.length]) && !/\s/.test(src[end - 1])) {
        // `_` inside a word (snake_case) is not emphasis
        const wordy = c === '_' && i > 0 && /\w/.test(src[i - 1])
        if (!wordy) {
          flush()
          out.push({ t: double ? 'strong' : 'em', children: parseInline(src.slice(i + mark.length, end)) })
          i = end + mark.length
          continue
        }
      }
    }
    text += c
    i++
  }
  flush()
  return out
}

/** A paragraph's lines, each newline a hard break. */
function lines(src: string[]): Inline[] {
  const out: Inline[] = []
  src.forEach((line, n) => {
    if (n > 0) out.push({ t: 'br' })
    out.push(...parseInline(line.trim()))
  })
  return out
}

const HEADING = /^(#{1,3})\s+(.*)$/
const RULE = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/
const ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/
const QUOTE = /^\s{0,3}>\s?(.*)$/

/** The width of a line's leading whitespace, a tab counting as four. */
const indentOf = (s: string): number => s.length - s.trimStart().length + 3 * (s.match(/^\s*/)?.[0].split('\t').length ?? 1) - 3

const startsBlock = (line: string): boolean =>
  HEADING.test(line) || RULE.test(line) || ITEM.test(line) || QUOTE.test(line)

/** Items of one list level, from `rows` (already known to be item lines). */
function listOf(rows: { indent: number; ordered: boolean; body: string }[]): Block {
  const base = rows[0].indent
  const ordered = rows[0].ordered
  const items: ListItem[] = []
  let n = 0
  while (n < rows.length) {
    const row = rows[n]
    const checkbox = /^\[([ xX])\]\s+(.*)$/.exec(row.body)
    // what is nested under it: every following row indented deeper
    let m = n + 1
    while (m < rows.length && rows[m].indent > base) m++
    const nested = rows.slice(n + 1, m)
    items.push({
      checked: checkbox ? checkbox[1] !== ' ' : null,
      inline: parseInline(checkbox ? checkbox[2] : row.body),
      children: nested.length > 0 ? [listOf(nested)] : [],
    })
    n = m
  }
  return { t: 'list', ordered, items }
}

/** The tree for `src`. Total: any string gives a tree, and nothing in it can
 *  be anything but text, a closed set of elements and a safe link. */
export function parseMarkdown(src: string): Block[] {
  const all = src.replace(/\r\n?/g, '\n').split('\n')
  const out: Block[] = []
  let i = 0
  while (i < all.length) {
    const line = all[i]
    if (line.trim() === '') { i++; continue }
    const heading = HEADING.exec(line)
    if (heading) {
      out.push({ t: 'heading', level: heading[1].length as 1 | 2 | 3, inline: parseInline(heading[2].trim()) })
      i++
      continue
    }
    if (RULE.test(line)) { out.push({ t: 'rule' }); i++; continue }
    if (QUOTE.test(line)) {
      const inner: string[] = []
      while (i < all.length && QUOTE.test(all[i])) { inner.push(QUOTE.exec(all[i])![1]); i++ }
      out.push({ t: 'quote', blocks: parseMarkdown(inner.join('\n')) })
      continue
    }
    if (ITEM.test(line)) {
      const rows: { indent: number; ordered: boolean; body: string }[] = []
      while (i < all.length && ITEM.test(all[i])) {
        const m = ITEM.exec(all[i])!
        rows.push({ indent: indentOf(m[1]), ordered: /\d/.test(m[2]), body: m[3] })
        i++
      }
      out.push(listOf(rows))
      continue
    }
    // a paragraph runs to a blank line or to whatever starts another block
    const para: string[] = []
    while (i < all.length && all[i].trim() !== '' && (para.length === 0 || !startsBlock(all[i]))) { para.push(all[i]); i++ }
    out.push({ t: 'para', inline: lines(para) })
  }
  return out
}
