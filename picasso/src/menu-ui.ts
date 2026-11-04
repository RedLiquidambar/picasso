// SPDX-License-Identifier: MIT
// The context menu's component: items and an anchor in, a painted menu out.
//
// It knows nothing of the grid, the document or the store (notes 54): it is
// handed `MenuItem`s (see `menu.ts`) and a point in the VIEWPORT, and says
// which action was chosen. It lives outside the board, on the page, so the
// board's repainting cannot take it away, and it closes on scroll rather than
// following (notes 166).
//
// Not tested, like the rest of the DOM adapter: what it does is translate a
// description into nodes. The description is tested (`menu.ts`).

import type { MenuAction, MenuField, MenuItem, MenuLeaf, MenuSub } from './menu.ts'

/** How long a pointer must rest on a submenu's row before it opens. The delay
 *  exists only on the way IN: it is what stops the flicker as a pointer
 *  crosses rows downward, and closing is immediate (notes 166, 189). */
const SUBMENU_DELAY_MS = 120

/** The room kept between a menu and the window's edge. */
const MARGIN = 6

export interface MenuHandle {
  /** Close the menu and everything it listens to. Safe to call twice. */
  /** Close the menu, writing what its number fields hold unless `cancel`. */
  close(cancel?: boolean): void
  /** Hand the open menu fresh items — the marks after a tick — keeping the
   *  submenu that is open and the row that is active, in place (notes 218). */
  update(items: MenuItem[]): void
}

export interface MenuOptions {
  /** A label as it is shown: translated, unless the document's own. */
  say: (item: MenuLeaf | MenuSub | MenuField) => string
  /** The action chosen. The menu has closed by then — except for an item
   *  that `keepOpen`s it, after which the shell calls `update`. */
  onPick: (action: MenuAction) => void
  /** However it ended, a pick included. */
  onClose?: () => void
}

/** One open panel: the root menu or a submenu, and the row that is active. */
interface Level {
  node: HTMLElement
  items: MenuItem[]
  /** The index into `items` of the active row, or -1. */
  active: number
  /** The row of the PARENT level this panel hangs from. */
  owner: HTMLElement | null
}

function el(tag: string, className: string): HTMLElement {
  const node = document.createElement(tag)
  node.className = className
  return node
}

export function showMenu(items: MenuItem[], anchor: { x: number; y: number }, options: MenuOptions): MenuHandle {
  const levels: Level[] = []
  let timer: ReturnType<typeof setTimeout> | null = null
  let closed = false

  /** What each field's input would write now: its action when it holds a
   *  number the field accepts that is not the value it opened with. */
  const fields = new Map<HTMLInputElement, () => MenuAction | null>()

  const enabled = (item: MenuItem | undefined): item is MenuLeaf | MenuSub | MenuField =>
    item !== undefined && item.type !== 'separator' && !item.disabled

  function rowsOf(level: Level): HTMLElement[] {
    return [...level.node.children] as HTMLElement[]
  }

  /** Make `index` the active row of `level`, and nothing else. */
  function activate(level: Level, index: number): void {
    level.active = index
    rowsOf(level).forEach((row, i) => { row.classList.toggle('picasso-menu-on', i === index) })
    // a row holding a number is typed into the moment the keyboard arrives
    const input = rowsOf(level)[index]?.querySelector('input')
    if (input instanceof HTMLInputElement && document.activeElement !== input) { input.focus(); input.select() }
  }

  /** Close every panel deeper than `depth`. Immediate, always. */
  function trim(depth: number): void {
    while (levels.length > depth + 1) levels.pop()?.node.remove()
  }

  function place(node: HTMLElement, x: number, y: number, flipTo: number | null): void {
    node.style.maxHeight = `${window.innerHeight - 2 * MARGIN}px`
    node.style.left = '0px'
    node.style.top = '0px'
    const w = node.offsetWidth
    const h = node.offsetHeight
    // past the right edge, a submenu goes to the left of its parent and the
    // root to the left of the pointer
    const left = x + w > window.innerWidth - MARGIN ? (flipTo ?? x) - w : x
    // and past the bottom edge it slides up until it fits (notes 188)
    const top = Math.max(MARGIN, Math.min(y, window.innerHeight - MARGIN - h))
    node.style.left = `${Math.max(MARGIN, left)}px`
    node.style.top = `${top}px`
  }

  function paint(list: MenuItem[], owner: HTMLElement | null): Level {
    const node = el('ul', 'picasso-menu')
    node.setAttribute('role', 'menu')
    node.setAttribute('data-picasso-transient', '')
    const level: Level = { node, items: list, active: -1, owner }
    list.forEach((item, i) => {
      if (item.type === 'separator') {
        const rule = el('li', 'picasso-menu-rule')
        rule.setAttribute('role', 'separator')
        node.append(rule)
        return
      }
      if (item.type === 'field') {
        node.append(paintField(level, item, i))
        return
      }
      const row = el('li', 'picasso-menu-row')
      row.setAttribute('role', item.type === 'item' && item.checked !== undefined ? 'menuitemradio' : 'menuitem')
      if (item.disabled) {
        row.classList.add(item.type === 'item' && item.locked === true ? 'picasso-menu-locked' : 'picasso-menu-off')
        row.setAttribute('aria-disabled', 'true')
      }
      if (item.type === 'item' && item.checked !== undefined) row.setAttribute('aria-checked', String(item.checked))
      if (item.type === 'item' && item.mark !== undefined) {
        row.setAttribute('role', 'menuitemcheckbox')
        row.setAttribute('aria-checked', item.mark === 'all' ? 'true' : item.mark === 'some' ? 'mixed' : 'false')
      }
      // a Category's colour, and only a Category's (notes 193): `swatch` is
      // absent on the other two, which is how this stays the one component
      if (item.type === 'item' && item.swatch !== undefined) {
        const chip = el('span', 'picasso-menu-swatch')
        if (item.swatch !== null) chip.style.background = item.swatch
        else chip.classList.add('picasso-menu-swatch-none')
        row.append(chip)
      }
      const text = el('span', 'picasso-menu-text')
      text.textContent = options.say(item)
      row.append(text)
      if (item.type === 'item' && item.hint !== undefined) { const hint = el('span', 'picasso-menu-hint'); hint.textContent = item.hint; row.append(hint) }
      const mark = el('span', 'picasso-menu-mark')
      if (item.type === 'item' && item.checked === true) mark.textContent = '✓'
      // an independent mark, a box: the shape says « several can be ticked »
      if (item.type === 'item' && item.mark !== undefined) {
        mark.className = `picasso-menu-box picasso-menu-box-${item.mark}`
        mark.textContent = item.mark === 'all' ? '✓' : item.mark === 'some' ? '–' : ''
        // required, not merely unavailable: a padlock in the box, and the reason on hover
        if (item.locked === true) {
          mark.className = 'picasso-menu-box picasso-menu-box-locked'
          mark.replaceChildren(padlock())
          row.title = options.say({ ...item, label: 'A day keeps at least one track' })
        }
      }
      if (item.type === 'submenu') { mark.textContent = '▸'; row.setAttribute('aria-haspopup', 'menu') }
      row.append(mark)

      // Hover: this row is the active one, anything deeper than its panel
      // closes AT ONCE unless it is this row's own submenu, and a submenu
      // opens only after the pointer has rested (notes 166, 189).
      row.addEventListener('pointerenter', () => {
        const depth = levels.indexOf(level)
        if (depth < 0) return
        if (timer !== null) { clearTimeout(timer); timer = null }
        activate(level, i)
        const open = levels[depth + 1]
        if (open !== undefined && open.owner !== row) trim(depth)
        if (item.type === 'submenu' && !item.disabled && (open === undefined || open.owner !== row)) {
          timer = setTimeout(() => { timer = null; openSub(level, i) }, SUBMENU_DELAY_MS)
        }
      })
      row.addEventListener('click', (event) => {
        event.stopPropagation()
        if (item.disabled) return
        if (item.type === 'submenu') { openSub(level, i); return }
        if (item.keepOpen === true) { options.onPick(item.action); return }
        finish(item.action)
      })
      node.append(row)
    })
    return level
  }

  /** A row holding a number to type: the label, the input, the unit said
   *  small. There is nothing to confirm: the number is written when the menu
   *  closes, however it closes but by Escape — and only if it is one the field
   *  accepts. A press on the row is a press on the input. */
  /** A small padlock in the text colour, so it follows the theme. */
  function padlock(): SVGElement {
    const ns = 'http://www.w3.org/2000/svg'
    const svg = document.createElementNS(ns, 'svg')
    svg.setAttribute('viewBox', '0 0 10 12')
    svg.setAttribute('width', '10')
    svg.setAttribute('height', '12')
    svg.setAttribute('aria-hidden', 'true')
    const shackle = document.createElementNS(ns, 'path')
    shackle.setAttribute('d', 'M2.5 5.5V3.5a2.5 2.5 0 0 1 5 0v2')
    shackle.setAttribute('fill', 'none')
    shackle.setAttribute('stroke', 'currentColor')
    shackle.setAttribute('stroke-width', '1.3')
    const body = document.createElementNS(ns, 'rect')
    body.setAttribute('x', '1')
    body.setAttribute('y', '5.5')
    body.setAttribute('width', '8')
    body.setAttribute('height', '6')
    body.setAttribute('rx', '1')
    body.setAttribute('fill', 'currentColor')
    svg.append(shackle, body)
    return svg
  }

  function paintField(level: Level, item: MenuField, index: number): HTMLElement {
    const row = el('li', 'picasso-menu-row picasso-menu-field')
    row.setAttribute('role', 'menuitem')
    const text = el('span', 'picasso-menu-text')
    text.textContent = options.say(item)
    const input = document.createElement('input')
    input.type = 'number'
    input.className = 'picasso-menu-number'
    input.min = String(item.min)
    input.max = String(item.max)
    input.step = item.whole ? '1' : '0.5'
    input.value = String(item.value)
    input.ariaLabel = text.textContent
    const unit = el('span', 'picasso-menu-hint')
    unit.textContent = options.say({ ...item, label: item.unit })
    row.append(text, input, unit)
    fields.set(input, () => {
      const value = input.valueAsNumber
      const ok = Number.isFinite(value) && value >= item.min && value <= item.max && (!item.whole || Number.isInteger(value))
      return ok && value !== item.value ? { ...item.action, value } : null
    })
    input.addEventListener('input', () => { input.classList.remove('picasso-menu-invalid') })
    row.addEventListener('pointerenter', () => {
      const depth = levels.indexOf(level)
      if (depth >= 0) { if (timer !== null) { clearTimeout(timer); timer = null }; activate(level, index); trim(depth) }
    })
    row.addEventListener('click', (event) => { event.stopPropagation(); input.focus(); input.select() })
    return row
  }

  /** Open the submenu of `level`'s row `index`, if it is not already. */
  function openSub(level: Level, index: number): boolean {
    const item = level.items[index]
    if (item?.type !== 'submenu' || item.disabled) return false
    const depth = levels.indexOf(level)
    const row = rowsOf(level)[index]
    if (levels[depth + 1]?.owner === row) return true
    trim(depth)
    const sub = paint(item.items, row)
    levels.push(sub)
    document.body.append(sub.node)
    const rect = row.getBoundingClientRect()
    place(sub.node, rect.right - 2, rect.top - 4, rect.left + 2)
    return true
  }

  /** The panels again from `next`, each where the old one stood and as scrolled,
   *  with the same row active and the same submenus open. A submenu whose row
   *  is gone, or has become inert, ends the chain. */
  function update(next: MenuItem[]): void {
    if (closed) return
    const old = levels.splice(0)
    // the row each deeper panel hangs from, as an index into its parent's items
    const owners = old.map((level, depth) => (depth === 0 ? -1 : rowsOf(old[depth - 1]).indexOf(level.owner!)))
    for (let depth = 0; depth < old.length; depth += 1) {
      const parent = levels[depth - 1]
      const sub = parent?.items[owners[depth]]
      if (depth > 0 && (sub?.type !== 'submenu' || sub.disabled)) break
      const fresh = paint(depth === 0 ? next : (sub as MenuSub).items, depth === 0 ? null : rowsOf(parent)[owners[depth]])
      const was = old[depth]
      fresh.node.style.left = was.node.style.left
      fresh.node.style.top = was.node.style.top
      fresh.node.style.maxHeight = was.node.style.maxHeight
      was.node.replaceWith(fresh.node)
      levels.push(fresh)
      fresh.node.scrollTop = was.node.scrollTop
      if (was.active >= 0 && enabled(fresh.items[was.active])) activate(fresh, was.active)
    }
    for (const level of old.slice(levels.length)) level.node.remove()
  }

  function finish(action: MenuAction): void {
    close()
    options.onPick(action)
  }

  /** Close, and say what was typed: the numbers the fields hold at this
   *  moment, unless `cancel`, handed on once the menu is gone. */
  function close(cancel = false): void {
    if (closed) return
    const typed = cancel ? [] : [...fields.values()].flatMap((read) => read() ?? [])
    closed = true
    if (timer !== null) clearTimeout(timer)
    document.removeEventListener('pointerdown', outside, true)
    document.removeEventListener('keydown', keys, true)
    window.removeEventListener('scroll', away, true)
    window.removeEventListener('wheel', away, true)
    window.removeEventListener('resize', away)
    window.removeEventListener('blur', away)
    for (const level of levels) level.node.remove()
    levels.length = 0
    fields.clear()
    for (const written of typed) options.onPick(written)
    options.onClose?.()
  }

  /** A press anywhere outside the menu is a click away. Capture, so that it
   *  runs before whatever the press lands on can remove itself — and any
   *  button, because a right-click elsewhere re-opens the menu there anyway. */
  function outside(event: Event): void {
    const at = event.target instanceof Element ? event.target : null
    if (at?.closest('.picasso-menu')) return
    close()
  }

  /** The board scrolling, the window resizing or losing focus: the anchor no
   *  longer means what it did, so the menu goes (notes 166). A scroll INSIDE
   *  the menu (a long one in a short window) is its own. */
  function away(event: Event): void {
    const at = event.target instanceof Element ? event.target : null
    if (event.type !== 'resize' && event.type !== 'blur' && at?.closest('.picasso-menu')) return
    close()
  }

  /** Step the active row of the deepest panel to the next one that can be
   *  chosen, wrapping. */
  function step(by: 1 | -1): void {
    const level = levels[levels.length - 1]
    const n = level.items.length
    let at = level.active
    for (let k = 0; k < n; k += 1) {
      at = at < 0 ? (by === 1 ? 0 : n - 1) : (at + by + n) % n
      if (enabled(level.items[at])) { activate(level, at); return }
    }
  }

  function keys(event: KeyboardEvent): void {
    // inside a number, the keys are the number's: Enter closes (and so writes it), Escape
    // closes without, the arrows step it, and nothing else is the menu's business
    const typing = event.target instanceof HTMLInputElement && event.target.closest('.picasso-menu') !== null
    if (typing) {
      if (event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); close(); return }
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true); return }
      if (event.key === 'Tab') { event.preventDefault(); event.stopPropagation(); step(event.shiftKey ? -1 : 1); return }
      // the rows are still walked with the arrows' vertical pair only on a
      // row that is not a number: here Up and Down belong to the input
      event.stopPropagation()
      return
    }
    const level = levels[levels.length - 1]
    const item = level.items[level.active]
    const handled = (): void => { event.preventDefault(); event.stopPropagation() }
    switch (event.key) {
      case 'ArrowDown': handled(); step(1); return
      case 'ArrowUp': handled(); step(-1); return
      case 'ArrowRight':
        handled()
        if (enabled(item) && item.type === 'submenu' && openSub(level, level.active)) {
          // into the submenu's first row, unless a hover already put it elsewhere
          if (levels[levels.length - 1].active < 0) step(1)
        }
        return
      case 'ArrowLeft':
        handled()
        if (levels.length > 1) trim(levels.length - 2)
        return
      case 'Escape':
        handled()
        if (levels.length > 1) trim(levels.length - 2)
        else close(true)
        return
      case 'Enter':
      case ' ':
        handled()
        if (!enabled(item)) return
        if (item.type === 'submenu') { openSub(level, level.active); step(1) }
        else if (item.type === 'field') { rowsOf(level)[level.active]?.querySelector('input')?.focus() }
        else if (item.keepOpen === true) options.onPick(item.action)
        else finish(item.action)
        return
      default:
        // any other key is the keyboard going back to its business: the menu
        // is in the way of it, not the other way round
        if (!['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) close()
    }
  }

  const root = paint(items, null)
  levels.push(root)
  document.body.append(root.node)
  place(root.node, anchor.x, anchor.y, anchor.x)
  document.addEventListener('pointerdown', outside, true)
  document.addEventListener('keydown', keys, true)
  window.addEventListener('scroll', away, true)
  window.addEventListener('wheel', away, true)
  window.addEventListener('resize', away)
  window.addEventListener('blur', away)
  return { close, update }
}
