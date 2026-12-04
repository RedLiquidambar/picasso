// SPDX-License-Identifier: MIT
// The one place where the app speaks: a floating area at the top right of the
// window, outside the board and so never repainted with it. Newest message
// nearest the corner. A transient one is a polite `role="status"` that fades
// after five seconds; a persistent one is a `role="alert"` with a ✕, and stays
// until it is dismissed. Neither takes focus from the board.
//
// It does NOT replace the activity card's ring-and-shake — attached to the
// field that refused, which a corner message cannot be — nor the board's
// out-of-bounds notice, which is part of the document view.

import { t } from '../i18n.ts'
import { TRANSIENT_MS } from '../messages.ts'
import type { Message } from '../messages.ts'
import { el } from './dom.ts'

/** How long the fade itself lasts, which the stylesheet's transition matches. */
const FADE_MS = 300

/**
 * Something a message offers to do: one button beside its text.
 *
 * Not part of `Message`, deliberately. A message is plain data the pure side
 * words and tests; a function is neither, and putting one in that type would
 * make every message factory a place where behaviour can hide. So the words
 * come from the pure side and the doing from the call site, which is the only
 * place that knows what « Update » means today.
 */
export interface MessageAction {
  /** English source string; worded here. */
  label: string
  run: () => void
}

export interface Messages {
  node: HTMLElement
  /** Say it. The returned function takes the message away again, for one
   *  whose cause has gone. `actions` are offered as buttons beside the text,
   *  before the links the message itself carries. */
  say(message: Message, actions?: readonly MessageAction[]): () => void
}

export function createMessages(): Messages {
  const node = el('div', 'picasso-messages')

  function say(message: Message, actions: readonly MessageAction[] = []): () => void {
    const text = t(message.key, message.params ?? {})
    const item = el('div', `picasso-message ${message.persistent ? 'picasso-message-persistent' : 'picasso-message-transient'}`)
    item.setAttribute('role', message.persistent ? 'alert' : 'status')
    const body = el('div', 'picasso-message-body')
    body.append(el('span', 'picasso-message-text', text))
    if (message.details !== undefined && message.details.length > 0) {
      const list = el('ul', 'picasso-message-details')
      for (const line of message.details) list.append(el('li', '', line))
      body.append(list)
    }
    // What the message offers: things to do first, then pages to open. A row
    // of its own under the text, so a long sentence never pushes a button off
    // the area's edge. An action's button CLOSES the message, because a
    // message offering something is answered once.
    const links = message.links ?? []
    if (actions.length > 0 || links.length > 0) {
      const row = el('div', 'picasso-message-actions')
      for (const action of actions) {
        const button = el('button', 'picasso-message-action', t(action.label)) as HTMLButtonElement
        button.type = 'button'
        button.addEventListener('click', () => { item.remove(); action.run() })
        row.append(button)
      }
      for (const link of links) {
        const anchor = el('a', 'picasso-message-link', t(link.label)) as HTMLAnchorElement
        anchor.href = link.href
        anchor.target = '_blank'
        // the page we open must not be able to reach back into this file, and
        // must not be told where it came from (docs/security.md)
        anchor.rel = 'noopener noreferrer'
        row.append(anchor)
      }
      body.append(row)
    }
    item.append(body)
    if (message.persistent) {
      const close = el('button', 'picasso-message-close picasso-iconbtn', '✕') as HTMLButtonElement
      close.type = 'button'
      close.ariaLabel = t('Dismiss')
      close.addEventListener('click', () => { item.remove() })
      item.append(close)
    } else {
      setTimeout(() => {
        item.classList.add('picasso-message-fading')
        setTimeout(() => { item.remove() }, FADE_MS)
      }, TRANSIENT_MS)
    }
    // newest nearest the corner
    node.prepend(item)
    return () => { item.remove() }
  }

  return { node, say }
}
