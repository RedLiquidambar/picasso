// SPDX-License-Identifier: MIT
// The runtime entry point: everything the built file runs starts here.
//
// Boot order matters and is not arbitrary — see the numbered comments below.
// What gets MOUNTED is the Board, read-only, under a bar holding the
// planning's title and the save button.

import { appConfig, configureApp } from '../../kernel/src/app.ts'
import { capturePristine, readEmbeddedDoc } from '../../kernel/src/save.ts'
import { lsGet, lsSet } from '../../kernel/src/storage.ts'
import { startTheme } from '../../kernel/src/theme.ts'

import { UNTITLED, planningFrom } from './boot.ts'
import { openingMode, rememberMode } from './mode.ts'
import { canWriteInPlace, savePlanning } from './save.ts'
import { layoutBoard } from './board/layout.ts'
import { paintBoard } from './board/paint.ts'
import type { BoardMode } from './board/layout.ts'
import type { SaveOutcome } from './save.ts'
// never kernel/src/i18n.ts directly — the facade is what guarantees the
// catalogs are registered before the first t() (that module says so itself)
import { dateNames, t } from './i18n.ts'
import type { PlanningDoc, ValidationProblem } from './model.ts'

// 1. Identity first: appConfig() throws if a kernel module is used before
//    this, and a loud failure at boot beats checking updates against the
//    wrong manifest. The manifest URL is a placeholder and nothing fetches
//    it — the update check is deliberately NOT wired, because the kernel's
//    signing key is still Bento's (docs/DECISIONS.md, docs/RELEASING.md).
//    A Picasso keypair must exist before that line is ever written.
configureApp({
  appId: 'picasso',
  appName: 'Picasso',
  manifestUrl: 'https://picasso.invalid/manifest.json',
})

// 2. Clone the shell BEFORE the app touches the DOM. Everything mounted
//    below is therefore absent from what a save writes out: the file keeps
//    the runtime it shipped with, and editing state can never leak into it.
capturePristine()

// 3. Theme before the first paint of our own DOM: it puts `data-theme` on
//    the root, which the stylesheet keys off.
startTheme()

/** Where a reader's own preferences live. The kernel's storage cannot throw
 *  and cannot take the app down with it, which is the whole reason this goes
 *  through it rather than through `localStorage` (kernel/src/storage.ts). */
const modeMemory = { get: lsGet, set: lsSet }

function el(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag)
  node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

/** The planning on screen: a bar with its title, the mode toggle and the
 *  save button, and the Board below it. */
function planningView(doc: PlanningDoc): HTMLElement {
  const view = el('div', 'picasso-planning')
  const bar = el('div', 'picasso-bar')
  bar.append(el('h1', 'picasso-title', doc.title))

  // The label tells the truth about what this browser can do. Rewriting the
  // open file needs the File System Access API, which Firefox and every
  // browser on iOS lack — promising "Save" there and quietly producing a copy
  // in Downloads is how someone loses an afternoon's work believing it was
  // written back (kernel/src/save.ts says the same, at length).
  const inPlace = canWriteInPlace()
  const button = document.createElement('button')
  button.className = 'picasso-save'
  button.textContent = inPlace ? t('Save') : t('Download a copy')
  button.title = inPlace
    ? t('Rewrites this file on disk')
    : t('This browser cannot rewrite the file, so saving downloads a copy')

  const status = el('p', 'picasso-status')
  // Announced politely: the reader's attention is on the planning, and a save
  // outcome should reach a screen reader without stealing focus from it.
  status.setAttribute('role', 'status')

  // The mode toggle, in the bar that already exists: one control does not
  // justify guessing at the shape of a chrome/ module, and the second one
  // (the library panel) will make that shape obvious (notes 39).
  //
  // ONE toggle rather than two buttons or a pair of radios: the mode is one
  // fact with two values. So the label stays put — it names the thing, it is
  // not an instruction — and `aria-pressed` carries which value is current,
  // to a screen reader and to the stylesheet alike.
  const toggle = document.createElement('button')
  toggle.className = 'picasso-mode'
  toggle.textContent = t('Edit mode')

  bar.append(toggle, button, status)

  // Show unless this machine last left THIS document in edit mode. Read once,
  // here, and held in a variable rather than re-read: the preference records
  // what the reader chose, it does not drive the screen from under them.
  let mode: BoardMode = openingMode(modeMemory, doc.docId)
  let board = paintBoard(layoutBoard(doc, { mode, names: dateNames() }))
  view.append(bar, board)
  sayWhichMode()

  const state: Mounted = { doc, save: run }
  mounted = state

  button.addEventListener('click', () => { void run() })
  toggle.addEventListener('click', () => {
    mode = mode === 'edit' ? 'show' : 'edit'
    rememberMode(modeMemory, state.doc.docId, mode)
    sayWhichMode()
    // Repainted because the mode is an ARGUMENT to the geometry. Nothing
    // visible changes in this slice — tests/mode.test.ts asserts exactly that
    // — but everything edit mode adds later arrives through this line, so the
    // path exists from the start rather than being retro-fitted.
    const next = paintBoard(layoutBoard(state.doc, { mode, names: dateNames() }))
    board.replaceWith(next)
    board = next
  })

  /** Say which mode is current, in the accessibility tree and in the markup
   *  the stylesheet keys off. The title says what the click would DO, which
   *  is the half a pressed state cannot carry. */
  function sayWhichMode(): void {
    toggle.setAttribute('aria-pressed', mode === 'edit' ? 'true' : 'false')
    toggle.title = mode === 'edit'
      ? t('Back to reading, where nothing can be changed')
      : t('Switch to edit mode to change this planning')
  }

  /** One save, whatever triggered it. The in-flight flag is its own variable
   *  rather than the button's `disabled`: a widget property would silently
   *  gate the keyboard path too, the day the button is disabled for some
   *  other reason. Re-entry matters — two writes in flight would race two
   *  serializations of the same shell to the same file. */
  async function run(): Promise<void> {
    if (saving) return
    saving = true
    button.disabled = true
    status.textContent = t('Saving…')
    try {
      const result = await savePlanning(state.doc)
      // keep what is now on disk, so a second save stamps from it
      state.doc = result.doc
      status.textContent = OUTCOME[result.outcome]()
    } catch (err) {
      status.textContent = t('Could not save: {error}', { error: String(err) })
    } finally {
      saving = false
      button.disabled = false
    }
  }
  return view
}

/** What to tell the reader, per outcome. `saved-as` covers the first save of
 *  a document that had no file yet — it went to the picker, but it IS the
 *  document's own file from now on, so it reads the same as any other save. */
const OUTCOME: Record<SaveOutcome, () => string> = {
  saved: () => t('Saved'),
  'saved-as': () => t('Saved'),
  // "sent", not "downloaded": the kernel hands the copy to the browser and
  // reports success as soon as it has — whether the download actually lands
  // is something no page is told. Claiming more than we know is precisely
  // the failure this product is supposed to not have.
  downloaded: () => t('Copy sent to your downloads'),
  cancelled: () => t('Save cancelled — nothing was written'),
}

/** The planning currently on screen and the way to write it back. ONE
 *  binding, not two: "there is a planning" and "saving is possible" are the
 *  same fact, and splitting them across two variables would leave an
 *  invariant only a human could check. Null when the file failed to open —
 *  which is exactly when saving must not be possible.
 *
 *  Not a store: nothing edits the planning yet, and the store's shape is a
 *  question the renderer and the sync layer settle together (spec, Out of
 *  Scope). */
interface Mounted {
  doc: PlanningDoc
  save: () => Promise<void>
}
let mounted: Mounted | null = null
/** True while a save is in flight. */
let saving = false

/**
 * What the reader sees instead of a mounted planning when the file can't be
 * trusted: every problem, each with the path that names it, and one plain
 * sentence saying the file on disk is untouched — because the reflex on
 * seeing an error is to save, which is exactly what would destroy the
 * evidence.
 */
function problemPanel(problems: ValidationProblem[]): HTMLElement {
  const panel = el('div', 'picasso-panel picasso-error')
  panel.append(
    el('h1', 'picasso-title', t('This picasso cannot be opened')),
    el('p', 'picasso-summary', t(
      'The file was edited by hand, or written by another program. Nothing on disk has been changed.')),
  )
  const list = el('ul', 'picasso-problems')
  for (const problem of problems) {
    const item = el('li', 'picasso-problem')
    item.append(
      el('code', 'picasso-path', problem.path || t('the document itself')),
      document.createTextNode(` ${problem.message}`),
    )
    list.append(item)
  }
  panel.append(list)
  return panel
}

const app = document.getElementById('app')
// The shell always carries #app. If it is missing, the file has been damaged
// in a way no panel can explain — and failing silently here would leave a
// blank page for exactly the hand-edited files the report below exists for.
if (!app) throw new Error('picasso: this file has no #app to mount into')
{
  // the default title is resolved HERE, where the locale is known — a
  // title is document data, shown as written and never translated later
  const result = planningFrom(readEmbeddedDoc(), t(UNTITLED))
  const panel = result.ok ? planningView(result.doc) : problemPanel(result.problems)
  // Marked transient as a belt: the pristine capture above already keeps
  // everything here out of a saved file, and this keeps that true if the
  // capture ever moves (docs/PLATFORM.md §4).
  panel.setAttribute('data-picasso-transient', '')
  app.replaceChildren(panel)

  // same shape kernel/src/save.ts writes into a saved file's <title>, built
  // from the same source rather than a second copy of the format
  document.title = result.ok
    ? `${result.doc.title} — ${appConfig().appName}`
    : `${t('This picasso cannot be opened')} — ${appConfig().appName}`

  // ⌘S / Ctrl+S saves the PLANNING, not the browser's copy of the page —
  // the reflex has to do the right thing, or it does the wrong one. When the
  // file failed to open there is nothing safe to write, so the browser keeps
  // the key and the reader can still save the page to inspect it.
  window.addEventListener('keydown', (event) => {
    if (event.key.toLowerCase() !== 's' || !(event.metaKey || event.ctrlKey)) return
    // Only the bare chord. ⌘⇧S and ⌥⌘S mean other things in several browsers
    // (Save As, Firefox's screenshot tool) and are not ours to take.
    if (event.shiftKey || event.altKey || event.repeat) return
    if (!mounted) return
    event.preventDefault()
    void mounted.save()
  })
}
