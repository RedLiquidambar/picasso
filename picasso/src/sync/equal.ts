// SPDX-License-Identifier: MIT
// Value helpers the wire shares: a deep copy, and equality as data whatever
// the order the keys were written in.

export const clone = <T>(v: T): T => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T))

/** Canonical JSON: object keys sorted. */
export const canonical = (v: unknown): string =>
  JSON.stringify(v, (_key, value: unknown) =>
    typeof value === 'object' && value !== null && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0)))
      : value)

/** Equal as data. */
export const same = (a: unknown, b: unknown): boolean => canonical(a) === canonical(b)
