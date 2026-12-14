// SPDX-License-Identifier: MIT
// The order that breaks a tie between two activities (or annotations) that the
// clock cannot tell apart — never the array's order, which two replicas of one
// planning may not share (sync, ticket 02; DECISIONS.md 2026-12-15, 437).
//
// Content first, because that is what a person alone would call « natural »
// — « Atelier » before « Veillée » at the same hour — and the identifier only
// when everything else is equal, so the answer is total and identical on every
// replica. The creation order is no longer known: a tie between two
// activities with the same hours and the same name is settled by identifier,
// which is arbitrary but stable.

const text = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)

/** Total order on identifiers. */
export const compareId = (a: { id: string }, b: { id: string }): number => text(a.id, b.id)

/** Ties between activities: name, Category, then identifier. */
export const compareActivity = (
  a: { id: string; label: string; categoryId?: string },
  b: { id: string; label: string; categoryId?: string },
): number => text(a.label, b.label) || text(a.categoryId ?? '', b.categoryId ?? '') || compareId(a, b)

/** Ties between annotations: text, then identifier. */
export const compareAnnotation = (a: { id: string; text: string }, b: { id: string; text: string }): number =>
  text(a.text, b.text) || compareId(a, b)

/** A copy of `list` in `compare` order. */
export const sortedBy = <T>(list: readonly T[], compare: (a: T, b: T) => number): T[] => [...list].sort(compare)
