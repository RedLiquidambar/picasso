// SPDX-License-Identifier: MIT
// The runtime entry point: everything the built file runs starts here.
//
// Boot order matters and is not arbitrary — see the numbered comments below.
// What gets MOUNTED is the Board, read-only, under a bar holding the
// planning's title and the save button.

import { appConfig, configureApp } from '../../kernel/src/app.ts'
import { capturePristine, readEmbeddedDoc } from '../../kernel/src/save.ts'
import { lsGet, lsSet } from '../../kernel/src/storage.ts'
import { resolvedTheme, setTheme, startTheme } from '../../kernel/src/theme.ts'
import { clearVersions, deleteVersions, listVersions, pruneOld, putVersion } from '../../kernel/src/autosave.ts'

import { UNTITLED, planningFrom } from './boot.ts'
import { createHistory } from './history.ts'
import type { HistoryEntry } from './history.ts'
import { openingMode, rememberMode } from './mode.ts'
import { ZOOM_MAX, ZOOM_MIN, ZOOM_STEP, clampZoom, openingZoom, rememberZoom } from './zoom.ts'
import { canWriteInPlace, savePlanning } from './save.ts'
import { createStore } from './store.ts'
import { autoscrollBy } from './drag.ts'
import type { Outline, PreviewLanding, ScrollRoom } from './drag.ts'
import { hitBoard, layoutBoard } from './board/layout.ts'
import { FIELDS, LIST_ROWS, isList } from './editor.ts'
import { setActivityCategory } from './model.ts'
import { markSelection, paintBoard } from './board/paint.ts'
import type { BoardLayout, BoardMetrics, BoardPoint } from './board/layout.ts'
import type { CellTarget } from './board/header.ts'
import type { CellSession } from './cell.ts'
import { columnPosition, edgeOf } from './board/hit.ts'
import type { BoardRect, BoardSpot } from './board/hit.ts'
import { menuFor } from './menu.ts'
import type { MenuAction } from './menu.ts'
import { showMenu } from './menu-ui.ts'
import type { MenuHandle } from './menu-ui.ts'
import type { Landing } from './board/landing.ts'
import type { EditorField, EditorSession, Entry, Item, ListField } from './editor.ts'
import type { BoardHit, EditorStore, GestureSubject, Modifiers, WalkDirection } from './store.ts'
import type { SaveOutcome } from './save.ts'
// never kernel/src/i18n.ts directly — the facade is what guarantees the
// catalogs are registered before the first t() (that module says so itself)
import { dateNames, t } from './i18n.ts'
import type { FieldType, PlanningDoc, ValidationProblem } from './model.ts'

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

/** The history over this browser: IndexedDB for storage, the real clock, and
 *  SHA-256 for the content hashes. Where WebCrypto is missing the hash
 *  rejects, every write is dropped by the history's own queue, and the bar
 *  never claims a backup (`backedUp` stays unclaimed). */
const browserHistory = () => createHistory({
  storage: { list: listVersions, put: putVersion, remove: deleteVersions, clear: clearVersions },
  clock: {
    now: () => Date.now(),
    later: (fn, ms) => { const timer = setTimeout(fn, ms); return () => clearTimeout(timer) },
  },
  hash: async (text) => {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
    return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  },
})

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

  // Where a gesture says, in words, what it would do — a drop at the far
  // edge of a wide board is not always something a reader can see. Its own
  // element, not the save status: the two speak at different moments and
  // about different things.
  const readout = el('span', 'picasso-readout')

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

  // The history, one button away: its panel opens beside the board rather than
  // over it, so a version can be read against the planning it would replace.
  const historyButton = document.createElement('button')
  historyButton.className = 'picasso-history-button'
  historyButton.textContent = t('History')
  historyButton.setAttribute('aria-expanded', 'false')

  // Light or dark, remembered on this computer and never in the file: the
  // button shows what a press would give, and the choice stops following the
  // system once made (kernel/src/theme.ts)
  const themeButton = document.createElement('button')
  themeButton.className = 'picasso-theme'
  const paintTheme = () => {
    const dark = resolvedTheme() === 'dark'
    themeButton.textContent = dark ? '☀' : '☾'
    themeButton.title = themeButton.ariaLabel = dark ? t('Switch to light mode') : t('Switch to dark mode')
  }
  paintTheme()
  themeButton.addEventListener('click', () => { setTheme(resolvedTheme() === 'dark' ? 'light' : 'dark'); paintTheme() })

  bar.append(readout, unsaved, toggle, historyButton, themeButton, button, status)

  // Show unless this machine last left THIS document in edit mode. Read once,
  // here: the preference records what the reader chose, it does not drive the
  // screen from under them.
  const store = createStore(doc, openingMode(modeMemory, doc.docId))
  const history = browserHistory()
  // the geometry on screen, which `paint()` fills in before it is ever read
  let layout: BoardLayout
  let board = paint()
  // what is on screen now, so that a notification the store sends can be
  // honoured as cheaply as it honestly can be — and so that a pointer can be
  // read back against the geometry actually drawn
  let painted = { doc: store.doc, mode: store.mode }
  /** The gesture's DOM half: what is being dragged, and what was measured
   *  off the board when it was taken hold of. Null between gestures. */
  let grab: Grab | null = null
  // The board and the history panel side by side. The board is replaced on
  // every repaint, so it is the board — not this row — that must be found
  // again by `board.replaceWith`, which works wherever it sits.
  const body = el('div', 'picasso-body')
  const panel = el('aside', 'picasso-history')
  panel.hidden = true
  panel.setAttribute('aria-label', t('History'))
  body.append(panel, board)
  // The zoom strip: outside the board's frame, which holds what the document
  // placed (notes 238), under the board's own scrollbar and at the right, where
  // a spreadsheet keeps its status bar. Chrome — never printed, never saved.
  const strip = el('div', 'picasso-zoom')
  const zoomOut = el('button', 'picasso-zoom-step', '−')
  const zoomIn = el('button', 'picasso-zoom-step', '+')
  const zoomRange = document.createElement('input')
  zoomRange.type = 'range'
  zoomRange.min = String(ZOOM_MIN)
  zoomRange.max = String(ZOOM_MAX)
  zoomRange.step = String(ZOOM_STEP)
  zoomRange.className = 'picasso-zoom-range'
  const zoomValue = el('span', 'picasso-zoom-value')
  zoomOut.title = zoomOut.ariaLabel = t('Zoom out')
  zoomIn.title = zoomIn.ariaLabel = t('Zoom in')
  zoomRange.ariaLabel = t('Zoom')
  strip.append(zoomOut, zoomRange, zoomIn, zoomValue)
  let zoom = openingZoom(modeMemory)
  /** Zoom is one property on the root, so the board is never repainted: the
   *  stylesheet reflows it. The view keeps its top-left (notes 243) — every
   *  length scales together, so scaling the offsets keeps the same column and
   *  the same minute in the corner. */
  function setZoom(percent: number): void {
    const next = clampZoom(percent)
    const ratio = next / zoom
    // read before the reflow, written after it
    const scrolling = ratio === 1 ? null : scroller()
    const left = scrolling?.scrollLeft ?? 0
    const top = scrolling?.scrollTop ?? 0
    zoom = next
    document.documentElement.style.setProperty('--zoom', String(zoom / 100))
    zoomRange.value = String(zoom)
    zoomValue.textContent = `${zoom} %`
    if (scrolling !== null) {
      scrolling.scrollLeft = left * ratio
      scrolling.scrollTop = top * ratio
    }
    rememberZoom(modeMemory, zoom)
  }
  zoomOut.addEventListener('click', () => setZoom(zoom - ZOOM_STEP))
  zoomIn.addEventListener('click', () => setZoom(zoom + ZOOM_STEP))
  zoomRange.addEventListener('input', () => setZoom(Number(zoomRange.value)))
  view.append(bar, body, strip)
  setZoom(zoom)
  sayWhichMode()

  mounted = { store, save: run, abandon, keyed }
  // What the history was last told, so that a selection click — which the
  // store announces too — does not push the pause back and rewrite nothing.
  let told = { doc: store.doc, dirty: store.dirty }
  /** True while a recovery is on offer: nothing is written then, because the
   *  offer IS the newest entry and the next write would replace it. */
  let offered: HistoryEntry | null = null
  store.subscribe(() => {
    sayWhichMode(); sayIfUnsaved(); render()
    if (offered === null && (told.doc !== store.doc || told.dirty !== store.dirty)) {
      told = { doc: store.doc, dirty: store.dirty }
      history.changed(store.doc, store.dirty)
    }
  })
  history.subscribe(() => { sayIfUnsaved(); if (!panel.hidden) void fillPanel() })
  function showPanel(open: boolean): void {
    panel.hidden = !open
    historyButton.setAttribute('aria-expanded', String(open))
    if (open) void fillPanel()
  }
  historyButton.addEventListener('click', () => { showPanel(panel.hidden) })
  // The panel floats over the planning, so it must get out of the way as soon
  // as the pointer goes back to it. Only a mouse "leaves": a touch has no
  // hover, and there the cross is the way out.
  panel.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'mouse') showPanel(false)
  })
  // Hiding the page is the last moment anything can be written: a closed tab
  // or a switched-away phone browser may never come back.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void history.flush()
  })
  window.addEventListener('pagehide', () => { void history.flush() })
  void pruneOld()
  history.open(store.doc).then((opening) => {
    if (opening?.kind === 'offer') showOffer(opening.entry)
    else if (opening?.kind === 'changed-elsewhere') showChangedElsewhere()
  }).catch(() => { /* no history: the file still works */ })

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
    // opens on `contextmenu` below
    if (event.button !== 0) return
    const at = event.target instanceof Element ? event.target : null
    // the card is its own world: a press in it is the card's
    if (at?.closest('.activity-card')) return
    // the edge of a Track's name, or of the axis: a column to resize (notes 237)
    const grip = at?.closest<HTMLElement>('.board-grip')
    if (grip) { grabEdge(grip, event); return }
    // the + of a stub of Day at an end of the camp
    const plus = at?.closest<HTMLElement>('.board-phantom-plus')
    if (plus) {
      store.commitEditor()
      store.commitCell()
      addDayAt(plus.dataset.place === 'before' ? 'start' : 'end')
      return
    }
    // a cell of the band that can be typed into: the one being edited keeps
    // its caret, any other opens (the one open is written first)
    const cellNode = at?.closest<HTMLElement>('[data-cell]')
    if (cellNode && !at?.closest('.cell-input')) {
      const target = JSON.parse(cellNode.dataset.cell!) as CellTarget
      store.commitEditor()
      store.commitCell()
      store.openCell(target)
      return
    }
    if (at?.closest('.cell-input')) return
    const cols = at?.closest<HTMLElement>('.board-cols')
    // the header band, the time axis, the blocks, the bar: not the grid
    if (!cols || !at) {
      // a click away from the card writes what was typed (notes 153)
      if (store.editor !== null) store.commitEditor()
      return
    }
    // Measured ONCE, here, and carried for the life of the gesture: every
    // later point is converted by adding the scroll, so a board that scrolls
    // under a still hand cannot invalidate it (notes 70).
    const metrics = measure(cols)
    const where = hitBoard(layout, metrics, pointIn(metrics, event))
    const box = at.closest<HTMLElement>('.board-box')
    const activityId = box?.dataset.activityId ?? null
    const picking = selectingWith(event)
    // A click away from an open card commits it and is only a click: it
    // selects the box it landed on, opens no card, and starts no gesture —
    // the commit may repaint the board, and a gesture's pointer capture
    // cannot survive that (notes 153, 200).
    if (store.editor !== null) {
      store.commitEditor()
      store.clickBoard({ activityId, column: where?.column ?? null, ...picking })
      return
    }
    // What a press on a box is ABOUT is read first, because it decides how
    // the click treats an existing selection: pressing a member of a block to
    // drag it must not collapse the block to the one under the hand (notes
    // 94), where an edge handle is unambiguous about which activity it means.
    const subject = box === null || activityId === null ? null : subjectOf(at, activityId)
    // Shift sweeps a rectangle WHEREVER the press lands, on an activity too
    // (notes 12, amended): a hand that goes on to travel was never asking for
    // a range click. Ctrl with Shift is read as Ctrl, as everywhere (notes
    // 129).
    const sweeping = picking.range && !picking.add
    // The press itself decides nothing about the selection where the hand
    // might still turn it into a drag. A Ctrl-press on a box's body is either
    // a toggle (the hand stays) or a copy-drag (it travels), and a Shift-press
    // on a box either a range click or a lasso — so the click is HELD, and
    // made on release if the hand never crossed the threshold.
    const deferred: BoardHit | null = box === null || activityId === null ? null
      : sweeping ? { activityId, column: where?.column ?? null, range: true }
        : picking.add && subject?.kind === 'move' ? { activityId, column: where?.column ?? null, add: true }
          : null
    // The click first, where nothing is deferred: a grab selects what it
    // takes hold of, and puts the keyboard in the column it was taken hold
    // of IN. It repaints nothing — the ring moves on boxes already on screen.
    if (deferred === null) {
      store.clickBoard({ activityId, column: where?.column ?? null, ...picking, keep: subject?.kind === 'move' })
    }
    const finish = (started: boolean): void => {
      // a gesture that could not begin leaves the press the plain click it
      // was, made now rather than never
      if (!started && deferred !== null) store.clickBoard(deferred)
    }
    if (sweeping) {
      const started = store.beginGesture({ kind: 'lasso' }, metrics, pointIn(metrics, event))
      if (started) {
        hold(cols, metrics, cols, event, 'board-sweeping')
        if (grab !== null) grab.deferred = deferred
      }
      finish(started)
      return
    }
    if (box === null || activityId === null || subject === null) {
      // Empty grid: a drag here PULLS A NEW ACTIVITY out of it, on the
      // column pressed on and nowhere else (notes 100). A press that never
      // travels stays what it already is: the deselection above (notes 29).
      if (where !== null && store.beginGesture({ kind: 'create', spot: where }, metrics, pointIn(metrics, event))) {
        hold(cols, metrics, cols, event, 'board-box-dragging')
      }
      return
    }
    // A Ctrl-press on an edge handle is a plain handle press: Ctrl means
    // nothing to a resize. It toggles at once, and one that took the
    // activity out of the selection says "not this one" — resizing it next
    // would be the opposite of what the hand said.
    if (deferred === null && picking.add && !store.selection.ids.includes(activityId)) return
    // The side of a box means resize, anywhere else means move (notes 87).
    // The click above has already selected it, so a handle press that never
    // travels is a plain selection and nothing more (notes 93) — and one on
    // a box that was not selected starts the resize in the same motion. A
    // move takes the whole selection it is in, the pressed one first; one
    // pressed with Ctrl on an unselected activity takes only that one, the
    // earlier selection being let go of by the copy that lands selected.
    const grabbed = subject.kind === 'move'
      ? { kind: 'move' as const, ids: blockOf(store.selection.ids, activityId) }
      : subject
    const started = store.beginGesture(grabbed, metrics, pointIn(metrics, event))
    if (started) {
      hold(box, metrics, cols, event, grabbed.kind === 'move' ? 'board-box-dragging' : 'board-box-sizing')
      if (grab !== null) grab.deferred = deferred
    }
    finish(started)
  })

  /**
   * Take hold of a column's edge. Measured here, once, like every gesture: the
   * edge's place, the column's width as drawn, and what one character width
   * is in pixels — read off the board, never worked out from the document.
   * A press that never travels writes nothing.
   */
  function grabEdge(grip: HTMLElement, event: PointerEvent): void {
    if (store.editor !== null) store.commitEditor()
    const cols = board.querySelector<HTMLElement>('.board-cols')
    const head = grip.closest<HTMLElement>('.board-head')
    if (cols === null || head === null) return
    const metrics = measure(cols)
    const probe = document.createElement('div')
    probe.style.cssText = 'position:absolute;visibility:hidden;width:1ch'
    head.append(probe)
    const chPx = probe.getBoundingClientRect().width
    probe.remove()
    if (!(chPx > 0)) return
    let subject: GestureSubject
    if (grip.dataset.trackId === undefined) {
      // the axis: its right edge is where the columns begin
      const widthPx = grip.closest('.board-corner')?.getBoundingClientRect().width ?? 0
      subject = { kind: 'width', trackId: null, edgeX: 0, widthPx, chPx }
    } else {
      const edges = metrics.columnEdges
      const at = Number(grip.dataset.column)
      if (!(at >= 0) || edges.length <= at + 1) return
      subject = { kind: 'width', trackId: grip.dataset.trackId, edgeX: edges[at + 1], widthPx: edges[at + 1] - edges[at], chPx }
    }
    if (subject.widthPx > 0 && store.beginGesture(subject, metrics, pointIn(metrics, event))) {
      hold(grip, metrics, cols, event, 'board-grip-dragging')
      // the hand is on the header, at the board's top edge: the board must not
      // scroll up from under it, which is all that edge would ask of it
      if (grab !== null) grab.vertical = false
    }
  }

  /**
   * Take the pointer, and everything else a gesture in flight needs from the
   * DOM: the capture, the board's scroll limits as they are at the grab, the
   * pointer's position for the first `follow()`, and `holding` — the class
   * that makes the cursor say what the hand is doing.
   *
   * One copy for every kind of gesture, deliberately (spec, story 83): what
   * differs between them is which node holds the capture — a move and a
   * resize hold it on the box, a create on the grid itself, because nothing
   * exists yet to hold it on — and everything after that is the same, down
   * to every ending passing through `letGo`.
   */
  function hold(
    node: HTMLElement,
    metrics: BoardMetrics,
    cols: Element,
    event: PointerEvent,
    holding: string,
  ): void {
    const scrolling = scroller()
    grab = {
      node, metrics, cols, pointerId: event.pointerId, deferred: null, clones: new Map(), outlines: [],
      pointer: { clientX: event.clientX, clientY: event.clientY },
      mods: { copy: copying(event) },
      scrolling: null,
      vertical: true,
      // no scroller yet means nothing to scroll, which is a limit of zero
      maxLeft: scrolling === null ? 0 : Math.max(0, scrolling.scrollWidth - scrolling.clientWidth),
      maxTop: scrolling === null ? 0 : Math.max(0, scrolling.scrollHeight - scrolling.clientHeight),
    }
    // the pointer belongs to this node now, so a hand that leaves the board —
    // or the window — keeps being heard
    try { node.setPointerCapture(event.pointerId) } catch { /* a synthetic pointer */ }
    // a box being carried, a box whose edge is held and a grid having an
    // activity pulled out of it are three different gestures, and the cursor
    // has to keep saying which
    node.classList.add(holding)
    // no text selection, no image drag, no scroll gesture competing with this
    event.preventDefault()
  }

  // Anything outside the board and the card — the bar, the History panel —
  // is a click away too: the name is written before that button acts.
  window.addEventListener('pointerdown', (event) => {
    const at = event.target instanceof Element ? event.target : null
    if (store.cell !== null && !at?.closest('.cell-input, .cell-list')) store.commitCell()
    if (store.editor === null) return
    if (at?.closest('.activity-card, .board-cols')) return
    store.commitEditor()
  }, true)

  // pressing a cell must not take the focus the editor is about to ask for
  view.addEventListener('mousedown', (event) => {
    const at = event.target instanceof Element ? event.target : null
    if (at?.closest('[data-cell]') && !at.closest('.cell-input')) event.preventDefault()
  })

  // A double-click opens the card, as `Enter` does: the first click of it
  // has already selected the box (notes 195).
  view.addEventListener('dblclick', (event) => {
    const box = event.target instanceof Element ? event.target.closest<HTMLElement>('.board-box') : null
    const id = box?.dataset.activityId
    if (id === undefined || !store.selection.ids.includes(id)) return
    event.preventDefault()
    store.openEditor(store.selection.ids)
  })

  // The context menu: Picasso's own in edit mode, on the grid; the browser's
  // everywhere else and in show mode, where there is nothing to offer a
  // reader and suppressing it would rob them of copy, print and open-in-new-tab
  // (notes 165). It opens on the right-click and has no keyboard route
  // (notes 164). The right button never reaches the pointerdown above, which
  // is what lets a right-click inside a multi-selection keep it.
  let menu: MenuHandle | null = null
  store.subscribe(() => { if (store.mode !== 'edit') menu?.close() })
  view.addEventListener('contextmenu', (event) => {
    if (store.mode !== 'edit') return
    const at = event.target instanceof Element ? event.target : null
    if (at === null || at.closest('.activity-card')) return
    // the hours, and the whole header band: menus of the board's shape
    // (notes 239, 245). On the header the x of the click says which Track
    const axis = at.closest('.board-axis') !== null
    const head = at.closest<HTMLElement>('.board-head')
    if (axis || head !== null) {
      event.preventDefault()
      shapeMenu(event, head, at.closest<HTMLElement>('[data-field-id]')?.dataset.fieldId)
      return
    }
    if (!at.closest('.board-cols')) return
    event.preventDefault()
    menu?.close()
    // a Ctrl-click (a right-click on a Mac) pressed as a left button first:
    // whatever that started is not what the hand meant
    abandon()
    const activityId = at.closest<HTMLElement>('.board-box')?.dataset.activityId ?? null
    // a click away from an open card writes what was typed (notes 153), and
    // may repaint: the grid is found again afterwards
    if (store.editor !== null) store.commitEditor()
    const cols = board.querySelector<HTMLElement>('.board-cols')
    if (cols === null) return
    const metrics = measure(cols)
    // the column UNDER the pointer, through the box when there is one (notes 194)
    const spot = hitBoard(layout, metrics, pointIn(metrics, event))
    if (spot === null) return
    const known = activityId !== null && store.doc.activities.some((a) => a.id === activityId)
    // Inside a selection of several, the selection is kept; anywhere else the
    // activity pointed at is selected first, and nothing is, on a slot (notes 57)
    if (!(known && store.selection.ids.length > 1 && store.selection.ids.includes(activityId))) {
      store.clickBoard({ activityId: known ? activityId : null, column: spot.column })
    }
    // the menu is computed again from the document after each tick it keeps
    // open, so its marks follow what was done; the selection does not move
    const itemsNow = () => menuFor(store.doc, {
      selected: store.selection.ids,
      pointing: known ? 'activity' : 'slot',
      canPaste: store.canPaste,
    })
    store.beginMenu()
    menu = showMenu(itemsNow(), { x: event.clientX, y: event.clientY }, {
      say: (item) => 'literal' in item && item.literal === true ? item.label : t(item.label),
      onPick: (action) => {
        doMenuAction(action, spot)
        if (action.kind === 'toggle') menu?.update(itemsNow())
      },
      // a run of ticks is one undo entry, whichever way the menu ended
      onClose: () => { store.endMenu() },
    })
  })

  /** The menu of the board's shape: the rows' span and height from the hours;
   *  from anywhere on the header, the width of the Track under the pointer. A
   *  number typed is written when the menu closes, as one undo entry. */
  function shapeMenu(event: MouseEvent, header: HTMLElement | null, fieldId?: string): void {
    menu?.close()
    abandon()
    if (store.editor !== null) store.commitEditor()
    let trackId: string | null = null
    let measuredWidth: number | undefined
    let overCorner = false
    let dayId: string | undefined
    const cols = board.querySelector<HTMLElement>('.board-cols')
    // the corner is the time axis's column, carried up the header: it answers
    // for the axis's width, not for a Track's
    const cornerBox = header?.querySelector('.board-corner')?.getBoundingClientRect()
    if (header !== null && cornerBox !== undefined && event.clientX < cornerBox.right) {
      overCorner = true
      const probe = document.createElement('div')
      probe.style.cssText = 'position:absolute;visibility:hidden;width:1ch'
      header.append(probe)
      const ch = probe.getBoundingClientRect().width
      probe.remove()
      if (ch > 0) measuredWidth = cornerBox.width / ch
    } else if (header !== null && cols !== null) {
      const metrics = measure(cols)
      const x = event.clientX + scrolledX() - metrics.originX
      const column = layout.columns[Math.min(Math.max(Math.floor(columnPosition(metrics, x)), 0), layout.columns.length - 1)]
      if (column === undefined) return
      trackId = column.trackId
      dayId = column.dayId
      // the width as drawn, in characters of the board's font: a probe one `ch` wide
      const probe = document.createElement('div')
      probe.style.cssText = 'position:absolute;visibility:hidden;width:1ch'
      header.append(probe)
      const ch = probe.getBoundingClientRect().width
      probe.remove()
      const edges = metrics.columnEdges
      const at = column.index
      if (ch > 0 && edges.length > at + 1) measuredWidth = (edges[at + 1] - edges[at]) / ch
    }
    const itemsNow = () => menuFor(store.doc, overCorner
      ? { selected: [], pointing: 'corner', canPaste: false, ...(measuredWidth === undefined ? {} : { measuredWidth }), ...(fieldId === undefined ? {} : { fieldId }) }
      : trackId === null
      ? { selected: [], pointing: 'axis', canPaste: false }
      : { selected: [], pointing: 'track', canPaste: false, trackId, ...(dayId === undefined ? {} : { dayId }), ...(measuredWidth === undefined ? {} : { measuredWidth }) })
    if (itemsNow().length === 0) return
    // a run of ticks is one undo entry, whichever way the menu ended
    store.beginMenu()
    menu = showMenu(itemsNow(), { x: event.clientX, y: event.clientY }, {
      say: (item) => 'literal' in item && item.literal === true ? item.label : t(item.label),
      onClose: () => { store.endMenu() },
      onPick: (action) => {
        if (action.kind === 'setting') store.setShape(action.setting, action.value, action.trackId)
        else if (action.kind === 'track-visibility') {
          store.setTrackHidden(action.trackId, action.dayId, action.hidden)
          // a toggle keeps the menu open, its marks following
          menu?.update(itemsNow())
        } else doFieldAction(action)
      },
    })
  }

  /** The corner's verbs on the band's rows. The menu has closed by the time
   *  one arrives. */
  function doFieldAction(action: MenuAction): void {
    switch (action.kind) {
      case 'date-format': store.setDateFormat(action.format); break
      case 'day-add': addDayAt(action.at); break
      case 'day-remove': askRemoveDay(action.at); break
      case 'tracks-dialog': openTracksDialog(); break
      case 'field-add': askNewField(action.scope); break
      case 'field-rename': store.openCell({ kind: 'field-name', fieldId: action.fieldId }); break
      case 'field-move': store.moveField(action.fieldId, action.step); break
      case 'field-type': {
        const { fieldId, type } = action
        const held = [...store.doc.dayFields, ...store.doc.trackFields].find((f) => f.id === fieldId)
        if (held === undefined || held.type === type) break
        const n = store.fieldValueCount(fieldId)
        // nothing to lose, nothing to ask
        if (n === 0) { store.retypeField(fieldId, type); break }
        ask(t('Change the type?'), n === 1 ? t('This change will delete 1 value.') : t('This change will delete {n} values.', { n: String(n) }),
          t('Change'), () => { store.retypeField(fieldId, type) })
        break
      }
      case 'field-remove': {
        const { fieldId } = action
        const held = [...store.doc.dayFields, ...store.doc.trackFields].find((f) => f.id === fieldId)
        if (held === undefined) break
        // a plain question, with no count (notes 262)
        ask(t('Delete the row “{name}”?', { name: held.name }), '', t('Delete'), () => { store.removeField(fieldId) })
        break
      }
      default: break
    }
  }

  /** The camp's Tracks, in a modal list: add, rename (double-click), reorder
   *  (drag, or the icons above the list), remove. Every change is written at
   *  once, so the dirty flag and the autosave follow; the board does not
   *  repaint until the dialog closes. OK keeps the visit as ONE undo entry —
   *  `beginMenu` / `endMenu`, the context menu's own mechanism — and Cancel
   *  takes all of it back. Removing a Track that holds activities asks first,
   *  at the button, where refusing leaves everything as it was (notes 261, 264,
   *  269, amended by Julien after the first browser pass). */
  function openTracksDialog(): void {
    if (store.mode !== 'edit' || tracksOpen) return
    store.beginMenu()
    tracksOpen = true
    let selected = store.doc.tracks[0].id
    let dragging: string | null = null

    const dialog = document.createElement('dialog')
    dialog.className = 'picasso-dialog picasso-tracks-dialog'
    const icon = (glyph: string, tone: string, label: string): HTMLButtonElement => {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = `picasso-tracks-icon picasso-tracks-icon-${tone}`
      button.textContent = glyph
      button.title = label
      button.setAttribute('aria-label', label)
      return button
    }
    const add = icon('+', 'add', t('Add a column'))
    const remove = icon('−', 'remove', t('Remove the column'))
    const up = icon('▲', 'move', t('Move the column up'))
    const down = icon('▼', 'move', t('Move the column down'))
    const tools = el('div', 'picasso-tracks-tools')
    tools.append(el('h2', 'picasso-tracks-title', t('Columns')), add, remove, up, down)
    const list = el('ul', 'picasso-tracks-list')
    const hint = el('p', 'picasso-tracks-hint', t('The last column cannot be removed.'))
    const cancel = document.createElement('button')
    cancel.type = 'button'
    cancel.textContent = t('Cancel')
    const ok = document.createElement('button')
    ok.type = 'button'
    ok.textContent = t('OK')
    const actions = el('div', 'picasso-dialog-actions')
    actions.append(cancel, ok)
    dialog.append(tools, list, hint, actions)

    const indexOf = (id: string) => store.doc.tracks.findIndex((x) => x.id === id)

    function paintTracks(): void {
      const tracks = store.doc.tracks
      if (indexOf(selected) < 0) selected = tracks[0].id
      list.replaceChildren()
      for (const track of tracks) {
        const row = el('li', track.id === selected ? 'picasso-tracks-row picasso-tracks-on' : 'picasso-tracks-row')
        row.draggable = true
        row.dataset.trackId = track.id
        const name = el('span', track.label === '' ? 'picasso-tracks-name picasso-tracks-unnamed' : 'picasso-tracks-name', track.label === '' ? t('(unnamed)') : track.label)
        row.append(el('span', 'picasso-tracks-grip', '⠿'), name)
        row.addEventListener('click', () => { selected = track.id; paintTracks() })
        row.addEventListener('dblclick', () => { selected = track.id; paintTracks(); rename(track.id) })
        row.addEventListener('dragstart', (event) => { dragging = track.id; event.dataTransfer?.setData('text/plain', track.id) })
        row.addEventListener('dragover', (event) => { if (dragging !== null) { event.preventDefault(); row.classList.add('picasso-tracks-over') } })
        row.addEventListener('dragleave', () => { row.classList.remove('picasso-tracks-over') })
        row.addEventListener('drop', (event) => {
          event.preventDefault()
          if (dragging !== null) { store.moveTrack(dragging, indexOf(track.id)); selected = dragging }
          dragging = null
          paintTracks()
        })
        row.addEventListener('dragend', () => { dragging = null; paintTracks() })
        list.append(row)
      }
      const at = indexOf(selected)
      const last = tracks.length === 1
      remove.disabled = last
      up.disabled = at <= 0
      down.disabled = at >= tracks.length - 1
      hint.hidden = !last
    }

    /** The name of a Track, edited where it stands. */
    function rename(id: string): void {
      const row = list.querySelector<HTMLElement>(`[data-track-id="${CSS.escape(id)}"] .picasso-tracks-name`)
      const track = store.doc.tracks.find((x) => x.id === id)
      if (row === null || track === undefined) return
      const input = document.createElement('input')
      input.type = 'text'
      input.className = 'picasso-tracks-input'
      input.value = track.label
      let done = false
      const finish = (write: boolean): void => {
        if (done) return
        done = true
        if (write) store.renameTrack(id, input.value)
        paintTracks()
      }
      input.addEventListener('keydown', (event) => {
        event.stopPropagation()
        if (event.key === 'Enter') { event.preventDefault(); finish(true) }
        else if (event.key === 'Escape') { event.preventDefault(); finish(false) }
      })
      input.addEventListener('blur', () => { finish(true) })
      row.replaceChildren(input)
      input.focus()
      input.select()
    }

    add.addEventListener('click', () => {
      // after the selected one, rather than only at the end
      const id = store.addTrack('', indexOf(selected) + 1)
      if (id === null) return
      selected = id
      paintTracks()
      rename(id)
    })
    const removeSelected = (): void => {
      const id = selected
      const at = indexOf(id)
      if (!store.removeTrack(id)) return
      selected = store.doc.tracks[Math.min(at, store.doc.tracks.length - 1)].id
      paintTracks()
    }
    remove.addEventListener('click', () => {
      // the question comes now, while refusing still leaves the Track in the list
      const held = store.doc.activities.filter((a) => a.trackId === selected).length
      if (held === 0) { removeSelected(); return }
      ask(t('Remove the column?'),
        held === 1 ? t('This column holds 1 activity, which goes with it.') : t('This column holds {n} activities, which go with it.', { n: String(held) }),
        t('Remove'), removeSelected)
    })
    up.addEventListener('click', () => { store.moveTrack(selected, indexOf(selected) - 1); paintTracks() })
    down.addEventListener('click', () => { store.moveTrack(selected, indexOf(selected) + 1); paintTracks() })

    const finishVisit = (keep: boolean): void => {
      if (keep) store.endMenu()
      else store.cancelMenu()
      tracksOpen = false
      dialog.close()
      render()
    }
    ok.addEventListener('click', () => { finishVisit(true) })
    cancel.addEventListener('click', () => { finishVisit(false) })
    // Escape is Cancel
    dialog.addEventListener('cancel', (event) => { event.preventDefault(); finishVisit(false) })
    dialog.addEventListener('close', () => { dialog.remove() })
    view.append(dialog)
    paintTracks()
    dialog.showModal()
  }

  /** A Day at an end of the camp. At the front it pushes every column right by
   *  the new Day's, which the repaint is told, or the reader would find the
   *  board showing another Day. */
  function addDayAt(at: 'start' | 'end'): void {
    carriedColumns = at === 'start' ? store.doc.tracks.length : 0
    store.addDay(at)
    carriedColumns = 0
  }

  /** Deleting the first or last Day. An empty one goes without a word; one
   *  holding activities says how many go with it — undo is a net only for a
   *  hand that notices (notes 251). */
  function askRemoveDay(at: 'start' | 'end'): void {
    const held = store.dayActivityCount(at)
    const remove = (): void => { store.removeDay(at) }
    if (held === 0) { remove(); return }
    ask(t('Delete this day?'),
      held === 1 ? t('This day holds 1 activity, which goes with it.') : t('This day holds {n} activities, which go with it.', { n: String(held) }),
      t('Delete'), remove)
  }

  /** A modal question with two buttons. */
  function ask(title: string, text: string, yes: string, onYes: () => void): void {
    const dialog = document.createElement('dialog')
    dialog.className = 'picasso-dialog'
    dialog.append(el('h2', 'picasso-dialog-title', title))
    if (text !== '') dialog.append(el('p', 'picasso-dialog-text', text))
    const cancel = document.createElement('button')
    cancel.textContent = t('Cancel')
    const confirm = document.createElement('button')
    confirm.textContent = yes
    const actions = el('div', 'picasso-dialog-actions')
    actions.append(cancel, confirm)
    dialog.append(actions)
    cancel.addEventListener('click', () => { dialog.close() })
    confirm.addEventListener('click', () => { dialog.close(); onYes() })
    dialog.addEventListener('close', () => { dialog.remove() })
    view.append(dialog)
    dialog.showModal()
  }

  /** The dialog that declares a row: a title and a kind, which is all a row
   *  cannot be made without. Enter creates, Escape abandons, an empty title
   *  is refused with the card's shake and ring (notes 260). The scope was
   *  chosen by the menu item, and cannot change afterwards. */
  function askNewField(scope: 'day' | 'track'): void {
    const dialog = document.createElement('dialog')
    dialog.className = 'picasso-dialog picasso-field-dialog'
    const form = document.createElement('form')
    form.method = 'dialog'
    const name = document.createElement('input')
    name.type = 'text'
    name.autocomplete = 'off'
    const kind = document.createElement('select')
    for (const [value, label] of [['text', t('Free text')], ['responsible', t('A responsible')], ['team', t('A team')]] as const) {
      const option = document.createElement('option')
      option.value = value
      option.textContent = label
      kind.append(option)
    }
    const titled = el('label', '', t('Title'))
    titled.append(name)
    const kinded = el('label', '', t('Kind'))
    kinded.append(kind)
    const cancel = document.createElement('button')
    cancel.type = 'button'
    cancel.textContent = t('Cancel')
    const create = document.createElement('button')
    create.type = 'submit'
    create.textContent = t('Create')
    const actions = el('div', 'picasso-dialog-actions')
    actions.append(cancel, create)
    form.append(el('h2', 'picasso-dialog-title', t('New row')), titled, kinded, actions)
    dialog.append(form)
    cancel.addEventListener('click', () => { dialog.close() })
    // the ring is the state and stays until the next keystroke; the shake only says it
    name.addEventListener('input', () => { name.classList.remove('activity-card-refused') })
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      if (name.value.trim() === '') {
        name.classList.remove('activity-card-refused')
        void name.offsetWidth
        name.classList.add('activity-card-refused')
        name.focus()
        return
      }
      const id = store.addField(scope, name.value, kind.value as FieldType)
      dialog.close()
      // the new row appears with its name in place and its first cell ready
      const first = id === null ? undefined : layout.headerRows.find((r) => r.fieldId === id)?.cells.find((c) => c.edit !== undefined)?.edit
      if (first !== undefined) store.openCell(first)
    })
    dialog.addEventListener('close', () => { dialog.remove() })
    view.append(dialog)
    dialog.showModal()
    name.focus()
  }

  function doMenuAction(action: MenuAction, spot: BoardSpot): void {
    switch (action.kind) {
      case 'edit': store.openEditor(store.selection.ids); break
      case 'set': store.setReference(action.field, action.id); break
      case 'toggle': store.toggleReference(action.field, action.id, action.on); break
      case 'cut': store.cutSelection(); break
      case 'copy': store.copySelection(); break
      case 'paste': store.pasteAt(spot); break
      case 'extend': store.spanSelection('right'); break
      case 'contract': store.spanSelection('left'); break
      case 'delete': store.deleteSelection(); break
      case 'create': store.createHere(spot); break
      case 'help': case 'setting': break
    }
  }

  view.addEventListener('pointermove', (event) => {
    if (grab === null) return
    // `copy` is read LIVE, because it may flip half way through a drag
    // (Ctrl, never Alt — notes 20). This slice carries it and copies nothing.
    grab.pointer = { clientX: event.clientX, clientY: event.clientY }
    grab.mods = { copy: copying(event) }
    follow()
    keepUp()
  })

  view.addEventListener('pointerup', (event) => {
    if (grab === null) return
    // Ctrl as it is AT THE DROP is the one that counts (notes 20), and it may
    // have changed since the last movement without the hand moving at all.
    store.pointerAt(pointIn(grab.metrics, grab.pointer), { copy: copying(event) })
    // a hand that never travelled made a click, and the click it was waiting
    // to make is made now (see `deferred`)
    const travelled = store.preview?.crossedThreshold === true
    const waiting = grab.deferred
    // the DOM first, the document second: the commit repaints, and tearing
    // down afterwards would be tearing down nodes that are already gone
    letGo()
    store.commitGesture()
    if (waiting !== null && !travelled) store.clickBoard(waiting)
  })

  // The system taking the pointer back is not a drop. Neither is losing the
  // window — that one is caught beside the held keys, further down.
  view.addEventListener('pointercancel', () => { abandon() })
  // Capture can also be revoked WITHOUT a `pointercancel` — the element
  // leaving the document, the browser deciding the gesture is no longer
  // ours. The hand is then no longer heard and the drag cannot be finished,
  // so it is abandoned rather than left half-held. A normal drop reaches
  // here too, since releasing the capture is what ends it, but `letGo` has
  // already cleared the gesture by then and `abandon` finds nothing to do.
  view.addEventListener('lostpointercapture', () => { abandon() })

  /** What the store says should be on screen: a dashed outline where the
   *  gesture would land, and — for a move, which is the only gesture
   *  carrying anything — a clone at the free offset. Those two, and nothing
   *  else. */
  function showPreview(): void {
    const shown = store.preview
    if (grab === null || shown === null) return
    // under the threshold this is still a click, and a click shows nothing
    if (!shown.crossedThreshold) return
    // A resize is its own picture, and so is the whole-day extend: an outline
    // at the hours the edge would leave, or the columns it would cover, and
    // no clone at all — what follows the hand is the box's own border, which
    // is already on screen (notes 85).
    if (shown.kind === 'resize-start' || shown.kind === 'resize-end' || shown.kind === 'span') {
      showLanding(grab, shown.landings[0])
      return
    }
    // a create has no box to clone either: what it shows is the outline of
    // the activity it would make, which is the whole of it
    if (shown.kind === 'create') { showCreating(grab, shown.outline, shown.landing); return }
    if (shown.kind === 'lasso') { showSweeping(grab, shown.rect, shown.ids); return }
    if (shown.kind === 'width') { showGuide(grab, shown.guideX, shown.width); return }
    // the only kind left is a move, and it carries a BLOCK: a clone of every
    // activity in hand at the same free offset, and an outline at each of
    // their landings
    if (shown.kind !== 'move') return
    const held = grab
    const [lead] = shown.landings
    if (lead === undefined) return
    for (const landed of shown.landings) {
      const node = boxOf(landed.activityId)
      if (node === null) continue
      floating(held, landed.activityId, node).style.transform =
        `translate(${shown.freeOffset.dx}px, ${shown.freeOffset.dy}px)`
      // Carried, the activity is faint where it was and solid where it is.
      // Copied, the clone is what will be CREATED and the original stays at
      // full strength: the first build moved the original and left the copy
      // behind, which read exactly backwards (notes 20, 75). Toggled, not
      // added, because Ctrl is read live and may flip half way through.
      node.classList.toggle('board-box-carried', !shown.copy)
    }
    shown.landings.forEach((landed, i) => showLanding(held, landed, i))
    // in words, for what a block and a copy make easy to miss: how many, and
    // that nothing is moving at all
    readout.textContent = [
      shown.copy ? t('Copy') : null,
      shown.landings.length > 1 ? t('{n} activities', { n: shown.landings.length }) : null,
      describe(lead.landing),
    ].filter((part) => part !== null).join(' · ')
  }

  /** The box the board draws for an activity, or null when it draws none. */
  function boxOf(activityId: string): HTMLElement | null {
    const node = board.querySelector(`.board-box[data-activity-id="${CSS.escape(activityId)}"]`)
    return node instanceof HTMLElement ? node : null
  }

  /** Where a gesture says it would land: the dashed rectangle, in pixels off
   *  the board's own content origin, and the same thing in words — a landing
   *  at the far edge of a wide board is not always something a reader can
   *  see. One function, because every gesture that lands somewhere says so
   *  the same way. */
  function showLanding(held: Grab, landed: PreviewLanding | undefined, index = 0): void {
    if (landed === undefined) return
    const { pxPerMinute } = held.metrics
    const edge = outlining(held, index)
    const left = edgeOf(held.metrics, landed.outline.column)
    edge.style.left = `${left}px`
    edge.style.width = `${edgeOf(held.metrics, landed.outline.column + landed.outline.span) - left}px`
    edge.style.top = `${landed.outline.offsetMinutes * pxPerMinute}px`
    edge.style.height = `${landed.outline.heightMinutes * pxPerMinute}px`
    readout.textContent = describe(landed.landing)
  }

  /**
   * A create in flight: a dashed outline where the new activity would be,
   * and its span in words. That is the whole of it — there is no clone and
   * no box going faint, because nothing exists yet to follow the hand or to
   * be left behind.
   */
  function showCreating(held: Grab, outline: Outline, landing: Landing): void {
    const { pxPerMinute } = held.metrics
    const edge = outlining(held)
    const left = edgeOf(held.metrics, outline.column)
    edge.style.left = `${left}px`
    edge.style.width = `${edgeOf(held.metrics, outline.column + outline.span) - left}px`
    edge.style.top = `${outline.offsetMinutes * pxPerMinute}px`
    edge.style.height = `${outline.heightMinutes * pxPerMinute}px`
    // in words too: on a board as wide as a camp, "all day" versus "one
    // patrol" is not always something a reader can see
    readout.textContent = describe(landing)
  }

  /**
   * A column's edge in flight: a guide line where the edge would be left and
   * the width beside it. Nothing reflows until the release — the dragged
   * handle sits in the very band a live reflow would repaint, and replacing it
   * would kill the pointer capture (notes 68, 232). The line goes in the
   * body, above the time axis, since the axis's own edge may sit under it.
   */
  function showGuide(held: Grab, guideX: number, width: number): void {
    let guide = held.outlines[0]
    if (!guide) {
      guide = el('div', 'board-guide')
      guide.append(el('span', 'board-guide-width'))
      held.cols.parentElement?.append(guide)
      held.outlines[0] = guide
    }
    guide.style.left = `${(held.cols as HTMLElement).offsetLeft + guideX}px`
    const said = t('{n} characters', { n: width })
    guide.firstElementChild!.textContent = said
    readout.textContent = t('Column width: {n} characters', { n: width })
  }

  /**
   * A lasso in flight: the rectangle, and a ring on everything it would take
   * hold of on top of what is already selected. Only classes on boxes that
   * are already there — nothing repaints, so the pointer capture survives
   * (notes 68) — and `letGo` puts them back to what the store says.
   */
  function showSweeping(held: Grab, rect: BoardRect, ids: readonly string[]): void {
    const sweep = held.outlines[0] ?? (held.outlines[0] = held.cols.appendChild(el('div', 'board-lasso')))
    sweep.style.left = `${rect.left}px`
    sweep.style.top = `${rect.top}px`
    sweep.style.width = `${rect.right - rect.left}px`
    sweep.style.height = `${rect.bottom - rect.top}px`
    markSelection(board, [...store.selection.ids, ...ids])
  }

  /** The clone that follows the hand, made at the first real movement
   *  rather than at the grab: a click must create nothing at all. It is a
   *  copy of the box, taken out of the grid and placed absolutely, so that
   *  moving it is one `transform` and never a re-layout. One per activity in
   *  hand, found again by its id on every later point. */
  function floating(held: Grab, activityId: string, node: HTMLElement): HTMLElement {
    const made = held.clones.get(activityId)
    if (made) return made
    const rect = node.getBoundingClientRect()
    const clone = node.cloneNode(true) as HTMLElement
    clone.className = `${node.className} board-box-float`
    clone.classList.remove('board-box-sel', 'board-box-carried')
    delete clone.dataset.activityId
    clone.style.left = `${rect.left + scrolledX() - held.metrics.originX}px`
    clone.style.top = `${rect.top + scrolledY() - held.metrics.originY}px`
    clone.style.width = `${rect.width}px`
    clone.style.height = `${rect.height}px`
    clone.style.margin = '0'
    clone.style.gridColumn = ''
    held.cols.append(clone)
    held.clones.set(activityId, clone)
    return clone
  }

  function outlining(held: Grab, index = 0): HTMLElement {
    const made = held.outlines[index]
    if (made) return made
    const edge = el('div', 'board-outline')
    held.cols.append(edge)
    held.outlines[index] = edge
    return edge
  }

  /** The landing in words: the Day, the timeline, the hours. */
  function describe(landing: Landing): string {
    const day = layout.days.find((d) => d.dayId === landing.dayId)
    const column = layout.columns.find((c) => c.dayId === landing.dayId && c.trackId === landing.trackId)
    const where = landing.trackId === null ? t('All day') : column?.trackLabel ?? ''
    return [
      day === undefined ? null : t('Day {n}', { n: day.ordinal }),
      where === '' ? null : where,
      `${landing.start}–${landing.end}`,
    ].filter((part) => part !== null).join(' · ')
  }

  /** Take the gesture's furniture off the board. The document is not this
   *  function's business: a drop commits, an abandon does not, and both end
   *  up here. */
  function letGo(): void {
    if (grab === null) return
    // every ending comes through here — a drop, Escape, a lost window, a
    // pointer the system took back — so this is the one place the scrolling
    // has to stop
    if (grab.scrolling !== null) cancelAnimationFrame(grab.scrolling)
    for (const clone of grab.clones.values()) clone.remove()
    for (const outline of grab.outlines) outline.remove()
    grab.node.classList.remove('board-box-dragging', 'board-box-sizing', 'board-sweeping', 'board-grip-dragging')
    // a block fades every member, not only the one under the hand
    for (const faint of board.querySelectorAll('.board-box-carried')) faint.classList.remove('board-box-carried')
    // cleared BEFORE the capture is released, not after: releasing it is
    // what fires `lostpointercapture`, and that listener abandons whatever
    // gesture it finds. Leaving this one in hand there would turn every
    // normal drop into an abandoned drag.
    const { node, pointerId } = grab
    grab = null
    try { node.releasePointerCapture(pointerId) } catch { /* already released */ }
    readout.textContent = ''
    // a lasso rings what it WOULD take as it sweeps; an abandoned one must
    // leave the rings as the store has them (a drop re-marks on its own)
    markSelection(board, store.selection.ids)
  }

  /** Ctrl pressed or let go in the middle of a drag, with the hand still: the
   *  modifier is read LIVE, so the preview and the drop change their mind
   *  with it (notes 20). It means something for a move and nothing for an
   *  edge or an extend — which do not read it. */
  function keyed(event: KeyboardEvent): void {
    if (grab === null || !COPY_KEYS.has(event.key.toLowerCase())) return
    grab.mods = { copy: copying(event) }
    follow()
  }

  /** Escape, a pointer the system took back, a window that lost focus: the
   *  activity goes back where it was, which costs nothing, because a gesture
   *  writes only when it is let go of. */
  function abandon(): void {
    if (grab === null) return
    letGo()
    store.cancelGesture()
  }

  /** Tell the gesture where the pointer is and show what it answers. Called
   *  on every movement — and on every frame of an autoscroll, with the very
   *  same pointer position, which then means a different place on the grid
   *  because the grid has moved under it. */
  function follow(): void {
    if (grab === null) return
    store.pointerAt(pointIn(grab.metrics, grab.pointer), grab.mods)
    showPreview()
  }

  /**
   * Bring the board to meet a hand held at its edge, and keep it coming
   * until the hand leaves the edge or lets go.
   *
   * The rectangle read each frame is the board's WINDOW, not the gesture's
   * metrics: where the viewport is has nothing to do with where its content
   * is, and the metrics — measured once, scroll-independent by construction
   * — are never read again (notes 70). What makes this safe is that
   * `follow()` re-states the same pointer position rather than adding to
   * it: the activity must not creep while the leader holds still.
   */
  /** Where the board is scrolled now, against the limits taken at the grab. */
  const roomOf = (scrolling: Element, held: Grab): ScrollRoom => ({
    left: scrolling.scrollLeft, top: held.vertical ? scrolling.scrollTop : 0,
    maxLeft: held.maxLeft, maxTop: held.vertical ? held.maxTop : 0,
  })

  function keepUp(): void {
    if (grab === null || grab.scrolling !== null) return
    const tick = () => {
      const held = grab
      const scrolling = scroller()
      if (held === null || scrolling === null) return
      held.scrolling = null
      const box = scrolling.getBoundingClientRect()
      const by = autoscrollBy(box, held.pointer, roomOf(scrolling, held))
      if (by.dx === 0 && by.dy === 0) return
      scrolling.scrollBy(by.dx, by.dy)
      // the hand has not moved; the grid has
      follow()
      held.scrolling = requestAnimationFrame(tick)
    }
    const scrolling = scroller()
    if (scrolling === null) return
    const by = autoscrollBy(scrolling.getBoundingClientRect(), grab.pointer, roomOf(scrolling, grab))
    if (by.dx === 0 && by.dy === 0) return
    grab.scrolling = requestAnimationFrame(tick)
  }

  /** The board's own scroller, which the metrics are measured against. */
  const scroller = (): Element | null => board.querySelector('.board')
  const scrolledX = (): number => scroller()?.scrollLeft ?? 0
  const scrolledY = (): number => scroller()?.scrollTop ?? 0

  /** Everything a gesture needs to know about the board, read once. */
  function measure(cols: Element, spanMinutes = layout.spanMinutes): BoardMetrics {
    const rect = cols.getBoundingClientRect()
    // the columns' real edges, as the layout engine placed them
    const edges: number[] = []
    for (const col of cols.querySelectorAll('.board-col')) {
      const at = col.getBoundingClientRect()
      if (edges.length === 0) edges.push(at.left - rect.left)
      edges.push(at.right - rect.left)
    }
    const body = cols.parentElement?.getBoundingClientRect().height ?? 0
    return {
      // scroll-independent on purpose: see BoardMetrics
      originX: rect.left + scrolledX(),
      originY: rect.top + scrolledY(),
      columnEdges: edges,
      pxPerMinute: spanMinutes > 0 && body > 0 ? body / spanMinutes : 1,
    }
  }

  /** A pointer event in the board's own content space. */
  const pointIn = (metrics: BoardMetrics, event: { clientX: number; clientY: number }): BoardPoint => ({
    x: event.clientX + scrolledX() - metrics.originX,
    y: event.clientY + scrolledY() - metrics.originY,
  })

  function viewOptions() {
    return { mode: store.mode, names: dateNames() }
  }

  /** The Board as the store now describes it, and the geometry it was drawn
   *  from — kept, because reading a pointer back into a Day and a time asks
   *  the same question the painter just answered. */
  function paint(): HTMLElement {
    layout = layoutBoard(store.doc, viewOptions())
    return paintBoard(layout, { selected: store.selection.ids, mode: store.mode })
  }

  /** Bring the screen back in line with the store. A changed document or
   *  mode is a new geometry and so a new board; a changed selection is a
   *  class on boxes that are already there — see `markSelection` for why
   *  that distinction is worth making rather than always repainting. */
  /**
   * Bring the selected activity into view, if the board has carried it off
   * the edge of the window.
   *
   * A camp is far wider than a screen and the grid is taller than most
   * windows, so an arrow can perfectly well select — or `D`+arrow MOVE —
   * something nobody can see, which is editing blind: Julien found it at
   * once. `nearest` is what makes this safe to call on every change rather
   * than only on the keyboard's: a box already on screen is already nearest,
   * so a click, which lands on something visible by definition, scrolls
   * nothing.
   *
   * Never during a gesture. The hand is the authority on where the board is
   * then, and `keepUp` is already moving it.
   */
  function reveal(): void {
    if (grab !== null) return
    const id = store.selection.ids[0]
    if (id === undefined) return
    const box = board.querySelector(`.board-box[data-activity-id="${CSS.escape(id)}"]`)
    if (!(box instanceof HTMLElement)) return
    // The time axis and the header are STICKY: they sit over the scroller's
    // own top and left edges, so a box brought flush against those edges
    // arrives underneath them and only its border shows. Going down or right
    // there is nothing in the way and `nearest` was already right; going up
    // or left it was off by exactly the width of the axis and the height of
    // the header. `scroll-margin` is the browser's own word for "this box's
    // useful edge is not its real edge", which keeps the arithmetic — and
    // "already visible means do nothing" — where it belongs.
    const head = board.querySelector('.board-head')
    const axis = board.querySelector('.board-axis')
    box.style.scrollMarginTop = `${head === null ? 0 : head.getBoundingClientRect().height}px`
    box.style.scrollMarginLeft = `${axis === null ? 0 : axis.getBoundingClientRect().width}px`
    box.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }

  /** Everything of a layout that moves a pixel: a column's width, the axis's,
   *  a row's height and span, and how many columns there are. */
  const shapeOf = (l: BoardLayout): string =>
    JSON.stringify([l.columns.map((c) => c.width), l.axisWidth, l.rowHeight, l.slotMinutes, l.spanMinutes, l.phantomDays?.length ?? 0])

  /** True while the Tracks dialog is open: the data is ahead of the paint, and
   *  the board repaints once, on close (notes 264). */
  let tracksOpen = false
  /** Columns a Day added at the front has pushed the rest by, for one repaint. */
  let carriedColumns = 0

  function render(): void {
    if (tracksOpen) return
    // Nothing repaints between the grab and the drop: the element being
    // dragged holds the pointer capture, and replacing it would kill the
    // gesture at the next movement (notes 68). The store refuses everything
    // that could ask for one; this is the belt beside that brace.
    if (grab !== null || (store.doc === painted.doc && store.mode === painted.mode)) {
      markSelection(board, store.selection.ids)
      reveal()
      syncCard()
      syncCell()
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
    const wasLayout = layout
    const wasCols = board.querySelector<HTMLElement>('.board-cols')
    const next = paint()
    // Only a change of SHAPE moves the pixels a scroll points at, so only then
    // is the old board measured — before it leaves the document — and the new
    // one after: two forced layouts are not paid on every edit.
    const reshaped = wasCols !== null && shapeOf(wasLayout) !== shapeOf(layout)
    const before = reshaped ? measure(wasCols, wasLayout.spanMinutes) : null
    board.replaceWith(next)
    board = next
    const now = next.querySelector('.board')
    if (now) { now.scrollLeft = left; now.scrollTop = top }
    // A change of the board's SHAPE — a column's width, the rows' span or
    // height — moves every pixel offset, so the same scroll would point
    // somewhere else. The leftmost visible column and the topmost visible
    // minute stay where they are (notes 243).
    const nowCols = next.querySelector<HTMLElement>('.board-cols')
    if (now && before !== null && nowCols !== null) {
      const after = measure(nowCols)
      const moved = after.columnEdges.length !== before.columnEdges.length
        || after.columnEdges.some((edge, i) => Math.abs(edge - before.columnEdges[i]) > 0.5)
        || Math.abs(after.pxPerMinute - before.pxPerMinute) > 1e-6
      if (moved) {
        // a Day added in front pushes everything right: the same Day stays in view
        now.scrollLeft = edgeOf(after, columnPosition(before, left) + carriedColumns)
        now.scrollTop = (top / before.pxPerMinute) * after.pxPerMinute
      }
    }
    // after the scroll is carried over, so that what the reader was looking
    // at is the starting point and only a selection off-screen moves it
    reveal()
    syncCard()
    syncCell()
  }

  /** The card on screen: its node, and the session it was built for — told
   *  apart by the activities it is about, since every key makes a new
   *  session value. */
  let card: {
    node: HTMLElement
    ids: readonly string[]
    head: HTMLElement
    number: HTMLElement
    list: HTMLElement
    /** The name's and the Category's input, and the box the list floats under
     *  when that field is the one searching. A list field has rows instead. */
    inputs: Record<'label' | 'category', HTMLInputElement>
    holders: Record<'label' | 'category', HTMLElement>
    /** A list field's rows — one per entry and a blank one — in the column
     *  that holds them. Grown and shrunk at the tail only. */
    lists: Record<ListField, { column: HTMLElement; rows: CardRow[] }>
    box: HTMLElement | null
    cols: HTMLElement
    /** The card's height when it was last placed: a row more can push it off
     *  the bottom of the board. */
    height: number
  } | null = null

  /** One row of a list field: the holder the suggestion list hangs under, its
   *  input, and the ✕ that takes it away (idle on the blank row). */
  interface CardRow { item: HTMLElement; input: HTMLInputElement; remove: HTMLButtonElement }

  /** The widest a suggestion list gets, in rows; the room on screen caps it
   *  further, and below two rows a list stops being one (notes 172). */
  const LIST_MIN_ROWS = 2

  /** How long a closing card stays on screen. The animation is CSS and the
   *  removal is a timer, so that an animation which never runs can leave
   *  nothing invisible behind (notes 175, 183). */
  const CARD_CLOSING_MS = 160

  // ── a header cell, edited where it stands ──

  /** The input over the cell being edited, the node it sits in, and the
   *  list — which lives on the page, not in the band: the band is sticky and
   *  clips what overflows it. Told apart by the target, since every key makes
   *  a new session value. */
  let cellEditor: { key: string; node: HTMLElement; input: HTMLInputElement; list: HTMLElement } | null = null

  function syncCell(): void {
    // a repaint of the board takes the input with it; the session lives on
    if (cellEditor !== null && !board.contains(cellEditor.node)) { cellEditor.list.remove(); cellEditor = null }
    const session = store.cell
    if (session === null) { closeCellEditor(); return }
    const key = JSON.stringify(session.target)
    if (cellEditor !== null && cellEditor.key === key) { updateCell(session); return }
    closeCellEditor()
    openCellEditor(session, key)
  }

  function closeCellEditor(): void {
    if (cellEditor === null) return
    cellEditor.list.remove()
    cellEditor.input.remove()
    cellEditor = null
  }

  /** The node showing `key`: each drawn cell has a target of its own, so there
   *  is one. */
  function cellNodeFor(key: string): HTMLElement | null {
    return [...board.querySelectorAll<HTMLElement>('[data-cell], [data-label-cell]')]
      .find((n) => (n.dataset.cell ?? n.dataset.labelCell) === key) ?? null
  }

  function openCellEditor(session: CellSession, key: string): void {
    const node = cellNodeFor(key)
    if (node === null) return
    const input = el('input', 'cell-input') as HTMLInputElement
    input.type = 'text'
    input.spellcheck = false
    input.autocomplete = 'off'
    input.setAttribute('aria-label', t('Header cell'))
    const list = el('ul', 'activity-card-list cell-list')
    list.hidden = true
    list.addEventListener('mousedown', (event) => {
      event.preventDefault()
      const row = event.target instanceof Element ? event.target.closest<HTMLElement>('.activity-card-row[data-index]') : null
      if (row !== null) store.cellPress({ kind: 'pick', index: Number(row.dataset.index) })
    })
    input.addEventListener('input', () => { store.cellPress({ kind: 'text', value: input.value }) })
    // the cell's keys, and ONLY the cell's: nothing typed here reaches the
    // board's keymap, as with the card
    input.addEventListener('keydown', (event) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 's') {
        event.preventDefault()
        event.stopPropagation()
        if (!event.repeat) { store.commitCell(); void mounted?.save() }
        return
      }
      event.stopPropagation()
      const plain = !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey
      if (plain && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
        if ((store.cell?.suggestions?.length ?? 0) > 0) {
          event.preventDefault()
          store.cellPress({ kind: 'move', step: event.key === 'ArrowDown' ? 1 : -1 })
        }
      } else if (event.key === 'Escape') { event.preventDefault(); store.cellPress({ kind: 'escape' }) }
      else if (event.key === 'Tab') { event.preventDefault(); store.cellPress({ kind: 'tab', step: event.shiftKey ? -1 : 1 }) }
      else if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); store.cellPress({ kind: 'enter' }) }
    })
    // the cell the hand is in must be on screen, clear of the sticky corner
    const corner = board.querySelector('.board-corner')
    node.style.scrollMarginLeft = `${corner === null ? 0 : corner.getBoundingClientRect().width}px`
    node.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    node.append(input)
    document.body.append(list)
    cellEditor = { key, node, input, list }
    input.value = session.draft
    input.focus()
    input.select()
    showCellList(session)
  }

  function updateCell(session: CellSession): void {
    if (cellEditor === null) return
    if (cellEditor.input.value !== session.draft) cellEditor.input.value = session.draft
    if (document.activeElement !== cellEditor.input) cellEditor.input.focus()
    showCellList(session)
  }

  /** What a reference list's special rows say. */
  function cellEntryText(entry: Entry, session: CellSession): string {
    if (entry.kind === 'create') return t('create “{name}”', { name: entry.label })
    if (entry.kind === 'clear') return session.kind === 'team' ? t('no team') : t('no responsible')
    return entry.label
  }

  /** The list under the input, on the page: below it, or above when that side
   *  has more room, capped by rows and by that room. */
  function showCellList(session: CellSession): void {
    if (cellEditor === null) return
    const { list, input } = cellEditor
    const rows = session.suggestions ?? []
    list.replaceChildren()
    list.hidden = rows.length === 0
    if (list.hidden) return
    rows.forEach((row, i) => {
      const item = el('li', i === session.highlighted ? 'activity-card-row activity-card-row-on' : 'activity-card-row')
      item.setAttribute('role', 'option')
      item.dataset.index = String(i)
      item.append(el('span', 'activity-card-row-text', cellEntryText(row, session)))
      list.append(item)
    })
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
    const at = input.getBoundingClientRect()
    list.style.maxHeight = 'none'
    list.style.left = `${Math.max(0, Math.min(at.left, window.innerWidth - 12 * rem))}px`
    list.style.width = `${Math.max(at.width, 12 * rem)}px`
    const rowHeight = (list.firstElementChild as HTMLElement).offsetHeight || 28
    const below = window.innerHeight - at.bottom
    const flip = at.top > below
    const fit = Math.max(LIST_MIN_ROWS, Math.min(LIST_ROWS, Math.floor(Math.max(below, at.top) / rowHeight) - 1))
    list.style.maxHeight = `${fit * rowHeight}px`
    list.style.top = flip ? 'auto' : `${at.bottom + 2}px`
    list.style.bottom = flip ? `${window.innerHeight - at.top + 2}px` : 'auto'
    list.querySelector('.activity-card-row-on')?.scrollIntoView({ block: 'nearest' })
  }

  /** Bring the card in line with the store's session: build it when one has
   *  opened, let it go when it has closed. The text being typed is the
   *  input's own — nothing here writes into it while a session lasts. */
  function syncCard(): void {
    // a repaint of the board takes the card with it; the session lives on
    if (card !== null && !board.contains(card.node)) card = null
    const session = store.editor
    if (session === null) {
      if (card !== null) closeCard()
      return
    }
    if (card !== null && card.ids === session.activityIds) { updateCard(session); return }
    if (card !== null) closeCard()
    openCard(session)
  }

  function closeCard(): void {
    if (card === null) return
    const node = card.node
    card = null
    node.classList.add('activity-card-closing')
    node.querySelectorAll('input').forEach((input) => { input.setAttribute('disabled', '') })
    setTimeout(() => { node.remove() }, CARD_CLOSING_MS)
  }

  /** Add a row to a list field's column; set by `openCard`, which owns the
   *  column's closure over the card being built. */
  let growList: (name: ListField, title: string) => CardRow = () => { throw new Error('picasso: no card open') }

  function openCard(session: EditorSession): void {
    const id = session.activityIds[session.activityIds.length - 1]
    const box = board.querySelector<HTMLElement>(`.board-box[data-activity-id="${CSS.escape(id)}"]`)
    const cols = board.querySelector<HTMLElement>('.board-cols')
    if (cols === null) return

    const node = el('div', 'activity-card')
    node.setAttribute('role', 'dialog')
    const head = el('div', 'activity-card-head')
    const number = el('span', 'activity-card-number')
    const list = el('ul', 'activity-card-list')
    list.hidden = true
    list.setAttribute('role', 'listbox')
    /** `row` is a list field's row, read when the event fires: a row is the
     *  place it holds in its column, and only the tail ever comes or goes. */
    const field = (name: EditorField, className: string, aria: string, row?: () => number | 'end'): HTMLInputElement => {
      const input = document.createElement('input')
      input.className = className
      input.type = 'text'
      input.value = session.draft[name]
      input.placeholder = session.mixed[name] ? '—' : ''
      input.setAttribute('aria-label', aria)
      input.autocomplete = 'off'
      input.addEventListener('input', () => { store.editorPress({ kind: 'text', value: input.value }) })
      input.addEventListener('focus', () => { store.editorPress({ kind: 'focus', field: name, ...(row === undefined ? {} : { row: row() }) }) })
      // a click opens the field's list; Tab, which only focuses, does not
      input.addEventListener('pointerdown', () => {
        store.editorPress({ kind: 'focus', field: name, open: true, ...(row === undefined ? {} : { row: row() }) })
        // a row is replaced by typing over it: all of it selected, once the
        // click has placed its caret
        if (row !== undefined) setTimeout(() => { if (document.activeElement === input) input.select() })
      })
      return input
    }
    const input = field('label', 'activity-card-name', t('Name'))
    const close = el('button', 'activity-card-close', '✕')
    close.setAttribute('type', 'button')
    close.setAttribute('aria-label', t('Close'))
    head.append(number, input, close)
    node.append(head)
    const inputs = { label: input } as Record<'label' | 'category', HTMLInputElement>
    const holders = { label: head } as Record<'label' | 'category', HTMLElement>
    const lists = {} as NonNullable<typeof card>['lists']
    // the three reference rows; each ↗ is inert for now and points at the
    // editor of its own entity (notes 156)
    const rows: [Exclude<EditorField, 'label'>, string][] = [['category', t('Category')], ['responsible', t('Responsible')], ['team', t('Team')]]
    for (const [name, title] of rows) {
      const row = el('div', 'activity-card-field')
      const goto = el('button', 'activity-card-goto', '↗')
      goto.setAttribute('type', 'button')
      goto.setAttribute('tabindex', '-1')
      goto.setAttribute('aria-label', t('Edit {what}', { what: title }))
      // the ↗ sits beside the label, once for the whole field (notes 215)
      const labelled = el('span', 'activity-card-field-name')
      labelled.append(el('span', '', title), goto)
      if (isList(name)) {
        // one row per entry and a blank one
        const column = el('div', 'activity-card-items')
        lists[name] = { column, rows: [] }
        row.classList.add('activity-card-field-list')
        row.append(labelled, column)
      } else {
        inputs[name] = field(name, 'activity-card-input', title)
        holders[name] = row
        row.append(labelled, inputs[name])
      }
      node.append(row)
    }
    /** A row at the tail of `name`'s column. */
    growList = (name: ListField, title: string): CardRow => {
      const column = lists[name].column
      const item = el('div', 'activity-card-item')
      const input = field(name, 'activity-card-input', title, () => {
        const at = lists[name].rows.findIndex((r) => r.input === input)
        return at === lists[name].rows.length - 1 ? 'end' : at
      })
      const remove = el('button', 'activity-card-remove', '✕') as HTMLButtonElement
      remove.setAttribute('type', 'button')
      remove.setAttribute('tabindex', '-1')
      remove.setAttribute('aria-label', t('Remove'))
      // taking a row off must not take the focus from the field being worked in
      remove.addEventListener('mousedown', (event) => { event.preventDefault() })
      remove.addEventListener('click', () => {
        store.editorPress({ kind: 'remove', field: name, row: lists[name].rows.findIndex((r) => r.input === input) })
      })
      item.append(input, remove)
      column.append(item)
      const made = { item, input, remove }
      lists[name].rows.push(made)
      return made
    }
    // a click on the list must not take the focus from the field
    list.addEventListener('mousedown', (event) => {
      event.preventDefault()
      // and it takes the row it was pressed on
      const row = event.target instanceof Element ? event.target.closest<HTMLElement>('.activity-card-row[data-index]') : null
      if (row !== null) store.editorPress({ kind: 'pick', index: Number(row.dataset.index) })
    })
    close.addEventListener('click', () => { store.commitEditor() })
    // a press on the card's own furniture — a label, the space around a field —
    // puts the open list away, as Escape would, and keeps the focus where it is
    node.addEventListener('mousedown', (event) => {
      const target = event.target instanceof Element ? event.target : null
      if (target === null || target.closest('input, button, .activity-card-list') !== null) return
      event.preventDefault()
      if (store.editor?.suggestions != null) store.editorPress({ kind: 'escape' })
    })
    // The card's keys, and ONLY the card's: nothing typed here reaches the
    // board's keymap, which is how `N` and `Backspace` can be letters
    // (notes 154). Ctrl+Z and the like stay the field's own.
    node.addEventListener('keydown', (event) => {
      // saving is not a letter: it writes the name first, then the file
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 's') {
        event.preventDefault()
        // the window's own Ctrl+S must not save a second time
        event.stopPropagation()
        if (!event.repeat) { store.commitEditor(); void mounted?.save() }
        return
      }
      event.stopPropagation()
      const plain = !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey
      if (plain && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
        // with a list open the arrows walk it; closed, they walk the rows of a
        // list field and are otherwise the field's own
        if ((store.editor?.suggestions?.length ?? 0) > 0 || (store.editor !== null && isList(store.editor.field))) {
          event.preventDefault()
          store.editorPress({ kind: 'move', step: event.key === 'ArrowDown' ? 1 : -1 })
        }
      }
      // Delete takes a row off a list field, when it is the row and not the
      // text being typed that it is aimed at
      else if (plain && event.key === 'Delete' && store.editor !== null && isList(store.editor.field)
        && store.editor.suggestions === null) {
        event.preventDefault()
        store.editorPress({ kind: 'remove' })
      }
      // → completes only from the end of the text; elsewhere it moves the caret
      else if (plain && event.key === 'ArrowRight') {
        const typing = event.target as HTMLInputElement
        if ((store.editor?.suggestions?.length ?? 0) > 0 && typing.selectionStart === typing.value.length) {
          event.preventDefault()
          store.editorPress({ kind: 'complete' })
        }
      }
      else if (event.key === 'Escape') { event.preventDefault(); store.editorPress({ kind: 'escape' }) }
      else if (event.key === 'Tab') { event.preventDefault(); store.editorPress({ kind: 'field', step: event.shiftKey ? -1 : 1 }); replayRefusal() }
      else if (event.key === 'Enter' && !event.isComposing) {
        event.preventDefault()
        const chain = event.ctrlKey || event.metaKey ? (event.shiftKey ? -1 : 1) : event.shiftKey ? -1 : undefined
        store.editorPress(chain === undefined ? { kind: 'enter' } : { kind: 'enter', chain })
        replayRefusal()
      }
    })

    // a chain can land on a box off screen: bring it into view first, clear
    // of the sticky header and axis, as `reveal` does for the selection
    if (box !== null) {
      const head = board.querySelector('.board-head')
      const axis = board.querySelector('.board-axis')
      box.style.scrollMarginTop = `${head === null ? 0 : head.getBoundingClientRect().height}px`
      box.style.scrollMarginLeft = `${axis === null ? 0 : axis.getBoundingClientRect().width}px`
      box.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
    cols.append(node)
    card = { node, ids: session.activityIds, head, number, list, inputs, holders, lists, box, cols, height: 0 }
    updateCard(session)
    place(node, box, cols)
    card.height = node.offsetHeight
    input.focus()
    // a card rebuilt by a repaint mid-typing must not select what was typed,
    // or the next letter would replace it
    if (session.touched.size === 0) input.select()
  }

  /** What the card shows of a session that changed under it: the header as
   *  the chosen Category would make it, the typed text when a suggestion
   *  replaced it, and the list. */
  function updateCard(session: EditorSession): void {
    if (card === null) return
    const id = session.activityIds[session.activityIds.length - 1]
    // a chosen name's Category is previewed on the header before anything is
    // written: the document as it WOULD be, laid out like any other
    const seen = session.categoryId === undefined
      || (session.categoryId !== null && !store.doc.categories.some((c) => c.id === session.categoryId)) ? layout : layoutBoard(
      setActivityCategory(store.doc, session.activityIds, session.categoryId), viewOptions())
    const laid = seen.boxes.find((b) => b.activityId === id)
    const plain = laid === undefined || laid.color === null || laid.color === 'transparent'
    card.head.className = plain || laid.ink === null ? 'activity-card-head board-box-plain' : `activity-card-head board-ink-${laid.ink}`
    card.head.style.background = plain ? '' : laid.color ?? ''
    card.number.textContent = session.activityIds.length === 1 ? laid?.number ?? '' : ''
    for (const name of FIELDS) {
      if (isList(name)) { paintRows(name, session); continue }
      const input = card.inputs[name]
      if (input.value !== session.draft[name] && !(session.mixed[name] && !session.touched.has(name))) {
        input.value = session.draft[name]
      }
      input.classList.toggle('activity-card-refused', session.refused && name === session.field)
    }
    // Tab moved the field: the focus follows, and the text is there to replace
    const active = activeInput(session)
    // …and so does a focus left on nothing by the removal of its own row
    const lost = document.activeElement === null || document.activeElement === document.body
    if ((lost || card.node.contains(document.activeElement)) && document.activeElement !== active) {
      active.focus()
      active.select()
    }
    showList(session)
    // a row more or less changes the card's height: put it back where it fits
    if (card.node.offsetHeight !== card.height) {
      card.height = card.node.offsetHeight
      place(card.node, card.box, card.cols)
    }
  }

  /** The input the session is in: a field's own, or the row of a list field. */
  function activeInput(session: EditorSession): HTMLInputElement {
    const c = card!
    return isList(session.field) ? c.lists[session.field].rows[session.rows[session.field]].input : c.inputs[session.field]
  }

  /** A list field's column brought in line with its list: one row per entry
   *  and a blank one, each showing its entry's full name, the row being
   *  worked in showing what is being typed. */
  function paintRows(name: ListField, session: EditorSession): void {
    const c = card!
    const { rows } = c.lists[name]
    const title = name === 'responsible' ? t('Responsible') : t('Team')
    const wanted = session.lists[name].length + 1
    while (rows.length < wanted) growList(name, title)
    while (rows.length > wanted) rows.pop()!.item.remove()
    const current = session.field === name ? session.rows[name] : -1
    rows.forEach((row, i) => {
      const text = i === current ? session.draft[name] : rowName(session.lists[name][i])
      if (row.input.value !== text && !(session.mixed[name] && !session.touched.has(name))) row.input.value = text
      const blank = i === rows.length - 1
      row.input.placeholder = blank && i === 0 && session.mixed[name] && !session.touched.has(name) ? '—' : blank ? t('Add…') : ''
      row.remove.hidden = blank
      row.input.classList.toggle('activity-card-refused', session.refused && i === current)
    })
  }

  /** What a row of a list shows for its entry: its full name, or the name
   *  about to be minted. */
  function rowName(item: Item | undefined): string {
    if (item === undefined) return ''
    if (typeof item !== 'string') return item.create
    const r = store.doc.responsibles.find((x) => x.id === item)
    return r !== undefined ? (r.name === '' ? r.abbrev : r.name) : store.doc.teams.find((x) => x.id === item)?.name ?? ''
  }

  /** A refusal that comes again must be seen again: the class is already on,
   *  so take it off and put it back to restart the shake. */
  function replayRefusal(): void {
    if (card === null || store.editor?.refused !== true) return
    const input = activeInput(store.editor)
    input.classList.remove('activity-card-refused')
    void input.offsetWidth
    input.classList.add('activity-card-refused')
  }

  /** What a reference list's special rows say: « aucune catégorie » to take a
   *  value away, « créer … » to mint what was typed. */
  function entryText(entry: Entry, field: EditorField): string {
    if (entry.kind === 'create') return t('create “{name}”', { name: entry.label })
    if (entry.kind === 'clear') return field === 'category' ? t('no category') : field === 'team' ? t('no team') : t('no responsible')
    return entry.label
  }

  /** The suggestion list, floating over the rows below the field — or above
   *  it, when that side has more room — and capped by rows AND by that room.
   *  It never changes the card's own height (notes 157, 172). */
  function showList(session: EditorSession): void {
    if (card === null) return
    const { node, list } = card
    const holder = isList(session.field) ? card.lists[session.field].rows[session.rows[session.field]].item : card.holders[session.field]
    if (list.parentElement !== holder) holder.append(list)
    const rows = session.suggestions ?? []
    // a reference row's list stays open on no result, to say so (notes 191);
    // the name's does not — free text matching nothing is normal
    const empty = rows.length === 0 && session.suggestions !== null && session.field !== 'label'
    // as wide as the field it answers and hanging under it, not across the card
    const under = activeInput(session)
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
    list.style.left = `${under.offsetLeft}px`
    list.style.right = 'auto'
    // wide enough for a long name, whatever the field's own width
    list.style.width = `${Math.max(under.offsetWidth, 12 * rem)}px`
    list.replaceChildren()
    list.hidden = rows.length === 0 && !empty
    if (list.hidden) return
    if (empty) list.append(el('li', 'activity-card-row activity-card-none', t('no result')))
    rows.forEach((row, i) => {
      const item = el('li', i === session.highlighted ? 'activity-card-row activity-card-row-on' : 'activity-card-row')
      item.setAttribute('role', 'option')
      item.dataset.index = String(i)
      const chip = el('span', 'activity-card-chip')
      if (row.color !== null) chip.style.background = row.color
      const entry = 'kind' in row ? row : null
      // only a Category has a colour, so only its rows carry a chip (notes 193)
      if (session.field === 'category' || session.field === 'label') item.append(chip)
      item.append(el('span', 'activity-card-row-text', entry === null ? row.label : entryText(entry, session.field)))
      list.append(item)
    })
    // measure one row, then fit as many as the roomier side holds
    const row = list.firstElementChild as HTMLElement
    list.style.maxHeight = 'none'
    const rowHeight = row.offsetHeight || 28
    const scrolling = scroller()
    const head = board.querySelector('.board-head')
    const minY = scrolling?.scrollTop ?? 0
    const maxY = minY + (scrolling?.clientHeight ?? 0) - (head?.getBoundingClientRect().height ?? 0)
    // the room is measured from the field the list hangs under
    // from the card's top: a list row sits inside its field's row
    let top = node.offsetTop
    for (let at: HTMLElement | null = holder; at !== null && at !== node; at = at.offsetParent as HTMLElement | null) top += at.offsetTop
    const below = maxY - (top + holder.offsetHeight)
    const above = top - minY
    const flip = above > below
    const room = Math.max(below, above)
    const fit = Math.max(LIST_MIN_ROWS, Math.min(LIST_ROWS, Math.floor(room / rowHeight)))
    list.style.maxHeight = `${fit * rowHeight}px`
    list.classList.toggle('activity-card-list-above', flip)
    list.querySelector('.activity-card-row-on')?.scrollIntoView({ block: 'nearest' })
  }

  /** Put the card over `box`: its centre where the box's is, then pushed
   *  back into what the reader can see — not under the sticky header or
   *  time axis, and not past the board's window. A card is a fixed width
   *  whatever the box's size (notes 144). */
  function place(node: HTMLElement, box: HTMLElement | null, cols: HTMLElement): void {
    const scrolling = scroller()
    const head = board.querySelector('.board-head')
    const axis = board.querySelector('.board-axis')
    const minX = scrolling?.scrollLeft ?? 0
    const minY = scrolling?.scrollTop ?? 0
    const maxX = minX + (scrolling?.clientWidth ?? cols.clientWidth) - (axis?.getBoundingClientRect().width ?? 0)
    const maxY = minY + (scrolling?.clientHeight ?? cols.clientHeight) - (head?.getBoundingClientRect().height ?? 0)
    const w = node.offsetWidth
    const h = node.offsetHeight
    const cx = box === null ? minX + w / 2 : box.offsetLeft + box.offsetWidth / 2
    const top = box === null ? minY : box.offsetTop
    const cy = box === null ? top : box.offsetTop + box.offsetHeight / 2
    const left = Math.max(minX, Math.min(cx - w / 2, maxX - w))
    const clampedTop = Math.max(minY, Math.min(top, maxY - h))
    node.style.left = `${left}px`
    node.style.top = `${clampedTop}px`
    // it grows out of the box's centre, wherever the clamping put it
    node.style.transformOrigin = `${cx - left}px ${cy - clampedTop}px`
  }

  /** Say whether there is work the file does not have yet — and, when this
   *  browser really holds a copy of it, that too. Never the second without
   *  the first having actually been stored. */
  function sayIfUnsaved(): void {
    unsaved.hidden = !store.dirty
    unsaved.textContent = history.backedUp === true
      ? t('Unsaved changes — backed up in this browser')
      : t('Unsaved changes')
  }

  /** The panel: this planning's versions, newest first, each with the moment
   *  it was made and a Restore, and below them the way out. Rebuilt whole —
   *  twenty rows at most — rather than patched. */
  async function fillPanel(): Promise<void> {
    const versions = await history.list()
    const list = el('ol', 'picasso-history-list')
    for (const version of versions) {
      const row = el('li', 'picasso-history-row')
      row.append(el('time', 'picasso-history-time', new Date(version.at).toLocaleString()))
      const restore = document.createElement('button')
      restore.textContent = t('Restore')
      // while a recovery is on offer the board is locked, and so is this
      restore.disabled = offered !== null
      restore.addEventListener('click', () => {
        // a version comes back as new, unsaved work, one step Ctrl+Z takes
        // back — in edit mode, as the banner's Restore does
        store.restoreDoc(history.take(version))
        store.setMode('edit')
        rememberMode(modeMemory, store.doc.docId, store.mode)
      })
      row.append(restore)
      list.append(row)
    }
    const erase = document.createElement('button')
    erase.className = 'picasso-history-erase'
    erase.textContent = t('Erase history and personal data from this computer')
    erase.title = t('Deletes every saved version and unsaved-work backup of this planning kept in this browser. The planning file itself is not touched.')
    erase.addEventListener('click', confirmErase)
    const close = document.createElement('button')
    close.className = 'picasso-history-close'
    close.textContent = '×'
    close.setAttribute('aria-label', t('Close'))
    close.addEventListener('click', () => { showPanel(false) })
    const header = el('div', 'picasso-history-header')
    header.append(el('h2', 'picasso-history-title', t('History')), close)
    panel.replaceChildren(
      header,
      versions.length === 0
        ? el('p', 'picasso-history-empty', t('No history yet. It is kept on this computer only, never in the file.'))
        : list,
      erase,
    )
  }

  /** Erasing is not undoable and the history holds the names of real people,
   *  so it asks — in words that say what goes, where, and what stays. */
  function confirmErase(): void {
    const dialog = document.createElement('dialog')
    dialog.className = 'picasso-dialog'
    dialog.append(
      el('h2', 'picasso-dialog-title', t('Erase history and personal data?')),
      el('p', 'picasso-dialog-text', t('This deletes every saved version and unsaved-work backup of this planning from this computer, including the names of people in past versions. The planning file itself is not touched. This cannot be undone.')),
    )
    const cancel = document.createElement('button')
    cancel.textContent = t('Cancel')
    const confirm = document.createElement('button')
    confirm.textContent = t('Erase')
    const actions = el('div', 'picasso-dialog-actions')
    actions.append(cancel, confirm)
    dialog.append(actions)
    cancel.addEventListener('click', () => { dialog.close() })
    confirm.addEventListener('click', () => { dialog.close(); void history.erase() })
    dialog.addEventListener('close', () => { dialog.remove() })
    view.append(dialog)
    dialog.showModal()
  }

  /** Unsaved work from an earlier session was left behind, and the file has
   *  been saved by someone else since. Nothing to choose — the work is in the
   *  history — so this is said once, and dismissed. It does not lock the
   *  board: the file on screen is the current one. */
  function showChangedElsewhere(): void {
    const notice = el('div', 'picasso-recovery')
    notice.setAttribute('role', 'status')
    notice.append(el('span', 'picasso-recovery-text',
      t('This file was changed elsewhere since your last session — your earlier work is in the history')))
    const dismiss = document.createElement('button')
    dismiss.textContent = t('Dismiss')
    dismiss.addEventListener('click', () => { notice.remove() })
    notice.append(dismiss)
    view.insertBefore(notice, body)
  }

  /** Work from an earlier session was found that started from exactly this
   *  file. The file stays on screen, read-only, until the reader chooses: an
   *  edit made meanwhile would be written over the offer by the next pause. */
  function showOffer(found: HistoryEntry): void {
    offered = found
    const before = store.mode
    store.setMode('show')
    toggle.disabled = true
    const banner = el('div', 'picasso-recovery')
    banner.setAttribute('role', 'alert')
    banner.append(el('span', 'picasso-recovery-text', t('Unsaved changes from {time} were recovered', {
      time: new Date(found.at).toLocaleString(),
    })))
    const restore = document.createElement('button')
    restore.textContent = t('Restore')
    const discard = document.createElement('button')
    discard.textContent = t('Discard')
    banner.append(restore, discard)
    view.insertBefore(banner, body)
    const close = (): void => { banner.remove(); toggle.disabled = false; offered = null }
    restore.addEventListener('click', () => {
      const recovered = history.restore(found)
      close()
      // Restoring is an edit: the recovered work lands unsaved, as one step
      // Ctrl+Z takes back, in edit mode whatever the file opened in.
      store.restoreDoc(recovered)
      store.setMode('edit')
      rememberMode(modeMemory, store.doc.docId, store.mode)
    })
    discard.addEventListener('click', () => {
      close()
      store.setMode(before)
      void history.discard(store.doc)
    })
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
      if (result.outcome !== 'cancelled') {
        store.markSaved(result.doc)
        told = { doc: store.doc, dirty: store.dirty }
        await history.saved(result.doc)
      }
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

/** Which gesture each handle begins. Both sides answer `'span'` — the
 *  whole-day extend is one gesture whichever side it is dragged from
 *  (notes 85) — and say which side it was, because "outward" depends on it. */
const HANDLE_SUBJECTS: Record<string, 'resize-start' | 'resize-end' | 'left' | 'right' | undefined> = {
  top: 'resize-start',
  bottom: 'resize-end',
  left: 'left',
  right: 'right',
}

/** What a press on a box is ABOUT: a handle names an edge, anything else is
 *  the box itself. A DOM question answered by the DOM, like
 *  `data-activity-id` — the handles are elements precisely so that this is a
 *  lookup and not arithmetic over a rectangle a hand can miss (notes 78). */
function subjectOf(at: Element, activityId: string): GestureSubject {
  const kind = HANDLE_SUBJECTS[at.closest<HTMLElement>('.board-handle')?.dataset.handle ?? '']
  if (kind === undefined) return { kind: 'move', ids: [activityId] }
  return kind === 'left' || kind === 'right' ? { kind: 'span', id: activityId, side: kind } : { kind, id: activityId }
}

/** The activities a move takes hold of: the whole selection when the pressed
 *  one is in it, the pressed one first — it is the one under the hand, and
 *  the time the block moves by is read from it. Just the pressed one when it
 *  is not (notes 94). */
function blockOf(selected: readonly string[], pressed: string): string[] {
  return selected.includes(pressed) ? [pressed, ...selected.filter((id) => id !== pressed)] : [pressed]
}

/** The DOM half of a gesture: the box the hand is on, what was measured off
 *  the board when it took hold, and the two nodes the preview is painted
 *  with. The arithmetic half is the store's (`drag.ts`); what is here is
 *  what only a document can hold. */
interface Grab {
  node: HTMLElement
  metrics: BoardMetrics
  cols: Element
  pointerId: number
  /** The clones that follow the hand, one per activity carried, by id. */
  /** The click this press is waiting to make if the hand never travels: a
   *  Ctrl-press's toggle, a Shift-press's range. Null when it already made it. */
  deferred: BoardHit | null
  clones: Map<string, HTMLElement>
  /** The dashed outlines, one per landing — one for most gestures, several
   *  for a block — or the lasso's rectangle. */
  outlines: HTMLElement[]
  /** Where the pointer last was, in CLIENT coordinates, and what was held
   *  with it. Client and not the board's content space on purpose: while
   *  the board autoscrolls this does not change — the hand is still — and
   *  it is converted afresh each frame, which is how a stationary pointer
   *  comes to mean a different place on the grid. */
  pointer: { clientX: number; clientY: number }
  mods: Modifiers
  /** The frame request of the scroll in progress, or null. */
  scrolling: number | null
  /** The furthest the board could be scrolled, read at the grab. Re-reading
   *  it per frame is what let the board scroll for ever past its last Day:
   *  the clone travelling downwards inflates the scrollable area it would be
   *  measured against (see `ScrollRoom`). */
  maxLeft: number
  maxTop: number
  /** False for a gesture that has no business with the board's vertical scroll
   *  — a column pulled by the header, whose hand sits at the top edge. */
  vertical: boolean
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
  /** Give up the gesture in flight, if there is one: Escape, or the window
   *  losing focus. */
  abandon: () => void
  /** A modifier key going down or up, for a drag that reads it live. */
  keyed: (event: KeyboardEvent) => void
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

/** What a press's modifiers say about the SELECTION: Ctrl — or ⌘, because
 *  the reflex belongs to the platform and a Mac's is ⌘ — adds the activity
 *  to it or takes it back out, and Shift takes the run from the anchor
 *  (notes 12, 13). Both at once is read as the Ctrl one by the store, a key
 *  that says two things saying neither.
 *
 *  A function rather than two fields spelled at the call site: the pointer
 *  handler is the busiest few lines in this file, and the next gesture to
 *  need the same reading will need it spelled the same way. */
function selectingWith(event: PointerEvent): { add: boolean; range: boolean } {
  return { add: event.ctrlKey || event.metaKey, range: event.shiftKey }
}

/** The keys that mean "copy" while a drag is in flight, lowercased: Ctrl (⌘ on
 *  a Mac) and a held `C`, which does exactly what Ctrl does for a hand that
 *  would rather not hold a chord while dragging. */
const COPY_KEYS = new Set(['control', 'meta', 'c'])

/** Whether a copy is being asked for, as of `event`: a modifier on it or a
 *  held `C`. Read from the event for the modifiers and from `held` for the
 *  letter, which an event does not carry. */
const copying = (event: { ctrlKey: boolean; metaKey: boolean }): boolean =>
  event.ctrlKey || event.metaKey || held.has('c')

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

/** Whether a key press means "delete what is selected".
 *
 *  Both spellings, because the one a reader reaches for depends on the
 *  keyboard in front of them, and neither asks for a confirmation: undo is
 *  the safety net (notes 52). The Ctrl, ⌘ and Alt spellings are left to
 *  whoever already owns them — Alt+Backspace is the browser's Back, and
 *  Ctrl+Backspace deletes a word in every text field — while Shift is not
 *  refused: a hand that has just shift-clicked a range may well still be
 *  holding it when it presses Delete. */
const deleting = (event: KeyboardEvent): boolean =>
  (event.key === 'Delete' || event.key === 'Backspace')
  && !event.metaKey && !event.ctrlKey && !event.altKey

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
    // While a card is open the board's keymap is suspended wholesale: the
    // card handles its own keys and every letter types (notes 154). The card
    // stops its keys here already; this is the belt beside that brace.
    if (mounted.store.editor !== null || mounted.store.cell !== null) return
    // a bare `C` is held like `D` and `E`: remembered before the drag in
    // flight, if any, is told, so it reads the key it was just told about
    if (event.key.toLowerCase() === 'c' && !event.ctrlKey && !event.metaKey && !event.altKey) held.add('c')
    mounted.keyed(event)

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
    // Escape gives up the gesture in flight — and, there being nothing
    // written, puts the activity back by doing nothing at all.
    if (event.key === 'Escape') { mounted.abandon(); return }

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

    // ⌘C, ⌘X and ⌘V act on activities in edit mode, inside this planning.
    // A key the store does not take (show mode, nothing selected, an empty
    // clipboard) stays the browser's own.
    if (chord && !event.altKey && !event.shiftKey && (key === 'c' || key === 'x' || key === 'v')) {
      // text being copied out of a dialog or a field is not an activity, and
      // a held key must not cut the Track away or paste a dozen times
      const inText = event.target instanceof Element && event.target.closest('input, textarea, select, dialog, [contenteditable]')
      if (inText || event.repeat) return
      const taken = key === 'c' ? mounted.store.copySelection()
        : key === 'x' ? mounted.store.cutSelection()
        : mounted.store.pasteClipboard()
      if (taken) event.preventDefault()
      return
    }

    // `Enter` opens the card on what is selected. Not from a button or a
    // field: there it means what it always meant.
    if (event.key === 'Enter' && !chord && !event.altKey && !event.shiftKey) {
      const inControl = event.target instanceof Element && event.target.closest('button, input, textarea, select, dialog, [contenteditable]')
      if (!inControl && !event.repeat && mounted.store.openEditor(mounted.store.selection.ids)) event.preventDefault()
      return
    }

    // Delete and Backspace remove the selection. A key repeat deletes again,
    // the way a held Backspace eats one word after another: each press is
    // its own undo entry, so a leaning finger is undone press by press.
    if (deleting(event)) {
      if (mounted.store.deleteSelection()) event.preventDefault()
      return
    }

    // `N` puts a new activity after the selected one, and is a PLAIN press
    // rather than a held letter: it takes no arrow, so there is nothing for
    // holding it to mean — and autorepeat would fill a Track by accident.
    if (key === 'n' && !chord && !event.altKey && !event.shiftKey) {
      if (!event.repeat && mounted.store.createAfterSelection()) event.preventDefault()
      return
    }

    // `D` moves an activity and `E` resizes it, both HELD rather than
    // pressed as a prefix: holding one and pressing an arrow four times
    // means four steps (notes 41, 42). They are remembered on the way down
    // and forgotten on the way up, or on losing the window — which never
    // sends the keyup that would have cleared them.
    if (key === 'd' || key === 'e') { held.add(key); return }

    // The arrows then walk the selection, move what is selected, or resize
    // it. Shift means three different things here, and which one it is
    // depends on what is held — so the three are sorted in one place rather
    // than guessed at three:
    //
    //  · under `E`, Shift names the OTHER edge (notes 46) — the start
    //    instead of the end;
    //  · under nothing, Shift extends the range (notes 107);
    //  · under `D`, Shift means nothing at all, and the chord stays the
    //    board's: `D`+Shift+arrow would be two instructions at once.
    const direction = ARROWS[event.key]
    // `E` first, because it is the one that owns Shift outright.
    if (held.has('e') && direction !== undefined && !(event.metaKey || event.ctrlKey || event.altKey)) {
      // ↑/↓ move an edge in time; → and ← promote to the whole Day and demote
      // back onto a Track (notes 47). Shift means nothing sideways.
      if (direction === 'up' || direction === 'down') {
        if (mounted.store.resizeSelection(event.shiftKey ? 'start' : 'end', direction)) event.preventDefault()
        return
      }
      // sideways, a key the editor does not take stays the board's own walk
      if (!event.shiftKey && mounted.store.spanSelection(direction)) { event.preventDefault(); return }
    }
    if (direction === undefined || event.metaKey || event.ctrlKey || event.altKey) return
    if (event.shiftKey && (held.has('d') || held.has('c'))) return
    // Only when the editor took it: in show mode, or with nothing selected,
    // the arrows are the board's own scrollbars and must stay that way.
    // `C` copies the selection, once per held `C` (notes 48)
    const taken = held.has('d')
      ? mounted.store.moveSelection(direction)
      : held.has('c')
        ? mounted.store.copyStep(direction)
        : mounted.store.walk(direction, event.shiftKey)
    if (taken) event.preventDefault()
  })

  window.addEventListener('keyup', (event) => {
    held.delete(event.key.toLowerCase())
    if (event.key.toLowerCase() === 'c') mounted?.store.endCopy()
    mounted?.keyed(event)
  })
  // A window that loses focus mid-chord never sends the keyup, and a `D`
  // believed held would turn the next arrow into an edit nobody asked for.
  window.addEventListener('blur', () => {
    held.clear()
    mounted?.store.endCopy()
    // A window that loses focus mid-drag is an interruption, not a drop: an
    // accident must never become an edit (notes 26).
    mounted?.abandon()
  })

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
