// SPDX-License-Identifier: MIT
// « Nouveau picasso… », from the click to the window being another planning
// (notes 409, 412, 415; spec stories 1–17).
//
// The flow, in order, and it is the whole of what this module does:
//
//   1. unsaved work? → Enregistrer / Continuer sans enregistrer / Annuler,
//      and nothing at all when the planning is clean (stories 2, 3);
//   2. one dialog — title, start date, Day count, the boxes (`new-planning.ts`
//      holds its defaults and its refusals);
//   3. the file picker, the file written, its handle kept;
//   4. the aperçu closed, the gate told, and THIS WINDOW becomes the new
//      planning: clean, in Édition, no identity question about a document it
//      minted thirty seconds ago (stories 13–15).
//
// Cancelling at any of those steps changes nothing at all — no file, no
// identity, no mode, and not even the dirty state. Nothing is written before
// the picker, so there is nothing to undo.
//
// `start()` takes the form and the function that builds the planning, so
// « Éditer une copie… » (ticket 04) is this same flow with other defaults,
// another box and `copyPlanningFrom` — the dirty question, the aperçu rule,
// the picker and the switch are written once.

import { t } from '../i18n.ts'
import { noSavePickerMessage, saveFailure } from '../messages.ts'
import type { Message } from '../messages.ts'
import { newPlanningForm, newPlanningOf, readSeed } from '../new-planning.ts'
import type { SeedBoxId, SeedChoice, SeedField, SeedForm } from '../new-planning.ts'
import { writeNewPlanning } from '../save.ts'
import type { EditorStore } from '../store.ts'
import type { PlanningDoc } from '../model.ts'
import type { Dialogs } from './dialogs.ts'
import { el } from './dom.ts'

/** What the flow needs of the shell. Everything that touches the planning on
 *  screen, the file or the window is the shell's — this module only orders
 *  them. */
export interface NewPlanningHost {
  store: EditorStore
  dialogs: Pick<Dialogs, 'newDialog' | 'showDialog'>
  say(message: Message): void
  /** Put the work away. Resolves when the save is over, whatever it came to:
   *  the flow reads `store.dirty` afterwards to know whether it may go on. */
  save(): Promise<void>
  /** The aperçu, closed before a planning is created (notes 415): the sheets
   *  of the old planning must not stand over the new one. */
  previewing(): boolean
  leavePreview(): void
  /** This window becomes `doc` — in Édition, clean, saying `greeting` once it
   *  is up. The view this flow was built in is gone from that moment. */
  becomes(doc: PlanningDoc, greeting?: Message): void
  /** Remember that this computer edited `docId`, so no identity question is
   *  ever asked about a document this window just minted (story 14). */
  remember(docId: string): void
  /** The untitled planning's name, in the reader's language. */
  untitled(): string
}

/** A door: the form it opens with, and what its answer makes of the planning
 *  on screen. */
export interface SeedPlan {
  form: SeedForm
  build(source: PlanningDoc, choice: SeedChoice): PlanningDoc
}

export interface NewPlanningFlow {
  /** « Nouveau picasso… ». */
  newPlanning(): void
  /** The same flow with another door's form and builder (ticket 04). */
  start(plan: SeedPlan): void
}

/** What the unsaved question came to. */
type Unsaved = 'save' | 'discard' | null

const button = (text: string, type: 'button' | 'submit' = 'button'): HTMLButtonElement => {
  const node = document.createElement('button')
  node.type = type
  node.textContent = text
  return node
}

const field = (label: string, input: HTMLElement): HTMLElement => {
  const row = el('label', 'picasso-general-field', label)
  row.append(input)
  return row
}

export function createNewPlanning(host: NewPlanningHost): NewPlanningFlow {
  const { store } = host
  /** A picker is open, or a file is being written: a second click must not
   *  open a second one. */
  let busy = false

  /**
   * There is unsaved work, and it is about to be replaced by another
   * planning: three ways, and Annuler is one of them (story 2). Closing the
   * dialog any other way is Annuler too.
   */
  function askUnsaved(): Promise<Unsaved> {
    return new Promise((resolve) => {
      let answer: Unsaved = null
      const dialog = host.dialogs.newDialog('picasso-gate-dialog')
      dialog.append(el('h2', 'picasso-dialog-title', t('Save before leaving this planning?')))
      dialog.append(el('p', 'picasso-dialog-text',
        t('This planning has changes that are not in its file. A new planning takes its place on screen.')))
      const cancel = button(t('Cancel'))
      const discard = button(t('Continue without saving'))
      const save = button(t('Save'))
      const actions = el('div', 'picasso-dialog-actions')
      actions.append(cancel, discard, save)
      dialog.append(actions)
      cancel.addEventListener('click', () => { dialog.close() })
      discard.addEventListener('click', () => { answer = 'discard'; dialog.close() })
      save.addEventListener('click', () => { answer = 'save'; dialog.close() })
      dialog.addEventListener('close', () => { resolve(answer) })
      host.dialogs.showDialog(dialog)
      save.focus()
    })
  }

  /**
   * The form. Title first and selected, so typing replaces it (story 5); the
   * date empty, or whatever the form was given; the Day count, unless the
   * form does not ask for one; then the boxes.
   *
   * A refusal says which field it is about and stays open — the same
   * arrangement as Général's dialogs, where the hint under the fields is
   * where the model's answer is read.
   */
  function askForm(asked: SeedForm): Promise<SeedChoice | null> {
    return new Promise((resolve) => {
      let answer: SeedChoice | null = null
      const dialog = host.dialogs.newDialog('picasso-general-dialog picasso-seed-dialog')
      const name = document.createElement('input')
      name.type = 'text'
      name.autocomplete = 'off'
      name.value = asked.title
      const date = document.createElement('input')
      date.type = 'date'
      date.value = asked.startDate
      const clear = button(t('Clear the date'))
      clear.addEventListener('click', () => { date.value = '' })
      const dateRow = el('div', 'picasso-seed-date')
      dateRow.append(date, clear)
      const days = document.createElement('input')
      days.type = 'number'
      days.min = '1'
      days.step = '1'
      days.inputMode = 'numeric'
      days.value = asked.dayCount === null ? '' : String(asked.dayCount)
      const hint = el('p', 'picasso-general-hint')
      const boxes = new Map<SeedBoxId, HTMLInputElement>()
      const list = el('div', 'picasso-seed-boxes')
      for (const box of asked.boxes) {
        const input = document.createElement('input')
        input.type = 'checkbox'
        input.checked = box.checked
        boxes.set(box.id, input)
        const row = el('label', 'picasso-seed-box')
        row.append(input, el('span', '', t(box.label)))
        list.append(row)
      }
      const cancel = button(t('Cancel'))
      cancel.addEventListener('click', () => { dialog.close() })
      const ok = button(t(asked.confirm), 'submit')
      const actions = el('div', 'picasso-dialog-actions')
      actions.append(cancel, ok)
      const form = document.createElement('form')
      form.method = 'dialog'
      form.append(el('h2', 'picasso-dialog-title', t(asked.heading)), field(t('Title'), name), field(t('Start date'), dateRow))
      if (asked.dayCount !== null) form.append(field(t('Number of days'), days))
      if (asked.boxes.length > 0) {
        if (asked.boxesLabel !== undefined) form.append(el('p', 'picasso-seed-legend', t(asked.boxesLabel)))
        form.append(list)
      }
      form.append(hint, actions)
      const refuse = (which: SeedField): void => {
        hint.classList.add('picasso-general-hint-bad')
        hint.textContent = which === 'title' ? t('A planning needs a name.')
          : which === 'startDate' ? t('That is not a date.')
            : t('A planning needs at least one day.')
        // `select()` is only ever asked of the one text field: a date or a
        // number input refuses it in some browsers
        if (which === 'title') { name.focus(); name.select() }
        else if (which === 'startDate') date.focus()
        else days.focus()
      }
      form.addEventListener('submit', (event) => {
        event.preventDefault()
        const ticked = [...boxes].filter(([, input]) => input.checked).map(([id]) => id)
        const read = readSeed({ title: name.value, startDate: date.value, dayCount: asked.dayCount === null ? null : days.value }, ticked)
        if (!read.ok) { refuse(read.field); return }
        answer = read.choice
        dialog.close()
      })
      dialog.append(form)
      // Escape, the ✕ of the window manager, anything: the dialog closed with
      // no answer is Annuler, and the promise says so
      dialog.addEventListener('close', () => { resolve(answer) })
      host.dialogs.showDialog(dialog)
      name.focus()
      name.select()
    })
  }

  /**
   * The file, then the window. Nothing has been changed when this starts and
   * nothing is when the picker is cancelled.
   *
   * The order after the write is deliberate: the aperçu goes first (its
   * sheets belong to the planning that is leaving), the gate is told BEFORE
   * the new planning is mounted (so the question cannot be asked in between),
   * and the message is handed to the window that will be there to say it —
   * the old view's message area leaves the page with the old view.
   */
  async function create(next: PlanningDoc): Promise<void> {
    busy = true
    try {
      const written = await writeNewPlanning(next)
      if (written.outcome === 'cancelled') return
      if (host.previewing()) host.leavePreview()
      host.remember(written.doc.docId)
      host.becomes(written.doc, written.outcome === 'downloaded' ? noSavePickerMessage() : undefined)
    } catch (err) {
      host.say(saveFailure(err))
    } finally {
      busy = false
    }
  }

  async function begin(plan: SeedPlan): Promise<void> {
    if (busy) return
    // what is being typed is written first, as at any other turn away from
    // the board: it is part of the planning this question is about
    store.commitEditor()
    store.commitCell()
    if (store.dirty) {
      const answer = await askUnsaved()
      if (answer === null) return
      // the save may have been cancelled, or the file refused: the work is
      // still not away, so this is not the moment to replace it
      if (answer === 'save') { await host.save(); if (store.dirty) return }
    }
    const choice = await askForm(plan.form)
    if (choice === null) return
    await create(plan.build(store.doc, choice))
  }

  return {
    newPlanning() { void begin({ form: newPlanningForm(store.doc, host.untitled()), build: newPlanningOf }) },
    start(plan) { void begin(plan) },
  }
}
