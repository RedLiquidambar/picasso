// SPDX-License-Identifier: MIT
// Picasso's i18n facade.
//
// The kernel's engine is deliberately NOT imported directly anywhere else
// (kernel/src/i18n.ts says so in its own header): this module is what
// guarantees the catalogs are registered before the first t() call, by doing
// it as an import side effect. Import t from here, never from the kernel —
// a module-scope t() somewhere else would otherwise resolve against an empty
// registry and silently fall back to English.

import { locale, localeChoices, registerI18n, setLocale, t } from '../../kernel/src/i18n.ts'
import { FR } from './locale-fr.ts'
import { ENGLISH_NAMES } from './board/layout.ts'
import type { DateNames } from './board/layout.ts'

// The languages this file speaks. English costs nothing — the keys ARE the
// English sentences — so it is a choice without a catalogue. German and
// Italian will be two more entries and two more catalogues, and no code
// (notes 400, 401).
registerI18n({
  catalogs: { fr: FR },
  choices: [{ code: 'en', label: 'English' }, { code: 'fr', label: 'Français' }],
})

export { t }
// What the picker in À propos is built from: the engine's own list, the
// locale it resolved for this reader, and the per-machine override. The
// override is `picasso-lang` in this browser's storage and goes nowhere
// near the document (docs/PLATFORM.md §3).
export { locale, localeChoices, setLocale }

/** The words the Board spells dates with, in the reader's language. The
 *  date FORMAT is the document's; only the words are the reader's. */
export function dateNames(): DateNames {
  return {
    // the English names ARE the catalog keys
    weekdays: ENGLISH_NAMES.weekdays.map((d) => t(d)),
    months: ENGLISH_NAMES.months.map((m) => t(m)),
    day: (n) => t('Day {n}', { n }),
  }
}
