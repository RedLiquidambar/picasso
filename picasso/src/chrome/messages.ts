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

export interface Messages {
  node: HTMLElement
  /** Say it. The returned function takes the message away again, for one
   *  whose cause has gone. */
  say(message: Message): () => void
}

export function createMessages(): Messages {
  const node = el('div', 'picasso-messages')

  function say(message: Message): () => void {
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
