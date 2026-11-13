// SPDX-License-Identifier: MIT
// The shell's one node-making helper, shared by every module of `chrome/` and
// by `main.ts`. Text goes in through `textContent` and nowhere else.

export function el(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag)
  node.className = className
  if (text !== undefined) node.textContent = text
  return node
}
