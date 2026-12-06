// SPDX-License-Identifier: MIT
// What « Nouveau picasso… » asks, and what the answer makes of it (notes 409,
// 410). The dialog's DOM and the file picker are in `chrome/new-planning.ts`;
// everything here is plain data and arithmetic, so the defaults a leader
// finds in the form and the refusals they get while typing are testable
// without a browser.
//
// The same shape serves « Éditer une copie… » (ticket 04): a form is a
// heading, three fields — one of which a copy does not ask — and a list of
// boxes, so the second door passes its own defaults and its own single box
// (« vider les activités ») to the very same dialog.

import { copyTitle } from './gate.ts'
import { copyPlanningFrom, isCalendarDate, newPlanningFrom } from './model.ts'
import type { CarryOver, PlanningDoc } from './model.ts'

/** A box of the form. The five carry-over flags of `newPlanningFrom`, and
 *  the copy's own one, which takes something away instead of bringing it. */
export type SeedBoxId = keyof CarryOver | 'clear-activities'

/** One checkbox: what it carries, the English source string beside it, and
 *  whether it starts ticked. */
export interface SeedBox {
  id: SeedBoxId
  label: string
  checked: boolean
}

/** What the dialog starts from. Every string is an English source string the
 *  shell words through `t()` — except `title`, which is document data and is
 *  shown exactly as given. */
export interface SeedForm {
  heading: string
  /** The button that goes on to the file picker. */
  confirm: string
  title: string
  /** '' = no date, which is how a new planning starts (story 6). */
  startDate: string
  /** null = this dialog does not ask: a copy keeps the Days it has. */
  dayCount: number | null
  /** Said above the boxes, or absent for a form whose box stands alone. */
  boxesLabel?: string
  boxes: readonly SeedBox[]
}

/** The answer, read off the form. */
export interface SeedChoice {
  title: string
  /** null = the planning's Days have no dates. */
  startDate: string | null
  dayCount: number | null
  ticked: readonly SeedBoxId[]
}

/** Which field a refusal is about, so the dialog can put the cursor in it. */
export type SeedField = 'title' | 'startDate' | 'dayCount'

/** What was typed, as text: exactly what the three inputs hold. */
export interface SeedTyped {
  title: string
  startDate: string
  /** null when the form does not ask for one. */
  dayCount: string | null
}

/**
 * The five parts a « nouveau picasso » can bring over, in the order the
 * dialog lists them — the order of the carry-over table (notes 410) — and
 * **unchecked**, because « nouveau » means new unless asked (story 9).
 */
export const CARRY_BOXES: readonly SeedBox[] = [
  { id: 'categories', label: 'Categories', checked: false },
  { id: 'responsibles', label: 'Responsibles', checked: false },
  { id: 'teams', label: 'Teams', checked: false },
  { id: 'fields', label: 'Field definitions', checked: false },
  { id: 'tracks', label: 'Tracks', checked: false },
]

/**
 * The form a leader finds when they ask for a new planning: the title
 * pre-filled with the untitled one and selected (so typing replaces it), no
 * start date, and the Day count of the planning they have open — next year's
 * camp of the same length needs no arithmetic (story 7).
 *
 * `untitled` is resolved by the caller, like `planningFrom`'s: a title is
 * document data and is never run through `t()` once it is in a document.
 * A planning with no Day at all — a hand-written file — still offers one,
 * since that is the smallest planning the dialog will accept.
 */
export function newPlanningForm(source: PlanningDoc, untitled: string): SeedForm {
  return {
    heading: 'New picasso',
    confirm: 'Create…',
    title: untitled,
    startDate: '',
    dayCount: Math.max(1, source.days.length),
    boxesLabel: 'Bring over from this planning',
    boxes: CARRY_BOXES,
  }
}

/**
 * The copy's own box, alone: « éditer une copie » brings EVERYTHING over —
 * that is what makes it a copy — so its one box takes something away instead
 * of carrying something in, and it starts unticked (a copy of last year's
 * camp with its activities is the whole point of the door).
 */
export const CLEAR_BOX: readonly SeedBox[] = [
  { id: 'clear-activities', label: 'Empty the board', checked: false },
]

/**
 * The form a leader finds when they ask to edit a copy. Three deliberate
 * differences from a new planning's, each of them the ticket's own words:
 *
 * - the title arrives **already suffixed** (« Camp 2026 (copie) »), through
 *   the guard's own `copyTitle`, so the two doors that name a copy name it
 *   the same way and a title already ending in the suffix is not suffixed
 *   twice;
 * - the start date arrives **filled with the source's**, so clearing it is a
 *   decision — next year's camp usually moves by a few days, and a date
 *   silently dropped would take every Day's date with it;
 * - there is **no Day count**: a copy keeps the Days it has, and `null` is
 *   how a form says that it does not ask.
 *
 * `suffix` is resolved by the caller, as `newPlanningForm`'s `untitled` is: a
 * title is document data and is never run through `t()` once it is in a file.
 */
export function copyPlanningForm(source: PlanningDoc, suffix: string): SeedForm {
  return {
    heading: 'Edit a copy',
    confirm: 'Create…',
    title: copyTitle(source.title, suffix),
    startDate: source.startDate ?? '',
    dayCount: null,
    boxes: CLEAR_BOX,
  }
}

/** The ticked boxes as `newPlanningFrom` reads them: a flag absent means off,
 *  so nothing is carried that was not asked for. */
export function carryOver(ticked: readonly SeedBoxId[]): CarryOver {
  const keep: CarryOver = {}
  for (const id of ticked) {
    if (id !== 'clear-activities') keep[id] = true
  }
  return keep
}

/**
 * What was typed, read as the planning it would make — or the field that is
 * not one yet, so the dialog can say so and stay open.
 *
 * The rules, all three of them a leader can hit: a title is needed (a
 * planning with no name is not nameable later from the file picker, and the
 * field arrives pre-filled, so an empty one is a deletion), an empty date
 * means « no dates » rather than today, and a Day count is a whole number of
 * at least one — a planning of no Days would show a leader nothing at all.
 */
export function readSeed(typed: SeedTyped, ticked: readonly SeedBoxId[]):
  | { ok: true; choice: SeedChoice }
  | { ok: false; field: SeedField } {
  const title = typed.title.trim()
  if (title === '') return { ok: false, field: 'title' }
  const date = typed.startDate.trim()
  if (date !== '' && !isCalendarDate(date)) return { ok: false, field: 'startDate' }
  let dayCount: number | null = null
  if (typed.dayCount !== null) {
    const asked = Number(typed.dayCount.trim())
    if (!Number.isInteger(asked) || asked < 1) return { ok: false, field: 'dayCount' }
    dayCount = asked
  }
  return { ok: true, choice: { title, startDate: date === '' ? null : date, dayCount, ticked } }
}

/**
 * The new planning itself: the model's own `newPlanningFrom`, handed what the
 * form said. A fresh identity, no `collab`, an empty board — the carry-over
 * table is the model's and is pinned by its own tests (`tests/seed.test.ts`).
 *
 * A choice with no Day count cannot have come from this form; one Day is
 * what such a planning gets, since a planning must have somewhere to plan.
 */
export function newPlanningOf(source: PlanningDoc, choice: SeedChoice): PlanningDoc {
  return newPlanningFrom(source, {
    title: choice.title,
    startDate: choice.startDate,
    dayCount: choice.dayCount ?? 1,
    keep: carryOver(choice.ticked),
  })
}

/**
 * The copy itself: the model's own `copyPlanningFrom`, handed what the form
 * said. Everything comes over — Activities, Annotations, field values, notes
 * — under a new `docId` and with no `collab`, which is what makes the two
 * files two plannings rather than one planning in two places
 * (docs/PLATFORM.md §3).
 *
 * A choice with a Day count cannot have come from this form, and one is not
 * invented here: the copy's Days are the source's.
 */
export function copyPlanningOf(source: PlanningDoc, choice: SeedChoice): PlanningDoc {
  return copyPlanningFrom(source, {
    title: choice.title,
    startDate: choice.startDate,
    clearActivities: choice.ticked.includes('clear-activities'),
  })
}
