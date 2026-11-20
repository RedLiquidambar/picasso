// SPDX-License-Identifier: MIT
// The small popup a click on a header or footer slot opens: what the slot says
// and the type it says it in — family, size, bold, italic, underline, colour. A
// popup and not a panel section because the side panel has no room for six
// controls to each of six slots, and because it belongs where the slot is.
//
// A renderer: it is handed a slot and says in one call what it became. Every
// control is its own change, and so its own undo entry; the shell repaints the
// sheets and hands the popup the new slot, so it never holds a state of its own.
// Not tested, judged in a browser like every module of `chrome/`.

import type { FontFamily, Slot } from '../model.ts'
import { FONT_FAMILIES, FONT_SIZE_RANGE } from '../model.ts'
import { t } from '../i18n.ts'
import { el } from './dom.ts'

const FAMILY_NAMES: Record<FontFamily, string> = {
  sans: 'Sans serif', serif: 'Serif', mono: 'Monospace', arial: 'Arial', georgia: 'Georgia',
  times: 'Times New Roman', verdana: 'Verdana', courier: 'Courier New',
}

export interface SlotEditor {
  node: HTMLElement
  /** Hand it the slot as it is now, and the node it hangs under. */
  update(slot: Slot, anchor: HTMLElement): void
  close(): void
}

export function createSlotEditor(host: { change(patch: Partial<Slot>): void; closed(): void }): SlotEditor {
  const node = el('div', 'slot-editor')
  node.setAttribute('role', 'dialog')
  node.setAttribute('aria-label', t('Edit this field'))
  const text = document.createElement('input')
  text.type = 'text'
  text.className = 'slot-text'
  text.placeholder = t('Text, or a field such as {title}')
  text.addEventListener('change', () => { host.change({ text: text.value }) })
  const family = document.createElement('select')
  for (const f of FONT_FAMILIES) {
    const o = document.createElement('option')
    o.value = f
    o.textContent = FAMILY_NAMES[f]
    o.style.fontFamily = f === 'mono' ? 'monospace' : f === 'serif' ? 'serif' : ''
    family.append(o)
  }
  family.addEventListener('change', () => { host.change({ family: family.value as FontFamily }) })
  const size = document.createElement('input')
  size.type = 'number'
  size.min = String(FONT_SIZE_RANGE.min)
  size.max = String(FONT_SIZE_RANGE.max)
  size.step = '0.5'
  size.className = 'slot-size'
  size.title = t('Size in points')
  size.addEventListener('change', () => {
    const v = Number(size.value)
    if (Number.isFinite(v) && v >= FONT_SIZE_RANGE.min && v <= FONT_SIZE_RANGE.max) host.change({ size: v })
  })
  const toggle = (label: string, key: 'bold' | 'italic' | 'underline', title: string): HTMLButtonElement => {
    const button = el('button', `slot-toggle slot-toggle-${key}`, label) as HTMLButtonElement
    button.type = 'button'
    button.title = button.ariaLabel = t(title)
    button.addEventListener('click', () => { host.change({ [key]: button.getAttribute('aria-pressed') !== 'true' }) })
    return button
  }
  const bold = toggle('B', 'bold', 'Bold')
  const italic = toggle('I', 'italic', 'Italic')
  const underline = toggle('U', 'underline', 'Underline')
  const color = document.createElement('input')
  color.type = 'color'
  color.className = 'slot-color'
  color.title = t('Colour')
  color.addEventListener('change', () => { host.change({ color: color.value }) })
  const line = el('div', 'slot-line')
  line.append(family, size, 'pt')
  const style = el('div', 'slot-line')
  style.append(bold, italic, underline, color)
  node.append(text, line, style)
  node.addEventListener('keydown', (event) => {
    // the popup's keys, and only its: nothing typed here reaches the board's keymap
    event.stopPropagation()
    if (event.key === 'Escape') { event.preventDefault(); host.closed() }
  })

  return {
    node,
    update(slot, anchor) {
      // the raw text — its tokens unreplaced — is what a leader edits
      if (document.activeElement !== text) text.value = slot.text
      family.value = slot.family
      size.value = String(slot.size)
      for (const [button, on] of [[bold, slot.bold], [italic, slot.italic], [underline, slot.underline]] as const) {
        button.setAttribute('aria-pressed', String(on))
        button.classList.toggle('slot-toggle-on', on)
      }
      color.value = slot.color
      const box = anchor.getBoundingClientRect()
      node.style.left = `${Math.max(4, Math.min(box.left, window.innerWidth - 270))}px`
      // under the slot, or above it when the window ends there
      const room = window.innerHeight - box.bottom
      node.style.top = room > 130 ? `${box.bottom + 4}px` : `${Math.max(4, box.top - 130)}px`
    },
    close() { node.remove() },
  }
}
