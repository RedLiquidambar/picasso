// SPDX-License-Identifier: MIT
// The one dialog of live collaboration (sync spec, ticket 07): another user has
// opened the same file — do you want to synchronise your changes together?
//
// A renderer. `sync/offering.ts` decides when it is raised, held, updated and
// closed, and what each answer does; this builds the node. It is MODAL and
// cannot be dismissed any other way than by answering (Escape is swallowed):
// a question left open would leave the leader's edits undecided, and it closes
// by itself when the other person leaves.
//
// The same dialog, two texts (story 26): « someone else is here » and, for
// ticket 09, « the room holds the last 24 hours of others' changes ». It is
// shown again with new words when the people change under it — the pseudonym
// the leader has typed is kept.

import { t } from '../i18n.ts'
import type { Offer } from '../sync/offer.ts'
import { capPseudonym, cleanPseudonym } from '../sync/pseudonym.ts'
import type { OfferAnswers, OfferUi } from '../sync/offering.ts'
import { el, shake } from './dom.ts'
import type { Dialogs } from './dialogs.ts'

/** « 14 h 02 »: the time of day as a leader reads it. */
function clock(epoch: number): string {
  const date = new Date(epoch)
  return `${date.getHours()} h ${String(date.getMinutes()).padStart(2, '0')}`
}

/** The lines the offer says about who is here — pure, so the words are stable. */
export function offerLines(offer: Offer): string[] {
  if (offer.kind === 'journal') {
    return [t('A picasso with the same identity was edited by others in the last 24 hours, and your version does not match. Download their changes?')]
  }
  const lines: string[] = []
  lines.push(offer.named.length + offer.unnamed > 1
    ? t('Other users have opened the same file. Do you want to synchronise your changes together?')
    : t('Another user has opened the same file. Do you want to synchronise your changes together?'))
  for (const person of offer.named) lines.push(t('{name}, opened at {time}', { name: person.name, time: clock(person.openedAt) }))
  if (offer.named.length > 0 && offer.unnamed > 0) lines.push(t('and {n} other(s) who have not chosen a name yet', { n: String(offer.unnamed) }))
  return lines
}

export function createOfferDialog(dialogs: Pick<Dialogs, 'newDialog' | 'showDialog'>): OfferUi {
  let dialog: HTMLDialogElement | null = null
  let words: HTMLElement | null = null
  let field: HTMLInputElement | null = null
  let answers: OfferAnswers | null = null

  function build(prefill: string): HTMLDialogElement {
    const node = dialogs.newDialog('picasso-sync-dialog')
    node.append(el('h2', 'picasso-dialog-title', t('Work together on this picasso?')))
    words = el('div', 'picasso-sync-words')
    node.append(words)

    const form = document.createElement('form')
    form.method = 'dialog'
    field = document.createElement('input')
    field.type = 'text'
    field.autocomplete = 'off'
    field.className = 'picasso-field-input'
    field.value = prefill
    // no `maxlength` (it counts UTF-16 units, the cap counts graphemes): what is
    // typed is capped and cleaned of the invisible at each input — never during
    // an IME composition — and fully cleaned on leaving the field
    field.addEventListener('input', (event) => {
      if ((event as InputEvent).isComposing || field === null) return
      const capped = capPseudonym(field.value)
      if (capped !== field.value) field.value = capped
    })
    field.addEventListener('compositionend', () => { if (field) field.value = capPseudonym(field.value) })
    field.addEventListener('blur', () => { if (field) field.value = cleanPseudonym(field.value) })
    const label = el('label', 'picasso-sync-name', t('Your pseudonym — shown to the others'))
    label.append(field)
    const note = el('p', 'picasso-dialog-text picasso-sync-note',
      t('Kept on this computer, never in the file. If you say yes, you take the others’ version and yours goes to the history.'))

    const decline = document.createElement('button')
    decline.type = 'button'
    decline.textContent = t('No, make this document a copy')
    const accept = document.createElement('button')
    accept.type = 'submit'
    accept.textContent = t('Yes, synchronise')
    const actions = el('div', 'picasso-dialog-actions')
    actions.append(decline, accept)
    form.append(label, note, actions)
    node.append(form)

    decline.addEventListener('click', () => { answers?.decline() })
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      if (answers?.accept(field?.value ?? '') === false) { if (field) { shake(field); field.focus() } }
    })
    // the only ways out are the two buttons
    node.addEventListener('cancel', (event) => { event.preventDefault() })
    node.addEventListener('close', () => {
      // closed by someone else than `close()` below (the browser may, on a
      // second Escape): not an answer — the question is put back
      if (dialog !== node) return
      const gone = answers
      dialog = null; words = null; field = null; answers = null
      gone?.dismissed()
    })
    return node
  }

  function fill(offer: Offer): void {
    if (words === null) return
    words.replaceChildren(...offerLines(offer).map((line, i) => el('p', i === 0 ? 'picasso-dialog-text' : 'picasso-sync-person', line)))
  }

  return {
    show(offer, next, pseudonym) {
      answers = next
      if (dialog === null) {
        dialog = build(pseudonym)
        fill(offer)
        dialogs.showDialog(dialog)
        field?.focus()
        field?.select()
      } else {
        fill(offer)
      }
    },
    close() {
      const node = dialog
      dialog = null
      words = null
      field = null
      answers = null
      if (node?.open === true) node.close()
      else node?.remove()
    },
  }
}
