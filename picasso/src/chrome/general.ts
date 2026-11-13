// SPDX-License-Identifier: MIT
// Général's four small dialogs — the camp's own numbers (ruban slice, ticket
// 06): the start date, the hours, the number of days, and the planning's
// fields. Each is a renderer over the store: it asks the model what a choice
// would do (`hoursProblem`, `dayActivityCount`, `fieldValueCount`) and never
// answers that itself, so the count a leader reads while typing is the one the
// refusal would give.
//
// The date and the hours are typed and applied on OK, as one undo entry. The
// days and the fields are lists of verbs, each written at once as its own
// entry, so the dialog follows the document and stays open.

import { dateOfDay, hoursProblem } from '../model.ts'
import type { FieldType, PlanningDoc } from '../model.ts'
import { t } from '../i18n.ts'
import { hoursRefusal } from '../messages.ts'
import type { Message } from '../messages.ts'
import type { EditorStore } from '../store.ts'
import { el } from './dom.ts'
import type { Dialogs } from './dialogs.ts'

export interface GeneralHost {
  store: EditorStore
  dialogs: Dialogs
  say(message: Message): void
  /** The band's own verbs, kept in one place: the ruban mirrors them. */
  addDay(at: 'start' | 'end'): void
  removeDay(at: 'start' | 'end'): void
  /** The dialog that declares a planning field. */
  declareField(): void
}

export interface General {
  startDate(): void
  hours(): void
  days(): void
  planningFields(): void
}

const button = (text: string, type: 'button' | 'submit' = 'button'): HTMLButtonElement => {
  const b = document.createElement('button')
  b.type = type
  b.textContent = text
  return b
}

const field = (label: string, input: HTMLElement): HTMLElement => {
  const row = el('label', 'picasso-general-field', label)
  row.append(input)
  return row
}

/** A date as a leader reads it, from "YYYY-MM-DD". */
function readable(date: string): string {
  const at = new Date(`${date}T12:00:00`)
  return Number.isNaN(at.getTime()) ? date : at.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })
}

/** "Day 3 (Fri 10 July)", or just "Day 3" in a planning with no dates. */
function dayName(doc: PlanningDoc, at: 'start' | 'end'): string {
  const index = at === 'start' ? 0 : doc.days.length - 1
  const date = dateOfDay(doc, doc.days[index].id)
  const name = t('Day {n}', { n: String(index + 1) })
  return date === null ? name : `${name} (${readable(date)})`
}

/** Half an hour: what the arrows of a time step by. */
const SPIN_STEP = 30

/** Minutes from midnight of a typed "H:MM", "HH:MM", "HHMM" or "H.MM", or null
 *  when it is not a time of one day (24:00 is the day's end). */
function parseTime(text: string): number | null {
  const m = /^(\d{1,2})\s*[:h.]?\s*(\d{2})$/.exec(text.trim())
  if (m === null) return null
  const minutes = Number(m[1]) * 60 + Number(m[2])
  return Number(m[2]) < 60 && minutes <= 24 * 60 ? minutes : null
}

const formatTime = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

/** A time field with two small arrows (and ↑ ↓) stepping by half an hour. It
 *  holds "HH:MM", and says nothing until what is typed is a time. */
function spinner(initial: string, onChange: () => void): { node: HTMLElement; input: HTMLInputElement; value(): string } {
  const node = el('div', 'picasso-spin')
  const input = document.createElement('input')
  input.type = 'text'
  input.inputMode = 'numeric'
  input.autocomplete = 'off'
  input.value = initial
  const step = (by: 1 | -1): void => {
    const now = parseTime(input.value) ?? 0
    // from a time off the half hours, the arrow goes to the next one
    const next = by > 0 ? (Math.floor(now / SPIN_STEP) + 1) * SPIN_STEP : (Math.ceil(now / SPIN_STEP) - 1) * SPIN_STEP
    input.value = formatTime(Math.max(0, Math.min(24 * 60, next)))
    node.classList.remove('picasso-spin-bad')
    onChange()
  }
  const arrow = (glyph: string, by: 1 | -1, label: string): HTMLButtonElement => {
    const b = button(glyph)
    b.tabIndex = -1
    b.title = b.ariaLabel = label
    // a press must not take the focus out of the field
    b.addEventListener('mousedown', (event) => { event.preventDefault() })
    b.addEventListener('click', () => { step(by) })
    return b
  }
  const arrows = el('div', 'picasso-spin-arrows')
  arrows.append(arrow('▲', 1, t('30 minutes later')), arrow('▼', -1, t('30 minutes earlier')))
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') { event.preventDefault(); step(event.key === 'ArrowUp' ? 1 : -1) }
  })
  input.addEventListener('input', () => { node.classList.remove('picasso-spin-bad'); onChange() })
  // what was typed is written back in full once the hand leaves the field
  input.addEventListener('blur', () => {
    const at = parseTime(input.value)
    if (at === null) node.classList.toggle('picasso-spin-bad', input.value.trim() !== '')
    else input.value = formatTime(at)
    onChange()
  })
  node.append(input, arrows)
  const value = (): string => { const at = parseTime(input.value); return at === null ? '' : formatTime(at) }
  return { node, input, value }
}

export function createGeneral(host: GeneralHost): General {
  const { store, dialogs } = host

  /** A dialog that follows the store until it closes. */
  function following(dialog: HTMLDialogElement, refresh: () => void): void {
    const stop = store.subscribe(refresh)
    dialog.addEventListener('close', stop)
  }

  function startDate(): void {
    if (store.mode !== 'edit') return
    const dialog = dialogs.newDialog('picasso-general-dialog')
    const input = document.createElement('input')
    input.type = 'date'
    input.value = store.doc.startDate ?? ''
    const hint = el('p', 'picasso-general-hint')
    const says = (): void => {
      hint.textContent = input.value === ''
        ? t('No date: the days read “Day 1”, “Day 2”…')
        : t('The first day is {date}; every other day follows from it.', { date: readable(input.value) })
    }
    says()
    input.addEventListener('input', says)
    const clear = button(t('Clear the date'))
    clear.addEventListener('click', () => { input.value = ''; says() })
    const cancel = button(t('Cancel'))
    cancel.addEventListener('click', () => { dialog.close() })
    const ok = button(t('OK'), 'submit')
    const actions = el('div', 'picasso-dialog-actions')
    actions.append(clear, cancel, ok)
    const form = document.createElement('form')
    form.method = 'dialog'
    form.append(el('h2', 'picasso-dialog-title', t('Start date')), field(t('First day'), input), hint, actions)
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      store.setStartDate(input.value === '' ? null : input.value)
      dialog.close()
    })
    dialog.append(form)
    dialogs.showDialog(dialog)
    input.focus()
  }

  function hours(): void {
    if (store.mode !== 'edit') return
    const { startTime, endTime } = store.doc.grid
    const dialog = dialogs.newDialog('picasso-general-dialog')
    let says = (): void => {}
    const from = spinner(startTime, () => { says() })
    const to = spinner(endTime, () => { says() })
    const hint = el('p', 'picasso-general-hint')
    /** What the model would say about these hours, said while typing. */
    says = (): void => {
      if (from.value() === '' || to.value() === '') { hint.textContent = ''; return }
      const problem = hoursProblem(store.doc, from.value(), to.value())
      hint.classList.toggle('picasso-general-hint-bad', problem !== null)
      hint.textContent = problem === null ? ''
        : problem.kind === 'outside'
          ? problem.n === 1 ? t('1 activity would fall outside the grid.') : t('{n} activities would fall outside the grid.', { n: String(problem.n) })
          : t(hoursRefusal(problem).key)
    }
    says()
    const cancel = button(t('Cancel'))
    cancel.addEventListener('click', () => { dialog.close() })
    const ok = button(t('OK'), 'submit')
    const actions = el('div', 'picasso-dialog-actions')
    actions.append(cancel, ok)
    const form = document.createElement('form')
    form.method = 'dialog'
    const row = el('div', 'picasso-general-row')
    row.append(field(t('From'), from.node), field(t('To'), to.node))
    form.append(el('h2', 'picasso-dialog-title', t('Hours')), row, hint, actions)
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      if (from.value() === '' || to.value() === '') { host.say(hoursRefusal({ kind: 'format' })); return }
      const problem = store.setHours(from.value(), to.value())
      // refused: said in the message area, and the dialog stays for a second try
      if (problem !== null) { host.say(hoursRefusal(problem)); return }
      dialog.close()
    })
    dialog.append(form)
    dialogs.showDialog(dialog)
    from.input.focus()
    from.input.select()
  }

  function days(): void {
    if (store.mode !== 'edit') return
    const dialog = dialogs.newDialog('picasso-general-dialog')
    const title = el('h2', 'picasso-dialog-title')
    const list = el('div', 'picasso-general-days')
    const close = button(t('Close'))
    close.addEventListener('click', () => { dialog.close() })
    const actions = el('div', 'picasso-dialog-actions')
    actions.append(close)
    dialog.append(title, list, actions)
    const paint = (): void => {
      const n = store.doc.days.length
      title.textContent = n === 1 ? t('1 day') : t('{n} days', { n: String(n) })
      list.replaceChildren(...(['start', 'end'] as const).map((at) => {
        const row = el('div', 'picasso-general-day')
        row.append(el('span', 'picasso-general-day-name', at === 'start' ? t('At the beginning') : t('At the end')))
        const add = button('+')
        add.title = add.ariaLabel = at === 'start' ? t('Add a day at the beginning') : t('Add a day at the end')
        add.addEventListener('click', () => { host.addDay(at) })
        const held = store.dayActivityCount(at)
        const remove = button('−')
        remove.disabled = n === 1
        // the minus says which Day goes and how many activities go with it
        remove.title = remove.ariaLabel = held === 0
          ? t('Remove {day}', { day: dayName(store.doc, at) })
          : held === 1 ? t('Remove {day}, and its 1 activity', { day: dayName(store.doc, at) })
          : t('Remove {day}, and its {n} activities', { day: dayName(store.doc, at), n: String(held) })
        remove.addEventListener('click', () => { host.removeDay(at) })
        row.append(remove, add, el('span', 'picasso-general-day-which', dayName(store.doc, at)))
        return row
      }))
    }
    paint()
    following(dialog, paint)
    dialogs.showDialog(dialog)
  }

  function planningFields(): void {
    if (store.mode !== 'edit') return
    const dialog = dialogs.newDialog('picasso-general-dialog picasso-general-fields')
    const list = el('div', 'picasso-general-fieldlist')
    const add = button(t('Add a field…'))
    add.addEventListener('click', () => { host.declareField() })
    const close = button(t('Close'))
    close.addEventListener('click', () => { dialog.close() })
    const actions = el('div', 'picasso-dialog-actions')
    actions.append(add, close)
    dialog.append(el('h2', 'picasso-dialog-title', t('Planning fields')),
      el('p', 'picasso-general-hint', t('Their values are typed in the “About this camp” block.')), list, actions)
    const types: [FieldType, string][] = [['text', t('Free text')], ['responsible', t('A responsible')], ['team', t('A team')]]
    /** What the rows are built from: a rename alone changes none of it, so the
     *  rows are kept — rebuilding them on the blur that wrote the rename would
     *  replace the very button the pointer is pressing. */
    let built = ''
    const names = new Map<string, HTMLInputElement>()
    const paint = (): void => {
      const fields = store.doc.planningFields
      const shape = JSON.stringify(fields.map((f) => [f.id, f.type]))
      if (shape === built) {
        // names may have changed elsewhere (an undo): the field in hand keeps its text
        for (const f of fields) {
          const input = names.get(f.id)
          if (input !== undefined && document.activeElement !== input) input.value = f.name
        }
        return
      }
      built = shape
      names.clear()
      if (fields.length === 0) { list.replaceChildren(el('p', 'picasso-general-hint', t('No field yet.'))); return }
      list.replaceChildren(...fields.map((f) => {
        const row = el('div', 'picasso-general-fieldrow')
        const name = document.createElement('input')
        name.type = 'text'
        name.value = f.name
        name.ariaLabel = t('Name of the field')
        names.set(f.id, name)
        // written when the hand leaves it, as one entry; an emptied name is put back
        name.addEventListener('change', () => { if (!store.renameField(f.id, name.value)) name.value = store.doc.planningFields.find((g) => g.id === f.id)?.name ?? name.value })
        const kind = document.createElement('select')
        kind.ariaLabel = t('Kind of value')
        for (const [value, label] of types) {
          const option = document.createElement('option')
          option.value = value
          option.textContent = label
          option.selected = f.type === value
          kind.append(option)
        }
        kind.addEventListener('change', () => {
          const next = kind.value as FieldType
          const n = store.fieldValueCount(f.id)
          // nothing to lose, nothing to ask
          if (n === 0) { store.retypeField(f.id, next); return }
          kind.value = f.type
          dialogs.ask(t('Change the type?'), n === 1 ? t('This change will delete 1 value.') : t('This change will delete {n} values.', { n: String(n) }),
            t('Change'), () => { store.retypeField(f.id, next) })
        })
        const up = button('▲')
        up.title = up.ariaLabel = t('Move up')
        up.disabled = fields[0].id === f.id
        up.addEventListener('click', () => { store.moveField(f.id, -1) })
        const down = button('▼')
        down.title = down.ariaLabel = t('Move down')
        down.disabled = fields[fields.length - 1].id === f.id
        down.addEventListener('click', () => { store.moveField(f.id, 1) })
        const remove = button('✕')
        remove.title = remove.ariaLabel = t('Remove')
        remove.addEventListener('click', () => {
          dialogs.ask(t('Delete the row “{name}”?', { name: f.name }), '', t('Delete'), () => { store.removeField(f.id) })
        })
        row.append(name, kind, up, down, remove)
        return row
      }))
    }
    paint()
    following(dialog, paint)
    dialogs.showDialog(dialog)
  }

  return { startDate, hours, days, planningFields }
}
