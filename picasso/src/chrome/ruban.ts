// SPDX-License-Identifier: MIT
// The ruban's DOM: a renderer of the command table (`commands.ts`) and nothing
// more. It knows no document — it is handed a state to ask the table about
// and a function to run what a button says — and it owns no rule: which
// groups fold is `foldRow`'s arithmetic, fed with widths MEASURED here.
//
// Each group is its name centred under a big labelled button and two rows of
// small ones. A click on the name folds or unfolds the group, either way
// (notes 275); a folded group shows its name alone. Only widths ever change:
// no button moves to another group or another place in the row.

import { commandGroups, foldRow, recordUse } from '../commands.ts'
import type { CommandAction, CommandGroup, CommandId, CommandState, Forced, GroupId, UseLog } from '../commands.ts'
import { t } from '../i18n.ts'
import { el } from './dom.ts'
import { icon } from './icons.ts'

export interface RubanHost {
  /** What the table reads of the editor, asked afresh on every update. */
  state(): CommandState
  /** Whether the shell can run this action yet. A command it cannot is shown
   *  disabled and says so, never hidden and never silently inert. */
  wired(action: CommandAction): boolean
  /** `anchor` is the button pressed, for a command that opens something
   *  beside it. */
  run(action: CommandAction, anchor: HTMLElement): void
}

export interface Ruban {
  node: HTMLElement
  /** The editor changed: patch what the table now says, or rebuild when its
   *  shape changed (Lecture, Édition). */
  update(): void
  /** The interface language changed (À propos): a group's name and the row's
   *  own label are written when the row is BUILT, so the row is built again.
   *  Which groups are folded is remembered — that is the hand's, not the
   *  language's. */
  relabel(): void
}

interface Built {
  root: HTMLElement
  title: HTMLButtonElement
  buttons: Map<CommandId, HTMLButtonElement>
}

export function createRuban(host: RubanHost): Ruban {
  const node = el('div', 'picasso-ruban')
  node.setAttribute('role', 'toolbar')
  node.setAttribute('aria-label', t('Ribbon'))

  // forgotten on reload, on purpose: a ruban that opens differently each day,
  // because of yesterday's clicks, is one no hand learns (notes 276)
  let use: UseLog = {}
  let clock = 0
  const forced: Forced = {}

  let groups: CommandGroup[] = []
  let signature = ''
  let built = new Map<GroupId, Built>()
  /** What each group takes open and folded, measured once per build. */
  let widths: { natural: Record<GroupId, number>; folded: Record<GroupId, number> } | null = null

  /** A button's words: the catalogue's sentence without the ellipsis that marks
   *  a dialog — the ruban's buttons carry none. */
  function shown(label: string): string { return t(label).replace(/…$/, '') }

  function build(next: CommandGroup[]): void {
    built = new Map()
    node.replaceChildren(...next.map((group) => {
      const root = el('section', 'picasso-group')
      root.dataset.group = group.id
      const body = el('div', 'picasso-group-body')
      const small = el('div', 'picasso-group-small')
      const buttons = new Map<CommandId, HTMLButtonElement>()
      for (const command of group.commands) {
        const button = el('button', `picasso-cmd picasso-cmd-${command.size}`) as HTMLButtonElement
        button.type = 'button'
        button.append(icon(command.icon), el('span', 'picasso-cmd-label', shown(command.label)))
        button.dataset.icon = command.icon
        button.addEventListener('click', () => {
          use = recordUse(use, group.id, clock += 1)
          host.run(command.action, button)
        })
        buttons.set(command.id, button)
        if (command.size === 'big') body.prepend(button)
        else small.append(button)
      }
      body.append(small)
      const title = el('button', 'picasso-group-title', t(group.label)) as HTMLButtonElement
      title.type = 'button'
      title.addEventListener('click', () => {
        // either way: a folded group opens where it stands, an open one folds
        const opening = root.classList.contains('picasso-group-folded')
        forced[group.id] = opening ? 'open' : 'folded'
        // a group just opened is the most recently used: when the row is short
        // of room it must be another that gives way, never this one again
        if (opening) use = recordUse(use, group.id, clock += 1)
        fit()
      })
      root.append(title, body)
      built.set(group.id, { root, title, buttons })
      return root
    }))
    widths = null
  }

  /** What the table says now, onto the buttons already there. */
  function patch(next: CommandGroup[]): void {
    for (const group of next) {
      for (const command of group.commands) {
        const button = built.get(group.id)?.buttons.get(command.id)
        if (button === undefined) continue
        const wired = host.wired(command.action)
        button.disabled = !command.enabled || !wired
        const label = shown(command.label)
        // a button whose glyph follows its state (the aperçu's door becomes a cross)
        if (button.dataset.icon !== command.icon) {
          button.querySelector('svg')?.replaceWith(icon(command.icon))
          button.dataset.icon = command.icon
        }
        const why = !command.enabled ? command.reason : !wired ? 'Not available yet' : undefined
        const tip = why !== undefined ? `${label} — ${t(why)}` : command.binding !== null ? `${label} (${command.binding})` : label
        button.title = tip
        // a label that tells the state it is in (the orientation) is rewritten in place
        const labelNode = button.querySelector('.picasso-cmd-label')
        if (labelNode !== null && labelNode.textContent !== label) labelNode.textContent = label
        // a toggle says whether it is on, to the eye (the stylesheet) and to a reader of the page
        if (command.pressed !== undefined) {
          button.setAttribute('aria-pressed', String(command.pressed))
          button.classList.toggle('picasso-cmd-on', command.pressed)
        }
        button.setAttribute('aria-label', tip)
      }
    }
  }

  /** Measure what each group takes open and folded: laid out once, here, with
   *  every group at its natural width, and never worked out from the text. */
  function measure(): void {
    const natural = {} as Record<GroupId, number>
    const folded = {} as Record<GroupId, number>
    for (const [id, { root }] of built) {
      root.classList.remove('picasso-group-folded')
      natural[id] = root.getBoundingClientRect().width
      root.classList.add('picasso-group-folded')
      folded[id] = root.getBoundingClientRect().width
      root.classList.remove('picasso-group-folded')
    }
    widths = { natural, folded }
  }

  /** A group that opens or folds slides to its new width rather than jumping:
   *  the width it had to the one it has, its content clipped on the way. Only
   *  a look — the row's arithmetic has already used the final widths. */
  function slide(root: HTMLElement, from: number): void {
    const to = root.getBoundingClientRect().width
    if (from === to || typeof root.animate !== 'function') return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    root.classList.add('picasso-group-sliding')
    root.animate([{ width: `${from}px` }, { width: `${to}px` }], { duration: 180, easing: 'ease-out' })
      .addEventListener('finish', () => root.classList.remove('picasso-group-sliding'))
  }

  /** Fold what the row's width calls for. */
  function fit(animate = true): void {
    if (!node.isConnected || node.clientWidth === 0 || groups.length === 0) return
    if (widths === null) measure()
    if (widths === null) return
    const result = foldRow({
      groups: groups.map((g) => g.id), available: node.clientWidth, natural: widths.natural, folded: widths.folded, use, forced,
    })
    for (const { id, folded } of result) {
      const one = built.get(id)
      if (one === undefined) continue
      const was = one.root.classList.contains('picasso-group-folded')
      const from = one.root.getBoundingClientRect().width
      one.root.classList.toggle('picasso-group-folded', folded)
      if (was !== folded && animate) slide(one.root, from)
      one.title.setAttribute('aria-expanded', String(!folded))
    }
  }

  new ResizeObserver(() => { fit() }).observe(node)

  function update(): void {
    const next = commandGroups(host.state())
    const shape = next.map((g) => `${g.id}:${g.commands.map((c) => c.id).join()}`).join('|')
    groups = next
    if (shape !== signature) { signature = shape; build(next) }
    patch(next)
    fit(false)
  }

  return {
    node,
    update,
    relabel() {
      node.setAttribute('aria-label', t('Ribbon'))
      // an empty signature is "nothing is built": the next update builds
      signature = ''
      update()
    },
  }
}
