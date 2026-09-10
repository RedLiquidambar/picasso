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

registerI18n({
  catalogs: { fr: FR },
  choices: [{ code: 'en', label: 'English' }, { code: 'fr', label: 'Français' }],
})

export { t }
