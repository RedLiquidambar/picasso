// SPDX-License-Identifier: MIT
// The shell's one node-making helper, shared by every module of `chrome/` and
// by `main.ts`. Text goes in through `textContent` and nowhere else.

export function el(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag)
  node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

/** The alarm ring and the shake of a refused entry, restarted if already on:
 *  « I understood you and I will not » (notes 191, 260). */
export function shake(node: HTMLElement): void {
  node.classList.remove('activity-card-refused')
  void node.offsetWidth
  node.classList.add('activity-card-refused')
}
