// SPDX-License-Identifier: MIT
// Picasso's i18n facade.
//
// The kernel's engine is deliberately NOT imported directly anywhere else
// (kernel/src/i18n.ts says so in its own header): this module is what
// guarantees the catalogs are registered before the first t() call, by doing
// it as an import side effect. Import t from here, never from the kernel —
// a module-scope t() somewhere else would otherwise resolve against an empty
// registry and silently fall back to English.

import { registerI18n, t } from '../../kernel/src/i18n.ts'
import { FR } from './locale-fr.ts'
import { ENGLISH_NAMES } from './board/layout.ts'
import type { DateNames } from './board/layout.ts'

registerI18n({
  catalogs: { fr: FR },
  choices: [{ code: 'en', label: 'English' }, { code: 'fr', label: 'Français' }],
})

export { t }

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
