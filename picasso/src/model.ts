// SPDX-License-Identifier: MIT
// The picasso/planning document model — pure functions on plain data.
// No DOM, no storage, no kernel imports: every consumer (grid renderer,
// editor, phone mode, PDF export, sync binding) reads and writes through
// this one layer. Schema: docs/format.md; invariants: docs/PLATFORM.md §3.
//
// The public face of the model: everything is imported from here, never
// from src/model/ directly. The pieces live apart only so each stays small
// enough to read — types, mutations, the seed of a new planning, header
// fields, numbering, validation, the view block, calendar dates.

export * from './model/types.ts'
export * from './model/mutations.ts'
export { copyPlanningFrom, newPlanningFrom, withoutCollab } from './model/seed.ts'
export type { CarryOver, NewPlanning, PlanningCopy } from './model/seed.ts'
export { isAnnotation, placedItem } from './model/placed.ts'
export type { Placed } from './model/placed.ts'
export {
  FIELD_TYPES, addHeaderField, headerFieldValueCount, moveHeaderField, removeHeaderField, renameHeaderField,
  setHeaderFieldType,
  setDayFieldValue, setPlanningFieldValue, setTrackFieldValue,
} from './model/fields.ts'
export type { DayField, FieldScope, FieldType, PlanningField, TrackField } from './model/fields.ts'
export * from './model/numbering.ts'
export * from './model/validate.ts'
export { upgradePlanning } from './model/upgrade.ts'
export * from './model/view.ts'
export * from './model/paper.ts'
export * from './model/print.ts'
export * from './model/annexe.ts'
export { calendarParts, isCalendarDate } from './model/dates.ts'
export type { CalendarParts } from './model/dates.ts'
