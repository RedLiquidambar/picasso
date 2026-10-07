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
import { createStore } from './store.ts'
import { layoutBoard } from './board/layout.ts'
import { markSelection, paintBoard } from './board/paint.ts'
import type { EditorStore, WalkDirection } from './store.ts'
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

  // Unsaved work, said in the bar rather than only in the tab's title: the
  // reader has to know whether closing this costs them anything, and the
  // `beforeunload` guard below is the second half of the same promise
  // (notes 64). Hidden rather than emptied, so it takes no room when there
  // is nothing to say.
  const unsaved = el('span', 'picasso-unsaved', t('Unsaved changes'))
  unsaved.hidden = true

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

  bar.append(unsaved, toggle, button, status)

  // Show unless this machine last left THIS document in edit mode. Read once,
  // here: the preference records what the reader chose, it does not drive the
  // screen from under them.
  const store = createStore(doc, openingMode(modeMemory, doc.docId))
  let board = paint()
  // what is on screen now, so that a notification the store sends can be
  // honoured as cheaply as it honestly can be
  let painted = { doc: store.doc, mode: store.mode }
  view.append(bar, board)
  sayWhichMode()

  mounted = { store, save: run }
  store.subscribe(() => { sayWhichMode(); sayIfUnsaved(); render() })

  button.addEventListener('click', () => { void run() })
  toggle.addEventListener('click', () => {
    store.setMode(store.mode === 'edit' ? 'show' : 'edit')
    rememberMode(modeMemory, store.doc.docId, store.mode)
  })

  // One listener for the life of the planning, on the container rather than
  // the board: the board is replaced on every repaint, and a listener per
  // paint would be a leak and a bug the day one is forgotten.
  view.addEventListener('pointerdown', (event) => {
    // the left button only — the right one belongs to the context menu, which
    // this slice does not have
    if (event.button !== 0) return
    const at = event.target instanceof Element ? event.target : null
    const cols = at?.closest('.board-cols')
    // the header band, the time axis, the blocks, the bar: not the grid
    if (!cols || !at) return
    const box = at.closest<HTMLElement>('.board-box')
    store.clickBoard({
      activityId: box?.dataset.activityId ?? null,
      column: columnAt(cols, event.clientX),
    })
  })

  /** The Board as the store now describes it. */
  function paint(): HTMLElement {
    return paintBoard(
      layoutBoard(store.doc, { mode: store.mode, names: dateNames() }),
      { selected: store.selection.ids },
    )
  }

  /** Bring the screen back in line with the store. A changed document or
   *  mode is a new geometry and so a new board; a changed selection is a
   *  class on boxes that are already there — see `markSelection` for why
   *  that distinction is worth making rather than always repainting. */
  function render(): void {
    if (store.doc === painted.doc && store.mode === painted.mode) {
      markSelection(board, store.selection.ids)
      return
    }
    painted = { doc: store.doc, mode: store.mode }
    // The board is a scroller, and a fresh one starts at Monday 07:00. A
    // reader who saves while looking at Thursday evening must still be
    // looking at it afterwards, so the scroll is carried over by hand —
    // after the new board is in the document, where it has a layout to
    // scroll.
    const was = board.querySelector('.board')
    const left = was?.scrollLeft ?? 0
    const top = was?.scrollTop ?? 0
    const next = paint()
    board.replaceWith(next)
    board = next
    const now = next.querySelector('.board')
    if (now) { now.scrollLeft = left; now.scrollTop = top }
  }

  /** Say whether there is work the file does not have yet. */
  function sayIfUnsaved(): void {
    unsaved.hidden = !store.dirty
  }

  /** Say which mode is current, in the accessibility tree and in the markup
   *  the stylesheet keys off. The title says what the click would DO, which
   *  is the half a pressed state cannot carry. */
  function sayWhichMode(): void {
    toggle.setAttribute('aria-pressed', store.mode === 'edit' ? 'true' : 'false')
    toggle.title = store.mode === 'edit'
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
      const result = await savePlanning(store.doc)
      // Keep what is now on disk, so a second save stamps from it — and so
      // that this is where "clean" is. Not on a cancel: nothing was written,
      // and telling a reader their work is safe when it is not is the one
      // lie this app must never tell.
      if (result.outcome !== 'cancelled') store.markSaved(result.doc)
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
 *  The document itself is no longer here: it belongs to the store, which is
 *  its one owner (notes 1-4). What is left is the pair of things a window
 *  listener needs to reach — the state the keyboard acts on, and the save
 *  the ⌘S reflex calls. */
interface Mounted {
  store: EditorStore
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

/** The letters held down right now. Held, not pressed as a prefix, so a key
 *  repeat keeps moving (notes 42) — and letters rather than modifiers because
 *  every natural modifier-plus-arrow is already taken: Alt+arrow is the
 *  browser's Back and Forward, ⌘+arrow likewise on macOS, Ctrl+Alt+arrow
 *  switches workspace on most Linux desktops (notes 40). */
const held = new Set<string>()

/** The arrows, as the board reads them. */
const ARROWS: Record<string, WalkDirection | undefined> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
}

/** Which column a pointer at `clientX` is over, from the columns' own
 *  rectangle: they are all one width, so this is a division and not the
 *  inverse geometry the drag will need (`board/hit.ts`, next slice). Null
 *  when the grid has no column at all. */
function columnAt(cols: Element, clientX: number): number | null {
  const count = cols.querySelectorAll('.board-col').length
  if (count === 0) return null
  const rect = cols.getBoundingClientRect()
  const index = Math.floor((clientX - rect.left) / (rect.width / count))
  return Math.min(Math.max(index, 0), count - 1)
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

  window.addEventListener('keydown', (event) => {
    if (!mounted) return

    // ⌘S / Ctrl+S saves the PLANNING, not the browser's copy of the page —
    // the reflex has to do the right thing, or it does the wrong one. When
    // the file failed to open there is nothing safe to write, so the browser
    // keeps the key and the reader can still save the page to inspect it.
    if (event.key.toLowerCase() === 's' && (event.metaKey || event.ctrlKey)) {
      // Only the bare chord. ⌘⇧S and ⌥⌘S mean other things in several
      // browsers (Save As, Firefox's screenshot tool) and are not ours to
      // take.
      if (event.shiftKey || event.altKey || event.repeat) return
      event.preventDefault()
      void mounted.save()
      return
    }

    // ⌘Z / Ctrl+Z steps back through this session's edits, ⌘⇧Z and Ctrl+Y
    // forward again.
    const key = event.key.toLowerCase()
    const chord = event.metaKey || event.ctrlKey
    const undoing = chord && !event.altKey && key === 'z' && !event.shiftKey
    // two spellings, because the one a reader reaches for depends on which
    // platform taught them. Ctrl+⇧Y is NOT one of them: it opens Firefox's
    // downloads, and a key that is already something else is not ours.
    const redoing = chord && !event.altKey && ((key === 'z' && event.shiftKey) || (key === 'y' && !event.shiftKey))
    if (undoing || redoing) {
      event.preventDefault()
      if (redoing) mounted.store.redo()
      else mounted.store.undo()
      return
    }

    // `D` is held, never pressed as a prefix: holding it and pressing an
    // arrow four times means four steps (notes 41, 42). It is remembered on
    // the way down and forgotten on the way up, or on losing the window —
    // which never sends the keyup that would have cleared it.
    if (key === 'd') { held.add(key); return }

    // The arrows then either walk the selection or move what is selected.
    const direction = ARROWS[event.key]
    if (direction === undefined || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
    // Only when the editor took it: in show mode, or with nothing selected,
    // the arrows are the board's own scrollbars and must stay that way.
    const taken = held.has('d')
      ? mounted.store.moveSelection(direction)
      : mounted.store.walk(direction)
    if (taken) event.preventDefault()
  })

  window.addEventListener('keyup', (event) => { held.delete(event.key.toLowerCase()) })
  // A window that loses focus mid-chord never sends the keyup, and a `D`
  // believed held would turn the next arrow into an edit nobody asked for.
  window.addEventListener('blur', () => { held.clear() })

  // The second half of saying "there is unsaved work": a reflexive ⌘W must
  // not discard an afternoon (notes 64). The browser writes the words — a
  // page cannot — so all this does is say that there is something to lose.
  window.addEventListener('beforeunload', (event) => {
    if (mounted === null || !mounted.store.dirty) return
    event.preventDefault()
    // the legacy spelling, still what some browsers read
    event.returnValue = true
  })
}
