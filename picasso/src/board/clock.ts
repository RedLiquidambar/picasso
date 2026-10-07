// SPDX-License-Identifier: MIT
// The time axis's two conversions, in one place.
//
// `layoutBoard` answers in minutes, the editor computes in minutes, and the
// document stores "HH:MM" — so something has to cross between them, and it
// must be the SAME something everywhere: a second copy that rounded or
// padded differently would put an activity one minute off the line the
// board drew for it. Pure and DOM-free, like everything beside it.

import type { TimeOfDay } from '../model.ts'

/** Minutes from midnight. The model validates the "HH:MM" shape, so this
 *  never meets anything else — and 24:00, which it reads as 1440. */
export function minutesOf(time: TimeOfDay): number {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

/** The other way. Whole minutes only: a time of day has no fractions, and
 *  a scale that produced one would print "09:0.5". */
export function timeOf(minutes: number): TimeOfDay {
  const pad = (n: number) => String(n).padStart(2, '0')
  const whole = Math.floor(minutes)
  return `${pad(Math.floor(whole / 60))}:${pad(whole % 60)}`
}
