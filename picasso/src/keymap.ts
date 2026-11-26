// SPDX-License-Identifier: MIT
// The board's keymap, as ONE table the keyboard handler and the shortcut
// sheet both read.
//
// The handler used to be an if-chain in `main.ts` and the sheet a list typed
// beside it: two things to keep equal by hand. Here each row owns both its
// rule — which key presses it answers, and what it asks of the editor — and
// the lines the sheet prints for it, with an example press the tests feed
// back through the rule. Change a rule and its example fails; add a row and
// the sheet has it. A key the app answers to that is not in this table is not
// answered to at all (the card's and the header cells' own keys are another
// context, and do not reach the board's keymap — notes 154).
//
// Pure: a press is plain data (`KeyPress`), what it asks is plain data
// (`KeyIntent`), and the held letters are passed in. `main.ts` turns a
// `KeyboardEvent` into the first and runs the second against the store,
// keeping the one thing only it can know — which intent the store TOOK, so
// the browser's own key is only suppressed when the editor used it.

import type { CommandId } from './commands.ts'
import type { WalkDirection } from './board/navigate.ts'

/** A key press, reduced to what the keymap reads. */
export interface KeyPress {
  /** `KeyboardEvent.key`: `'s'`, `'ArrowUp'`, `'Escape'`… */
  key: string
  ctrl: boolean
  meta: boolean
  alt: boolean
  shift: boolean
  repeat: boolean
  /** Typed into a field, a select or a dialog: text being copied out of one
   *  is not an activity. */
  inText: boolean
  /** The same plus a button, where Enter keeps its own meaning. */
  inControl: boolean
}

/** What a press asks of the editor. The shell runs it; the first intent of a
 *  row's list the store takes wins, so a fallback is just a later entry. */
export type KeyIntent =
  | { kind: 'save' } | { kind: 'undo' } | { kind: 'redo' }
  | { kind: 'cut' } | { kind: 'copy' } | { kind: 'paste' }
  | { kind: 'edit' } | { kind: 'delete' } | { kind: 'create' } | { kind: 'create-note' } | { kind: 'abandon' }
  /** A held letter went down: remembered, until its keyup (notes 42). */
  | { kind: 'hold'; letter: HeldLetter }
  | { kind: 'resize'; edge: 'start' | 'end'; direction: 'up' | 'down' }
  | { kind: 'span'; direction: 'left' | 'right' }
  | { kind: 'move'; direction: WalkDirection }
  | { kind: 'copy-step'; direction: WalkDirection }
  | { kind: 'walk'; direction: WalkDirection; extend: boolean }

/** The letters that are held rather than pressed as a prefix, so a key
 *  repeat keeps moving — and letters rather than modifiers because every
 *  natural modifier-plus-arrow is already taken (notes 40). */
export const HELD_LETTERS = ['c', 'd', 'e'] as const
export type HeldLetter = (typeof HELD_LETTERS)[number]

/** A press and the letters held at the time, as the tests and the sheet's
 *  examples state them: only the key is required. */
export interface Example {
  press: Partial<KeyPress> & Pick<KeyPress, 'key'>
  held?: readonly HeldLetter[]
}

/** One line of the shortcut sheet, with the press that proves it. */
export interface KeyLine {
  label: string
  binding: string
  example: Example
}

export interface KeyRow {
  id: string
  /** The ruban command this key also triggers, if any: the sheet then lists
   *  the line under that command's group, and the command shows the key. */
  command?: CommandId
  lines: readonly KeyLine[]
  /** The intents this press means, or null when it is not this row's. */
  match(p: KeyPress, held: ReadonlySet<string>): KeyIntent[] | null
}

/** A press with every field defaulted, for examples and tests. */
export function keyPress(partial: Example['press']): KeyPress {
  return { ctrl: false, meta: false, alt: false, shift: false, repeat: false, inText: false, inControl: false, ...partial }
}

const chord = (p: KeyPress) => p.ctrl || p.meta
/** No modifier but possibly Shift: Alt+arrow is the browser's Back, ⌘+arrow
 *  likewise on macOS, so none of them is ours. */
const plain = (p: KeyPress) => !chord(p) && !p.alt
const letter = (p: KeyPress) => p.key.toLowerCase()

const DIRECTIONS: Record<string, WalkDirection | undefined> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
}
const arrow = (p: KeyPress) => DIRECTIONS[p.key]

const line = (label: string, binding: string, press: Example['press'], held?: readonly HeldLetter[]): KeyLine =>
  ({ label, binding, example: { press, ...(held === undefined ? {} : { held }) } })

/** The rows, in the order they are tried: the first whose rule matches wins. */
export const KEYMAP: readonly KeyRow[] = [
  {
    // ⌘S / Ctrl+S saves the PLANNING, not the browser's copy of the page. Only
    // the bare chord: ⌘⇧S and ⌥⌘S mean other things in several browsers
    id: 'save', command: 'save',
    lines: [line('Save', 'Ctrl+S', { key: 's', ctrl: true })],
    match: (p) => letter(p) === 's' && chord(p) && !p.alt && !p.shift && !p.repeat ? [{ kind: 'save' }] : null,
  },
  {
    // Escape gives up the gesture in flight — there being nothing written, it
    // puts the activity back by doing nothing at all
    id: 'abandon',
    lines: [line('Give up the gesture', 'Escape', { key: 'Escape' })],
    match: (p) => p.key === 'Escape' ? [{ kind: 'abandon' }] : null,
  },
  {
    id: 'undo',
    lines: [line('Undo', 'Ctrl+Z', { key: 'z', ctrl: true })],
    match: (p) => chord(p) && !p.alt && letter(p) === 'z' && !p.shift ? [{ kind: 'undo' }] : null,
  },
  {
    // two spellings, because the one a reader reaches for depends on which
    // platform taught them. Ctrl+⇧Y is NOT one: it opens Firefox's downloads
    id: 'redo',
    lines: [line('Redo', 'Ctrl+Y', { key: 'y', ctrl: true }), line('Redo', 'Ctrl+Shift+Z', { key: 'z', ctrl: true, shift: true })],
    match: (p) => chord(p) && !p.alt && ((letter(p) === 'z' && p.shift) || (letter(p) === 'y' && !p.shift)) ? [{ kind: 'redo' }] : null,
  },
  {
    // a held key must not cut the Track away or paste a dozen times, and text
    // being copied out of a field is not an activity
    id: 'clipboard',
    lines: [
      line('Cut', 'Ctrl+X', { key: 'x', ctrl: true }),
      line('Copy selection', 'Ctrl+C', { key: 'c', ctrl: true }),
      line('Paste', 'Ctrl+V', { key: 'v', ctrl: true }),
    ],
    match: (p) => {
      if (!chord(p) || p.alt || p.shift || p.inText || p.repeat) return null
      const kind = ({ x: 'cut', c: 'copy', v: 'paste' } as const)[letter(p) as 'x' | 'c' | 'v']
      return kind === undefined ? null : [{ kind }]
    },
  },
  {
    // `Enter` opens the card on what is selected — not from a button or a
    // field, where it means what it always meant
    id: 'edit',
    lines: [line('Edit…', 'Enter', { key: 'Enter' })],
    match: (p) => p.key === 'Enter' && !chord(p) && !p.alt && !p.shift && !p.inControl && !p.repeat ? [{ kind: 'edit' }] : null,
  },
  {
    // both spellings, because the one a reader reaches for depends on the
    // keyboard in front of them; undo is the safety net (notes 52). A repeat
    // deletes again, each press its own undo entry. Shift is not refused: a
    // hand that has just shift-clicked a range may still be holding it
    id: 'delete',
    lines: [line('Delete', 'Delete', { key: 'Delete' }), line('Delete', 'Backspace', { key: 'Backspace' })],
    match: (p) => (p.key === 'Delete' || p.key === 'Backspace') && plain(p) ? [{ kind: 'delete' }] : null,
  },
  {
    // a PLAIN press, not a held letter: it takes no arrow, and autorepeat
    // would fill a Track by accident
    id: 'create', command: 'create',
    lines: [line('New activity', 'N', { key: 'n' })],
    match: (p) => letter(p) === 'n' && plain(p) && !p.shift && !p.repeat ? [{ kind: 'create' }] : null,
  },
  {
    // the same, for an annotation: one row high, from the selected activity
    id: 'create-note',
    lines: [line('New annotation', 'T', { key: 't' })],
    match: (p) => letter(p) === 't' && plain(p) && !p.shift && !p.repeat ? [{ kind: 'create-note' }] : null,
  },
  {
    // `C`, `D`, `E` are remembered on the way down and forgotten on the way
    // up by the shell. They mean nothing alone, so there is nothing to print
    id: 'hold',
    lines: [],
    match: (p) => (HELD_LETTERS as readonly string[]).includes(letter(p)) && plain(p) ? [{ kind: 'hold', letter: letter(p) as HeldLetter }] : null,
  },
  {
    // under `E`, ↑/↓ move an EDGE in time — the end, or with Shift the start
    id: 'resize',
    lines: [line('Resize an activity', 'E + arrows', { key: 'ArrowDown' }, ['e'])],
    match: (p, held) => {
      const direction = arrow(p)
      if (!held.has('e') || !plain(p) || (direction !== 'up' && direction !== 'down')) return null
      return [{ kind: 'resize', edge: p.shift ? 'start' : 'end', direction }]
    },
  },
  {
    // under `E`, → and ← promote to the whole Day and demote onto a Track;
    // a flip the editor does not take stays the board's own walk
    id: 'span',
    lines: [line('Extend to whole day', 'E + ← / →', { key: 'ArrowRight' }, ['e'])],
    match: (p, held) => {
      const direction = arrow(p)
      if (!held.has('e') || !plain(p) || p.shift || (direction !== 'left' && direction !== 'right')) return null
      return [{ kind: 'span', direction }, ...(held.has('d') || held.has('c') ? [] : [{ kind: 'walk', direction, extend: false } as const])]
    },
  },
  {
    // under `D`, Shift means nothing: `D`+Shift+arrow would be two
    // instructions at once, so no row answers it
    id: 'move',
    lines: [line('Move an activity', 'D + arrows', { key: 'ArrowDown' }, ['d'])],
    match: (p, held) => {
      const direction = arrow(p)
      return held.has('d') && plain(p) && !p.shift && direction !== undefined ? [{ kind: 'move', direction }] : null
    },
  },
  {
    id: 'copy-step',
    lines: [line('Copy an activity', 'C + arrows', { key: 'ArrowDown' }, ['c'])],
    match: (p, held) => {
      const direction = arrow(p)
      return held.has('c') && plain(p) && !p.shift && direction !== undefined ? [{ kind: 'copy-step', direction }] : null
    },
  },
  {
    // Tab and Shift+Tab walk along a header row, one cell to the next, each
    // cell its own undo entry (notes 265). It lives in the sheet because it
    // is a key a leader looks for; the cells' session answers it, so the row
    // has no intent
    id: 'header-tab',
    lines: [line('Next or previous cell of a header row', 'Tab / Shift+Tab', { key: 'Tab', inText: true })],
    match: (p) => p.key === 'Tab' && p.inText && !chord(p) && !p.alt ? [] : null,
  },
  {
    // the arrows walk the selection; Shift extends the range (notes 107)
    id: 'walk',
    lines: [
      line('Walk the selection', 'Arrows', { key: 'ArrowDown' }),
      line('Extend the selection', 'Shift + arrows', { key: 'ArrowDown', shift: true }),
    ],
    match: (p, held) => {
      const direction = arrow(p)
      if (direction === undefined || !plain(p) || held.has('d') || held.has('c')) return null
      return [{ kind: 'walk', direction, extend: p.shift }]
    },
  },
]

/** The rows that still answer while focus is in a text field. `header-tab` is
 *  listed here only so the sheet can say it: the header cells' own session
 *  does the walking, and the row asks the board for nothing. */
const FROM_TEXT: ReadonlySet<string> = new Set(['save', 'abandon', 'header-tab'])

/** The row a press belongs to and what it asks, or null when the keymap does
 *  not answer it — the browser's own key then stays the browser's. */
export function matchKey(p: KeyPress, held: ReadonlySet<string>): { row: KeyRow; intents: KeyIntent[] } | null {
  for (const row of KEYMAP) {
    // typing into a field, a select or a dialog is not the board's: `N`, Delete,
    // the held letters, the arrows and Ctrl+Z all mean what the field says. Only
    // saving and giving up a gesture reach the board from there
    if (p.inText && !FROM_TEXT.has(row.id)) continue
    const intents = row.match(p, held)
    if (intents !== null) return { row, intents }
  }
  return null
}

/** The intents of a press, in the order to try them. */
export function resolveKey(p: KeyPress, held: ReadonlySet<string>): KeyIntent[] {
  return matchKey(p, held)?.intents ?? []
}

/** The key a ruban command also answers to, as the sheet prints it. */
export function bindingOf(command: CommandId): string | null {
  return KEYMAP.find((r) => r.command === command)?.lines[0]?.binding ?? null
}

/** The lines of keys that have no button anywhere. */
export function keyboardLines(): { label: string; binding: string }[] {
  return KEYMAP.filter((r) => r.command === undefined).flatMap((r) => r.lines.map(({ label, binding }) => ({ label, binding })))
}

/** The keys of the two cards (an activity's and an annotation's). They are not
 *  board presses — a card handles its own keys — so they are no row of the table
 *  above, only lines of the shortcut sheet. */
export const CARD_KEYS: readonly { label: string; binding: string }[] = [
  { label: 'Validate the card', binding: 'Enter' },
  { label: 'Validate and open the next item', binding: 'Ctrl+Enter' },
  { label: 'Validate and open the previous item', binding: 'Ctrl+Shift+Enter' },
  { label: 'Line break in an annotation', binding: 'Shift+Enter' },
  { label: 'Abandon the card', binding: 'Escape' },
]
