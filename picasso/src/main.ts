// SPDX-License-Identifier: MIT
// The runtime entry point: everything the built file runs starts here.
//
// Boot order matters and is not arbitrary — see the numbered comments below.
// What gets MOUNTED is the Board, read-only, under a bar holding the
// planning's title and the save button.

import { appConfig, configureApp } from '../../kernel/src/app.ts'
import { startNetGuard } from '../../kernel/src/net.ts'
import { FileChangedOnDiskError, capturePristine, embeddedDocText, keepMineOverDisk, readDiskVersion, readEmbeddedDoc } from '../../kernel/src/save.ts'
import { lsGet, lsSet } from '../../kernel/src/storage.ts'
import { resolvedTheme, setTheme, startTheme } from '../../kernel/src/theme.ts'
import { clearVersions, deleteVersions, listVersions, pruneOld, putVersion } from '../../kernel/src/autosave.ts'

import { MANIFEST_URL, SITE_URL, VERSION } from './about.ts'
import { UNTITLED, planningFrom } from './boot.ts'
import { diskEqualsScreen } from './disk-same.ts'
import { createHistory, withLiveIdentity } from './history.ts'
import { PICASSO_RELAY_HOST } from './sync/room.ts'
import { createBar } from './chrome/bar.ts'
import { createDialogs } from './chrome/dialogs.ts'
import { el } from './chrome/dom.ts'
import { createGeneral } from './chrome/general.ts'
import { createHelp } from './chrome/help.ts'
import { createUpdater } from './chrome/update.ts'
import { createMessages } from './chrome/messages.ts'
import { createNewPlanning } from './chrome/new-planning.ts'
import { copyPlanningForm, copyPlanningOf } from './new-planning.ts'
import { boardNotices, diskChangedMessage, noSavePickerMessage, printReadout, saveFailure, saveMessage, undoLeftMessage } from './messages.ts'
import type { Message } from './messages.ts'
import { openCategoriesDialog, openResponsiblesDialog, openTeamsDialog } from './chrome/list-kinds.ts'
import type { ListHost } from './chrome/list-dialog.ts'
import { createHistoryPanel } from './chrome/history-panel.ts'
import { createOfferDialog } from './chrome/sync-offer.ts'
import { createOffering } from './sync/offering.ts'
import { attachSync } from './sync/replica.ts'
import { PSEUDONYM_KEY } from './sync/offer.ts'
import { cleanPseudonym, tidyStoredPseudonym } from './sync/pseudonym.ts'
import { adoptRelayFromAddress, joinRoom, relayOverride } from './sync/relay.ts'
import { createCatchUp } from './sync/catchup.ts'
import type { CatchUp } from './sync/catchup.ts'
import { createSyncStatus, relayChip, syncMark } from './sync/status.ts'
import { createRuban } from './chrome/ruban.ts'
import type { CommandAction, CommandId } from './commands.ts'
import { GATE_WEEKS, copyTitle, gateOutcome, gateReason, needsGate, rememberEdit } from './gate.ts'
import type { GateAnswer, GateOutcome, GateReason } from './gate.ts'
import { ZOOM_MAX, ZOOM_MIN, ZOOM_STEP, clampZoom, openingZoom, rememberZoom } from './zoom.ts'
import { canWriteInPlace, savePlanning } from './save.ts'
import { writtenByNewer } from './update.ts'
import { createStore } from './store.ts'
import { autoscrollBy } from './drag.ts'
import type { Outline, PreviewLanding, ScrollRoom } from './drag.ts'
import { hitBoard, layoutBoard } from './board/layout.ts'
import { FIELDS, LIST_ROWS, isList } from './editor.ts'
import { copyPlanningFrom, placedItem, withoutCollab } from './model.ts'
import { PAPER_PANEL_RANGE, VIEW_BLOCKS, annexeBounds, landOnAnnexe, panelRange, resolveView, unusedBlocs, setActivityCategory } from './model.ts'
import { landBloc } from './board/bloc-landing.ts'
import type { BlocLanding, PanelRect } from './board/bloc-landing.ts'
import { markPeers, markSelection, paintBoard } from './board/paint.ts'
import { readingOrder } from './board/navigate.ts'
import { createColorBook } from './sync/peer-colors.ts'
import { peersOnBoard } from './sync/peers-on-board.ts'
import { paintSheets } from './board/paint-sheets.ts'
import { paperMillimetres } from './model.ts'
import { PX_PER_U, edgeDrop, furnitureOf, miniRects, planSheets, panelSizeU } from './board/print.ts'
import { paintPrintPanel } from './chrome/print-panel.ts'
import { createSlotEditor } from './chrome/slot-editor.ts'
import type { BoardLayout, BoardMetrics, BoardPoint } from './board/layout.ts'
import type { CellTarget } from './board/header.ts'
import type { CellSession } from './cell.ts'
import { columnPosition, edgeOf } from './board/hit.ts'
import type { BoardRect, BoardSpot } from './board/hit.ts'
import { blocksMenu, menuFor } from './menu.ts'
import type { MenuAction, MenuItem } from './menu.ts'
import { showMenu } from './menu-ui.ts'
import type { MenuHandle } from './menu-ui.ts'
import type { Landing } from './board/landing.ts'
import { TEXT_ALIAS, TEXT_ALIAS_LABEL } from './editor.ts'
import type { EditorField, EditorSession, Entry, Item, ListField } from './editor.ts'
import type { BoardHit, EditorStore, GestureSubject, Modifiers } from './store.ts'
import { resolveKey } from './keymap.ts'
import type { KeyIntent, KeyPress } from './keymap.ts'
// never kernel/src/i18n.ts directly — the facade is what guarantees the
// catalogs are registered before the first t() (that module says so itself)
import { dateNames, t } from './i18n.ts'
import type { Alignment, BlockPlace, FieldType, PlanningDoc, ValidationProblem, ViewBlock } from './model.ts'
import type { NoteSession } from './note.ts'

// 1. Identity first: appConfig() throws if a kernel module is used before
//    this, and a loud failure at boot beats checking updates against the
//    wrong manifest. Both the version and the channel are given here and
//    nowhere else — `about.ts` holds them, so the dialog that shows a version
//    and the code that compares one can never disagree (notes 392).
//    Nothing fetches the manifest yet: the check is a later ticket, and the
//    kernel's signing key is still BENTO'S (docs/RELEASING.md). Nothing may
//    be published before Picasso's own key replaces it. The address itself is
//    engraved into every file built from now on and can never stop answering
//    (notes 390).
configureApp({
  appId: 'picasso',
  appName: 'Picasso',
  manifestUrl: MANIFEST_URL,
  version: VERSION,
  // Picasso's release-signing PUBLIC key, and the only place it is written.
  // The kernel embeds none any more (Bento's went with the move to P-384,
  // notes 422), so THIS is what every file built here will accept a manifest
  // from — and nothing else, for as long as that file exists. A test pins it
  // against the signature of the first published release
  // (`tests/release-key.test.ts`), so a rebase or a careless revert cannot
  // quietly change it. The private half is Julien's, lives outside this
  // repository, and is never rotated: rotating it orphans every file already
  // distributed (docs/RELEASING.md).
  publicKeyJwk: {
    kty: 'EC',
    crv: 'P-384',
    x: 'mfQWuQh77mhL3cWQEa5l6KDph9f4KOYKPHqHTBTavcQZ9chvP_BO3EQ5M7aFpxgJ',
    y: 'MguXikXfAGV3bzddiQ0sHoK4cwTuL5G1_deX19_7izxDYDOvAdY9sATg1KvgUUPT',
  },
  // Picasso's OWN relay, never Bento's: the kernel's built-in default is
  // another project's and is never reached (src/sync/relay.ts refuses it).
  // A placeholder that cannot resolve until the relay is deployed.
  syncHost: PICASSO_RELAY_HOST,
})

// 2. The network's chokepoint starts watching. There is no offline switch in
//    the interface and no offline mode to speak of (notes 394) — this is so a
//    stray fetch is caught by `kernel/src/net.ts` rather than tolerated, and
//    so a second tab's decision reaches this one.
startNetGuard()

// 3. Clone the shell BEFORE the app touches the DOM. Everything mounted
//    below is therefore absent from what a save writes out: the file keeps
//    the runtime it shipped with, and editing state can never leak into it.
capturePristine()

// 4. Theme before the first paint of our own DOM: it puts `data-theme` on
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

/** A field is being typed in: the title, the Notes bloc, a header cell, a card's field. */
function isTyping(): boolean {
  const active = document.activeElement
  return active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement || active instanceof HTMLSelectElement
    || (active instanceof HTMLElement && active.isContentEditable)
}

/** The planning on screen: two rows of chrome — the bar and the ruban — and
 *  the Board below them. */
function planningView(doc: PlanningDoc, arrival: Opening): HTMLElement {
  const view = el('div', 'picasso-planning')
  const dialogs = createDialogs(view)
  const { newDialog, showDialog, ask } = dialogs
  const help = createHelp(dialogs, { relabel: () => { relabel() } })

  // Where a gesture says, in words, what it would do — a drop at the far
  // edge of a wide board is not always something a reader can see. Its own
  // element, not the save status: the two speak at different moments and
  // about different things. It lives in the bottom strip, beside the zoom.
  const readout = el('span', 'picasso-readout')

  // Row one. The mode is ONE slider rather than two buttons: the mode is one
  // fact with two values, both words legible, the current one lit.
  const bar = createBar({
    rename: (title) => { store.setTitle(title) },
    setMode: (editing) => { if (editing) requestEdit(); else store.setMode('show') },
    undo: () => { step('undo') },
    redo: () => { step('redo') },
    save: () => { void run() },
    print: () => { runCommand({ kind: 'print-now' }, bar.node) },
  }, { inPlace: canWriteInPlace() })
  const messages = createMessages()
  /** Undo or redo, and say so when it left what someone else changed since. */
  const step = (which: 'undo' | 'redo'): void => {
    store[which]()
    if (store.lastStepLeft > 0) messages.say(undoLeftMessage(store.lastStepLeft))
  }

  // Row two. It asks what the commands are, and which the shell can run.
  const ruban = createRuban({
    state: () => {
      const { paper, print } = resolveView(store.doc)
      return {
        mode: store.mode, selected: store.selection.ids.length, previewing,
        fitHours: print.fitHours, fitDays: print.fitDays, landscape: paper.orientation === 'landscape',
        header: print.header, footer: print.footer,
      }
    },
    wired: (action) => WIRED.has(action.kind),
    run: runCommand,
  })

  // A file always opens in Lecture, whatever this machine did with it last:
  // Édition is entered deliberately, through the gate (notes 281). The one
  // exception is a planning THIS WINDOW just minted and wrote: it is no
  // stranger, and it opens in Édition with no question asked (story 14).
  const store = createStore(doc, arrival.editing === true ? 'edit' : 'show')
  // The aperçu's state is declared here, before anything can ask for it: the
  // ruban reads `previewing` on its first update, long before the aperçu's code.
  let previewing = false
  /** The sheets on screen, and the document they were painted from. */
  let sheetsNode: HTMLElement | null = null
  let sheetsOf: PlanningDoc | null = null
  let sheetsMode = store.mode
  /** The board's own scroll, put back when the sheets are left. */
  let boardScroll = { left: 0, top: 0 }
  let chWidth = 0
  let previewObserver: ResizeObserver | null = null
  let thumbObserver: IntersectionObserver | null = null
  /** The aperçu's screen zoom in percent of real size, or null for « fit the
   *  height of the view ». A reader's choice for this session, never the file's. */
  let sheetZoom: number | null = null
  /** Which corner of the sheets the leader is looking at, in real-size pixels:
   *  kept across repaints, which replace the node the scroll lives on. */
  let sheetView = { x: 0, y: 0 }
  /** The header or footer slot being edited, and the popup that edits it. */
  let slotEdit: { band: 'header' | 'footer'; index: number; sheet: number } | null = null
  const slotEditor = createSlotEditor({
    change: (patch) => {
      if (slotEdit === null) return
      const key = `${slotEdit.band}Slots` as const
      const slots = structuredClone(resolveView(store.doc).print[key])
      slots[slotEdit.index] = { ...slots[slotEdit.index], ...patch }
      store.setPrint({ [key]: slots })
    },
    closed: () => { slotEdit = null; syncSlotEditor() },
  })
  /** The bloc in the hand, from a sheet or from the tray. */
  let draggedBloc: ViewBlock | null = null
  /** Where in the dragged bloc the hand holds it, in screen pixels; none from the tray. */
  let grabOffset = { x: 0, y: 0 }
  /** The document's identity for this session: the file's own, until a copy's
   *  first save mints another. Every save stamps it, so undoing back past that
   *  save cannot send the copy's file the original's id. */
  let docId = doc.docId
  /** A copy was chosen and not yet saved: the next save picks a file, mints a
   *  new `docId` and starts an empty history (notes 285, 286). */
  let armed = false
  /** What is on disk now: the file as opened, then as last saved. */
  let onDisk = doc
  const history = browserHistory()
  // the geometry on screen, which `paint()` fills in before it is ever read
  let layout: BoardLayout
  /** Colleagues' rings and bubbles and the list of who is here (sync, ticket 08):
   *  assigned once the session exists, called after every paint of the board. */
  let paintPeers: () => void = () => { /* nobody is here yet */ }
  /** What the board's notices said last, and the way to take them back: the
   *  board cannot show these, so they are said in the message area — again
   *  only when they change, and withdrawn when their cause is gone. */
  const notified: { key: string; dismiss: (() => void)[] } = { key: '', dismiss: [] }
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
  const historyUi = createHistoryPanel({
    store, history, ask, newDialog, showDialog,
    lockMode: (locked) => { bar.lockMode(locked) },
    modeChanged: () => { rememberEdit(modeMemory, docId, Date.now()) },
  })
  body.append(historyUi.node, board)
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
  /** The strip's three labels, written when it is built and again when the
   *  language changes. */
  function labelStrip(): void {
    zoomOut.title = zoomOut.ariaLabel = t('Zoom out')
    zoomIn.title = zoomIn.ariaLabel = t('Zoom in')
    zoomRange.ariaLabel = t('Zoom')
  }
  labelStrip()
  strip.append(readout, zoomOut, zoomRange, zoomIn, zoomValue)
  // the frame is replaced on every repaint: the box moves into the new one
  const mountStrip = (): void => { board.append(strip) }
  mountStrip()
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
  view.append(bar.node, ruban.node, body, messages.node)
  setZoom(zoom)
  sayState()
  // what the window that created this planning had to say about it — the
  // browser's own file handling, today (notes 412)
  if (arrival.greeting !== undefined) messages.say(arrival.greeting)

  // « Mettre à jour » and its two notices (notes 393–399). Everything it
  // does lives in `chrome/update.ts` and everything it decides in
  // `update.ts`: the shell only says where the notices belong, what the
  // update writes, and that writing it leaves the session clean — so the
  // reload into the new app is not fought over by the `beforeunload` guard.
  const updater = createUpdater({
    dialogs,
    say: (message, actions) => messages.say(message, actions),
    doc: () => store.doc,
    dirty: () => store.dirty,
    copying: () => armed,
    written: (sent) => { store.markSaved(sent, sent) },
  })
  // An older build opening a newer picasso: the file is intact and the SCREEN
  // is not, so this one does not fade (notes 399).
  if (writtenByNewer(doc)) updater.warnWrittenByNewer()
  // The check at launch, when À propos's checkbox allows it. Silent on
  // failure, and silent about a version already put off.
  updater.check(false)

  const createNote = (): boolean => {
    const made = store.createNoteAfterSelection()
    if (!made && store.mode === 'edit') messages.say({ key: 'Select one activity or annotation, then press T.', persistent: false })
    return made
  }
  mounted = { store, step, save: run, abandon: escape, keyed, previewing: () => previewing, leave: leavePreview, createNote }
  // What the history was last told, so that a selection click — which the
  // store announces too — does not push the pause back and rewrite nothing.
  let told = { doc: store.doc, dirty: store.dirty }
  store.subscribe(() => {
    sayState(); render()
    if (!historyUi.offered() && (told.doc !== store.doc || told.dirty !== store.dirty)) {
      told = { doc: store.doc, dirty: store.dirty }
      history.changed(store.doc, store.dirty)
      if (store.mode === 'edit' && !armed) rememberEdit(modeMemory, docId, Date.now())
    }
  })
  history.subscribe(() => { sayState(); historyUi.refresh() })
  // Hiding the page is the last moment anything can be written: a closed tab
  // or a switched-away phone browser may never come back.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void history.flush()
  })
  window.addEventListener('pagehide', () => { void history.flush() })
  void pruneOld()
  history.open(store.doc).then((opening) => {
    if (opening?.kind === 'offer') historyUi.showOffer(opening.entry)
    else if (opening?.kind === 'changed-elsewhere') historyUi.showChangedElsewhere()
  }).catch(() => { /* no history: the file still works */ })

  // Live collaboration (sync, tickets 05 and 07). The file joins the room its
  // identity names, in Lecture as in Édition, and says only « I am here » until
  // its leader answers the offer. An unreachable relay is a mark in the first
  // row, never an error; two tabs of one computer still meet over the kernel's
  // same-machine channel.
  // the kernel reads the stored name raw for its presence: clean what an older build left
  tidyStoredPseudonym({ get: () => lsGet(PSEUDONYM_KEY), set: (value) => { lsSet(PSEUDONYM_KEY, value) } })
  const sync = attachSync(store)
  const colorBook = createColorBook()
  paintPeers = (): void => {
    // never under a hand that is dragging: nothing may touch the node holding the pointer
    if (grab !== null) return
    const view = peersOnBoard(sync.people(), readingOrder(layout).map((x) => x.id), colorBook)
    markPeers(board, view.boxes)
    bar.setPeers(view.people)
  }
  sync.onPeopleChange(paintPeers)
  const syncStatus = createSyncStatus()
  // `?relay=` is read ONCE, here; what it set (or what was remembered) is a
  // developer's loopback relay, and while it is in use the first row says so,
  // with its state — a healthy connection to Picasso's own says nothing.
  adoptRelayFromAddress()
  const relayInUse = relayOverride()
  let lastRelay = ''
  const traceRelay = (): void => {
    if (relayInUse === null || syncStatus.relay === lastRelay) return
    lastRelay = syncStatus.relay
    document.documentElement.dataset.relay = lastRelay
    console.info(`[picasso] relay: ${lastRelay} (${relayInUse})`)
  }
  const showSyncMark = (): void => {
    traceRelay()
    bar.setRelayChip(relayChip(syncStatus.relay, relayInUse))
    bar.setSyncMark(syncMark(syncStatus.relay, sync.gate.mismatch(), syncStatus.wasOpen))
  }
  syncStatus.subscribe(showSyncMark)
  sync.gate.onChange(showSyncMark)
  // the room's last 24 hours, read at each joining (ticket 09): the offer asks it
  let catchUp!: CatchUp
  const joinRelay = (): void => {
    const answeredKey = `picasso-journal-answered-${store.doc.docId}` // this computer's, never in the file
    catchUp = createCatchUp(sync.gate.formatVersion, { get: () => lsGet(answeredKey), set: (hash) => { lsSet(answeredKey, hash) } })
    catchUp.onChange(() => { offering.recheck() })
    joinRoom(sync, store.doc.docId, syncStatus, { catchUp }).catch(() => { syncStatus.set('closed') })
  }
  const offering = createOffering({
    sync, store, ui: createOfferDialog(dialogs),
    // what the store cannot know: a modal dialog (the Tracks', a list's, the
    // history's) or a field being typed in (title, Notes, a cell) keeps the hands
    busy: () => view.querySelector('dialog[open]') !== null || isTyping(),
    // the kernel's presence reads this very key: what a colleague sees is what
    // this computer remembers, and the file never holds it
    pseudonym: { get: () => cleanPseudonym(lsGet(PSEUDONYM_KEY) ?? ''), set: (name) => { lsSet(PSEUDONYM_KEY, cleanPseudonym(name)) } },
    // what saying yes gave up goes to the history, as an entry of its own
    keepVersion: (previous) => { history.keep(previous).then(() => { historyUi.refresh() }).catch(() => { /* no history: the file still works */ }) },
    becomeCopy: becomeRoomCopy,
    afterLeave: joinRelay,
    journal: {
      differs: () => catchUp.differs(store.doc),
      adopt: () => { const room = catchUp.replay(); if (room !== null) sync.adoptReplay(room.doc, room.state) },
      answered: () => { catchUp.answered() },
    },
    say: (message) => { messages.say(message) },
  })
  joinRelay() // the offering exists: the journal may ask it to look again
  // the store says nothing when a dialog closes or a field is left: ask again
  view.addEventListener('close', () => { offering.recheck() }, true)
  view.addEventListener('focusout', () => { setTimeout(() => { offering.recheck() }, 0) })

  // One listener for the life of the planning, on the container rather than
  // the board: the board is replaced on every repaint, and a listener per
  // paint would be a leak and a bug the day one is forgotten.
  view.addEventListener('pointerdown', (event) => {
    // the sheets are for reading and printing: nothing under the hand is the planning's
    if (previewing) return
    // the left button only — the right one belongs to the context menu, which
    // opens on `contextmenu` below
    if (event.button !== 0) return
    const at = event.target instanceof Element ? event.target : null
    // the card is its own world: a press in it is the card's
    if (at?.closest('.activity-card')) return
    // a note being typed is written by a press anywhere else, which is then only
    // that: the press's own default would keep the focus where it is, and a
    // commit repaints the board a gesture would have been measured on
    const typing = document.activeElement
    if (typing instanceof HTMLTextAreaElement && typing.classList.contains('board-notes-input') && !at?.closest('.board-notes-input')) {
      typing.blur()
      return
    }
    // the planning's name, typed in row one, is written by a press on the board
    // and the press is then ONLY that — the note's rule exactly. Everywhere
    // else the field's own `blur` writes it, because everywhere else the press
    // keeps its default; here that default is suppressed to hold the gesture,
    // so a name typed and then clicked away from was simply never written
    // (DECISIONS 2026-12-13, « Trois corrections »).
    if (typing instanceof HTMLInputElement && typing.classList.contains('picasso-title-input') && !at?.closest('.picasso-title-holder')) {
      bar.commitTitle()
      return
    }
    // The blocs and the panels are arranged where they stand, in Édition: the ✕
    // hides a bloc, its title takes it, a panel's inner edge resizes it. None of
    // these is on the planning, so none of them starts a gesture on it
    const editBloc = at?.closest<HTMLElement>('.board-block-edit')
    const remove = at?.closest<HTMLElement>('.board-block-remove')
    const head = at?.closest<HTMLElement>('.board-block-head')
    const panelGrip = at?.closest<HTMLElement>('.board-panel-grip')
    if (editBloc) {
      const kind = editBloc.closest<HTMLElement>('.board-block')?.dataset.bloc
      openList(kind === 'legend' ? openCategoriesDialog : kind === 'teams' ? openTeamsDialog : openResponsiblesDialog)
      return
    }
    if (remove) { store.setBlockShown(remove.closest<HTMLElement>('.board-block')?.dataset.bloc as ViewBlock, false); return }
    if (panelGrip) { grabPanel(panelGrip, event); return }
    if (head && !at?.closest('button')) { grabBloc(head.closest<HTMLElement>('.board-block')!, event); return }
    // the edge of a Track's name, or of the axis: a column to resize (notes 237)
    const grip = at?.closest<HTMLElement>('.board-grip')
    if (grip) { grabEdge(grip, event); return }
    // a stub of Day at an end of the camp, anywhere on it, adds one there
    const stubNode = at?.closest<HTMLElement>('.board-phantom')
    if (stubNode) {
      store.commitEditor()
      store.commitCell()
      addDayAt(stubNode.dataset.place === 'before' ? 'start' : 'end')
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
      commitCards()
      return
    }
    // Measured ONCE, here, and carried for the life of the gesture: every
    // later point is converted by adding the scroll, so a board that scrolls
    // under a still hand cannot invalidate it (notes 70).
    const metrics = measure(cols)
    const where = hitBoard(layout, metrics, pointIn(metrics, event))
    // an annotation lies over the boxes and takes the press where it is; once
    // pressed it is what an activity's box is: it moves, resizes and flips
    const box = at.closest<HTMLElement>('.board-box, .board-note')
    const activityId = box?.dataset.activityId ?? null
    const picking = selectingWith(event)
    // A click away from an open card commits it and is only a click: it
    // selects the box it landed on, opens no card, and starts no gesture —
    // the commit may repaint the board, and a gesture's pointer capture
    // cannot survive that (notes 153, 200).
    if (store.editor !== null || store.note !== null) {
      commitCards()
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
    commitCards()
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
      // The axis: its right edge used to be where the columns begin, and is
      // not any more — in Édition a stub of Day stands between the two, so
      // the edge sits that stub's width to the LEFT of the columns' origin,
      // which is the space every `edgeX` is said in (DECISIONS 2026-12-14).
      const widthPx = grip.closest('.board-corner')?.getBoundingClientRect().width ?? 0
      const stub = board.querySelector<HTMLElement>('.board-body > .board-phantom-before')
      subject = { kind: 'width', trackId: null, edgeX: -(stub?.offsetWidth ?? 0), widthPx, chPx }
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
    if (store.editor === null && store.note === null) return
    if (at?.closest('.activity-card, .board-cols')) return
    commitCards()
  }, true)

  // pressing a cell must not take the focus the editor is about to ask for
  view.addEventListener('mousedown', (event) => {
    const at = event.target instanceof Element ? event.target : null
    if (at?.closest('[data-cell]') && !at.closest('.cell-input')) event.preventDefault()
  })

  // ── The layout, arranged in place ─────────────────────────────────────────
  // A drag of a bloc, and a drag of a panel's grip. Neither writes until the
  // hand lets go, and each drop, toggle and resize is its own undo entry
  // (notes 306). Where a drop goes is `landBloc`'s answer, not this code's.

  /** Each panel as the screen shows it now: its rectangle and its blocs'. */
  function measurePanels(): PanelRect[] {
    return [...board.querySelectorAll<HTMLElement>('.board-blocks')].map((area) => {
      const r = area.getBoundingClientRect()
      return {
        place: area.dataset.place as BlockPlace, left: r.left, top: r.top, right: r.right, bottom: r.bottom,
        blocs: [...area.querySelectorAll<HTMLElement>(':scope > .board-block')]
          .map((n) => ({ kind: n.dataset.bloc as ViewBlock, rect: n.getBoundingClientRect() })),
      }
    })
  }

  /** The hand's distance from where it pressed before a press becomes a drag. */
  const TRAVEL = 4

  interface BlocDrag {
    kind: ViewBlock
    node: HTMLElement
    from: { x: number; y: number }
    panels: PanelRect[]
    phantom: HTMLElement | null
    marker: HTMLElement | null
    landing: BlocLanding | null
    stop: () => void
  }
  let blocDrag: BlocDrag | null = null

  function grabBloc(node: HTMLElement, event: PointerEvent): void {
    if (blocDrag !== null) return
    event.preventDefault()
    const drag: BlocDrag = {
      kind: node.dataset.bloc as ViewBlock, node, from: { x: event.clientX, y: event.clientY },
      panels: [], phantom: null, marker: null, landing: null, stop: () => {},
    }
    const grabbedAt = node.getBoundingClientRect()
    const offset = { x: event.clientX - grabbedAt.left, y: event.clientY - grabbedAt.top }
    const move = (e: PointerEvent): void => {
      if (drag.phantom === null) {
        if (Math.hypot(e.clientX - drag.from.x, e.clientY - drag.from.y) < TRAVEL) return
        // a blue rectangle the bloc's size flies with the hand; a panel that holds
        // nothing is not on screen, so a drop zone is laid over each such edge
        // for the length of the drag, and the panels are measured with them
        for (const place of ['top', 'bottom', 'left', 'right'] as const) {
          if (board.querySelector(`.board-blocks[data-place="${place}"]`) !== null) continue
          const zone = el('div', `board-blocks board-blocks-empty board-drop-zone board-drop-zone-${place}`, t('Drop a bloc here'))
          zone.dataset.place = place
          board.append(zone)
        }
        drag.panels = measurePanels()
        // the phantom has the size of what the bloc holds, not of the room it
        // was given: a copy laid out at its natural size, off screen, is measured
        const copy = node.cloneNode(true) as HTMLElement
        for (const gone of copy.querySelectorAll('button, textarea')) gone.remove()
        const probe = el('div', 'board-blocks board-phantom-probe')
        probe.append(copy)
        document.body.append(probe)
        const natural = copy.getBoundingClientRect()
        probe.remove()
        drag.phantom = el('div', 'board-bloc-phantom')
        drag.phantom.append(copy)
        drag.phantom.style.width = `${Math.min(natural.width + 16, 360)}px`
        drag.phantom.style.maxHeight = '260px'
        document.body.append(drag.phantom)
        offset.x = Math.min(offset.x, natural.width)
        offset.y = Math.min(offset.y, natural.height)
        node.classList.add('board-block-dragging')
      }
      drag.phantom.style.left = `${e.clientX - offset.x}px`
      drag.phantom.style.top = `${e.clientY - offset.y}px`
      drag.landing = landBloc({ x: e.clientX, y: e.clientY }, drag.panels, drag.kind)
      showBlocLanding(drag)
    }
    const up = (): void => { endBlocDrag(true) }
    document.addEventListener('pointermove', move)
    document.addEventListener('pointerup', up)
    document.addEventListener('pointercancel', up)
    drag.stop = () => {
      document.removeEventListener('pointermove', move)
      document.removeEventListener('pointerup', up)
      document.removeEventListener('pointercancel', up)
    }
    blocDrag = drag
  }

  /** Mark the panel the bloc would land in, and where in it. */
  function showBlocLanding(drag: BlocDrag): void {
    for (const area of board.querySelectorAll('.board-blocks')) area.classList.remove('board-blocks-target', 'board-blocks-full', 'board-blocks-sharing')
    drag.marker?.remove()
    drag.marker = null
    const landing = drag.landing
    if (landing === null) return
    const area = board.querySelector<HTMLElement>(`.board-blocks[data-place="${landing.place}"]`)
    if (area === null) return
    if (landing.kind === 'full') { area.classList.add('board-blocks-full'); return }
    area.classList.add('board-blocks-target', 'board-blocks-sharing')
    const others = [...area.querySelectorAll<HTMLElement>(':scope > .board-block')].filter((n) => n !== drag.node)
    // where it would sit: a filled blue rectangle that takes its share of the panel
    drag.marker = el('div', 'board-drop-marker')
    area.insertBefore(drag.marker, others[landing.index] ?? null)
  }

  /** A drop, or — with `commit` false — Escape. The one place a bloc drag ends. */
  function endBlocDrag(commit: boolean): void {
    const drag = blocDrag
    if (drag === null) return
    blocDrag = null
    drag.stop()
    drag.phantom?.remove()
    drag.marker?.remove()
    drag.node.classList.remove('board-block-dragging')
    for (const zone of board.querySelectorAll('.board-drop-zone')) zone.remove()
    for (const area of board.querySelectorAll('.board-blocks')) area.classList.remove('board-blocks-target', 'board-blocks-full', 'board-blocks-sharing')
    if (!commit || drag.phantom === null || drag.landing === null) return
    if (drag.landing.kind === 'full') {
      messages.say({ key: 'A panel holds three blocs at most.', persistent: false })
      return
    }
    store.moveBloc(drag.kind, drag.landing.place, drag.landing.index)
  }

  interface PanelGrip { node: HTMLElement; area: HTMLElement; place: BlockPlace; restore: string[]; stop: () => void }
  let panelGrip: PanelGrip | null = null

  function grabPanel(node: HTMLElement, event: PointerEvent): void {
    if (panelGrip !== null) return
    const place = node.dataset.place as BlockPlace
    const area = board.querySelector<HTMLElement>(`.board-blocks[data-place="${place}"]`)
    if (area === null) return
    event.preventDefault()
    const side = place === 'left' || place === 'right'
    // a size is `ch` wide on a side and `em` high above and below: read what
    // one of each is in pixels, here, rather than assume a font
    const probe = el('div', '')
    probe.style.cssText = `position:absolute;visibility:hidden;width:${side ? '1ch' : '1em'};height:0`
    area.append(probe)
    const unit = probe.getBoundingClientRect().width
    probe.remove()
    const r = area.getBoundingClientRect()
    const start = (side ? r.width : r.height) / unit
    const origin = side ? event.clientX : event.clientY
    // growing is toward the board: right of a left panel, left of a right one
    const sign = place === 'left' || place === 'top' ? 1 : -1
    const range = panelRange(place)
    let size = start
    let moved = false
    const props = ['--panel-w', '--panel-h', '--panel-maxh']
    const restore = props.map((p) => area.style.getPropertyValue(p))
    node.classList.add('board-panel-grip-held')
    const move = (e: PointerEvent): void => {
      const raw = start + (sign * ((side ? e.clientX : e.clientY) - origin)) / unit
      size = Math.min(range.max, Math.max(range.min, Math.round(raw * 2) / 2))
      moved = true
      if (side) area.style.setProperty('--panel-w', `${size}ch`)
      else { area.style.setProperty('--panel-h', `${size}em`); area.style.setProperty('--panel-maxh', 'none') }
    }
    // a press the hand has not travelled with writes nothing
    const up = (): void => { endPanelGrip(moved, () => size) }
    document.addEventListener('pointermove', move)
    document.addEventListener('pointerup', up)
    document.addEventListener('pointercancel', up)
    panelGrip = {
      node, area, place, restore,
      stop: () => {
        document.removeEventListener('pointermove', move)
        document.removeEventListener('pointerup', up)
        document.removeEventListener('pointercancel', up)
      },
    }
  }

  function endPanelGrip(commit: boolean, size: () => number = () => 0): void {
    const grip = panelGrip
    if (grip === null) return
    panelGrip = null
    grip.stop()
    grip.node.classList.remove('board-panel-grip-held')
    if (commit) {
      store.setPanelSize(grip.place, size())
      return
    }
    ['--panel-w', '--panel-h', '--panel-maxh'].forEach((p, i) => {
      if (grip.restore[i] === '') grip.area.style.removeProperty(p)
      else grip.area.style.setProperty(p, grip.restore[i])
    })
  }

  // ── the Notes bloc: a textarea while focused, the rendered note otherwise.
  // The blur commits, as one undo entry; Escape gives the typing up. ──
  view.addEventListener('focusin', (event) => {
    const shown = event.target instanceof HTMLElement && event.target.matches('.board-notes-view[data-notes]') ? event.target : null
    if (shown === null || store.mode !== 'edit') return
    const wrap = shown.closest('.board-block-note')
    const input = wrap?.querySelector<HTMLTextAreaElement>('.board-notes-input')
    if (!wrap || !input) return
    wrap.classList.add('board-notes-editing')
    input.focus()
  })
  view.addEventListener('focusout', (event) => {
    const input = event.target
    if (!(input instanceof HTMLTextAreaElement) || !input.classList.contains('board-notes-input')) return
    // a changed note repaints the board; an unchanged one only swaps back
    if (!store.setNotes(input.value)) input.closest('.board-block-note')?.classList.remove('board-notes-editing')
  })

  /** Escape: the nearest thing in flight gives way — a bloc in the hand, a grip,
   *  a note being typed, a gesture. */
  function escape(): void {
    if (blocDrag !== null) { endBlocDrag(false); return }
    if (panelGrip !== null) { endPanelGrip(false); return }
    const active = document.activeElement
    if (active instanceof HTMLTextAreaElement && active.classList.contains('board-notes-input')) {
      active.value = active.dataset.original ?? ''
      active.blur()
      return
    }
    if (grab !== null) { abandon(); return }
  }

  // A double-click opens the card, as `Enter` does: the first click of it
  // has already selected the box (notes 195).
  view.addEventListener('dblclick', (event) => {
    if (previewing) return
    // In Lecture a double-click ON THE PLANNING enters Édition and does
    // nothing else: it selects nothing and opens nothing, so that one gesture
    // arms and the next acts — on a box, on empty grid and on the band alike
    // (notes 283).
    if (store.mode === 'show') {
      if (!(event.target instanceof Element) || event.target.closest('.board-frame') === null) return
      event.preventDefault()
      window.getSelection()?.removeAllRanges()
      requestEdit()
      return
    }
    const box = event.target instanceof Element ? event.target.closest<HTMLElement>('.board-box, .board-note') : null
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
    if (previewing) return
    if (store.mode !== 'edit') return
    const at = event.target instanceof Element ? event.target : null
    if (at === null || at.closest('.activity-card')) return
    // the hours, and the whole header band: menus of the board's shape
    // (notes 239, 245). On the header the x of the click says which Track
    const axis = at.closest('.board-axis') !== null
    const head = at.closest<HTMLElement>('.board-head')
    if (axis || head !== null) {
      event.preventDefault()
      shapeMenu(event, head, at.closest<HTMLElement>('[data-field-id]')?.dataset.fieldId, at.closest('.board-phantom') !== null)
      return
    }
    if (!at.closest('.board-cols')) return
    event.preventDefault()
    menu?.close()
    // a Ctrl-click (a right-click on a Mac) pressed as a left button first:
    // whatever that started is not what the hand meant
    abandon()
    const activityId = at.closest<HTMLElement>('.board-box, .board-note')?.dataset.activityId ?? null
    // a click away from an open card writes what was typed (notes 153), and
    // may repaint: the grid is found again afterwards
    commitCards()
    const cols = board.querySelector<HTMLElement>('.board-cols')
    if (cols === null) return
    const metrics = measure(cols)
    // the column UNDER the pointer, through the box when there is one (notes 194)
    const spot = hitBoard(layout, metrics, pointIn(metrics, event))
    if (spot === null) return
    const known = activityId !== null && placedItem(store.doc, activityId) !== undefined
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
  function shapeMenu(event: MouseEvent, header: HTMLElement | null, fieldId?: string, overPhantom = false, forceCorner = false, only?: (items: MenuItem[]) => MenuItem[]): void {
    menu?.close()
    abandon()
    commitCards()
    let trackId: string | null = null
    let measuredWidth: number | undefined
    let overCorner = false
    let dayId: string | undefined
    const cols = board.querySelector<HTMLElement>('.board-cols')
    // the corner is the time axis's column, carried up the header: it answers
    // for the axis's width, not for a Track's
    const cornerBox = header?.querySelector('.board-corner')?.getBoundingClientRect()
    if (overPhantom) {
      // a stub of Day is no Day and no Track: only the camp's own items
    } else if (header !== null && cornerBox !== undefined && (forceCorner || event.clientX < cornerBox.right)) {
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
    const itemsNow = () => (only ?? ((items: MenuItem[]) => items))(menuFor(store.doc, overPhantom
      ? { selected: [], pointing: 'camp', canPaste: false }
      : overCorner
      ? { selected: [], pointing: 'corner', canPaste: false, ...(measuredWidth === undefined ? {} : { measuredWidth }), ...(fieldId === undefined ? {} : { fieldId }) }
      : trackId === null
      ? { selected: [], pointing: 'axis', canPaste: false }
      : { selected: [], pointing: 'track', canPaste: false, trackId, ...(dayId === undefined ? {} : { dayId }), ...(measuredWidth === undefined ? {} : { measuredWidth }) }))
    if (itemsNow().length === 0) return
    // a run of ticks is one undo entry, whichever way the menu ended
    store.beginMenu()
    menu = showMenu(itemsNow(), { x: event.clientX, y: event.clientY }, {
      say: (item) => 'literal' in item && item.literal === true ? item.label : t(item.label),
      onClose: () => { store.endMenu() },
      onPick: (action) => {
        if (action.kind === 'setting' && action.setting !== 'printScale') store.setShape(action.setting, action.value, action.trackId)
        else if (action.kind === 'track-visibility') {
          store.setTrackHidden(action.trackId, action.dayId, action.hidden)
          // a toggle keeps the menu open, its marks following
          menu?.update(itemsNow())
        } else doFieldAction(action)
      },
    })
  }

  /** A ruban button that drops one part of the board's shape menu under itself:
   *  the same menu as the right-click, cut down to what the button names. */
  function openShapeFrom(anchor: HTMLElement, pointing: 'axis' | 'camp', only: (items: MenuItem[]) => MenuItem[]): void {
    const at = anchor.getBoundingClientRect()
    shapeMenu(new MouseEvent('contextmenu', { clientX: at.left, clientY: at.bottom }), null, undefined, pointing === 'camp', false, only)
  }

  /** « Largeur »: there is nothing to type, a column's width is pulled by its
   *  border on the header — so the button says where. */
  function openWidthHint(): void {
    const dialog = newDialog('picasso-width-dialog')
    dialog.append(el('h2', 'picasso-dialog-title', t('Width')))
    dialog.append(el('p', '', t('Columns can be resized by dragging their border in the header.')))
    const close = document.createElement('button')
    close.type = 'button'
    close.textContent = t('Close')
    close.addEventListener('click', () => { dialog.close() })
    const row = el('div', 'picasso-dialog-actions')
    row.append(close)
    dialog.append(row)
    showDialog(dialog)
  }

  /** The ruban's « Champs d'en-tête »: the corner's menu, opened under the button. */
  function openCornerMenu(anchor: HTMLElement): void {
    const head = board.querySelector<HTMLElement>('.board-head')
    if (head === null) return
    const at = anchor.getBoundingClientRect()
    shapeMenu(new MouseEvent('contextmenu', { clientX: at.left, clientY: at.bottom }), head, undefined, false, true)
  }

  /** The corner's verbs on the band's rows. The menu has closed by the time
   *  one arrives. */
  function doFieldAction(action: MenuAction): void {
    switch (action.kind) {
      case 'date-format': store.setDateFormat(action.format); break
      case 'day-add': addDayAt(action.at); break
      case 'day-remove': askRemoveDay(action.at); break
      case 'tracks-dialog': openTracksDialog(); break
      case 'hours': general.hours(); break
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
    if (store.mode !== 'edit' || visitOpen) return
    store.beginMenu()
    visitOpen = true
    let selected = store.doc.tracks[0].id
    let dragging: string | null = null

    const dialog = newDialog('picasso-tracks-dialog')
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
      visitOpen = false
      dialog.close()
      render()
    }
    ok.addEventListener('click', () => { finishVisit(true) })
    cancel.addEventListener('click', () => { finishVisit(false) })
    // Escape is Cancel
    dialog.addEventListener('cancel', (event) => { event.preventDefault(); finishVisit(false) })
    paintTracks()
    showDialog(dialog)
  }

  /** The Teams and Categories dialogs, a visit of the same kind as the Tracks': the board is
   *  held until it closes, and then repaints once. */
  function openList(open: (host: ListHost) => void): void {
    if (store.mode !== 'edit' || visitOpen) return
    open({
      store, dialogs: { newDialog, showDialog, ask }, say: (message) => { messages.say(message) },
      visit: (open) => { visitOpen = open; if (!open) render() },
    })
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

  /** The dialog that declares a row: a title and a kind, which is all a row
   *  cannot be made without. Enter creates, Escape abandons, an empty title
   *  is refused with the card's shake and ring (notes 260). The scope was
   *  chosen by the menu item, and cannot change afterwards. */
  function askNewField(scope: 'day' | 'track' | 'planning'): void {
    const dialog = newDialog('picasso-field-dialog')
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
    showDialog(dialog)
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
      case 'create-note': store.createNoteHere(spot); break
      case 'to-annotation': store.turnIntoAnnotation(); break
      case 'to-activity': store.turnIntoActivity(); break
      case 'align': store.alignSelection(action.align); break
      case 'help': case 'setting': break
      default: break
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
    if (shown.kind === 'create') { showCreating(grab, shown.outline, shown.landing, shown.note); return }
    if (shown.kind === 'lasso') { showSweeping(grab, shown.rect, shown.ids); return }
    if (shown.kind === 'width') { showGuide(grab, shown.guideX, shown.width, shown.trackId === null); return }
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
    const node = board.querySelector(`.board-box[data-activity-id="${CSS.escape(activityId)}"], .board-note[data-activity-id="${CSS.escape(activityId)}"]`)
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
  function showCreating(held: Grab, outline: Outline, landing: Landing, note: boolean): void {
    const { pxPerMinute } = held.metrics
    const edge = outlining(held)
    // dotted while the hand is left of where it pressed: it will make an annotation
    edge.classList.toggle('board-outline-note', note)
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
   *
   * `axis` says the edge held is the time axis's, which is drawn differently
   * for one reason: the axis is STICKY at the scrollport's left edge, so on a
   * board scrolled sideways it is no longer where the layout left it. Its
   * line belongs against the axis a leader can SEE, not against the one the
   * content space remembers (DECISIONS 2026-12-14).
   */
  function showGuide(held: Grab, guideX: number, width: number, axis: boolean): void {
    let guide = held.outlines[0]
    if (!guide) {
      guide = el('div', 'board-guide')
      guide.append(el('span', 'board-guide-width'))
      held.cols.parentElement?.append(guide)
      held.outlines[0] = guide
    }
    const x = (held.cols as HTMLElement).offsetLeft + guideX
    guide.style.left = `${axis ? scrolledX() + x : x}px`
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
    // what colleagues did while the hand held the board was not painted: now it is
    paintPeers()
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
  /** What the grid cannot show goes to the message area, once per change. */
  function sayNotices(): void {
    const notices = boardNotices(layout, t)
    const key = JSON.stringify(notices)
    if (key === notified.key) return
    notified.key = key
    for (const dismiss of notified.dismiss) dismiss()
    notified.dismiss = notices.map((notice) => messages.say(notice))
  }

  function paint(): HTMLElement {
    layout = layoutBoard(store.doc, viewOptions())
    sayNotices()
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
    const box = board.querySelector(`.board-box[data-activity-id="${CSS.escape(id)}"], .board-note[data-activity-id="${CSS.escape(id)}"]`)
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
  let visitOpen = false
  /** Columns a Day added at the front has pushed the rest by, for one repaint. */
  let carriedColumns = 0

  function render(): void {
    if (visitOpen) return
    // while the sheets stand where the board was, the board is not repainted:
    // a changed document (an undo from the first row) repaints the sheets
    if (previewing) { if (store.doc !== sheetsOf || store.mode !== sheetsMode) showSheets(); return }
    // Nothing repaints between the grab and the drop: the element being
    // dragged holds the pointer capture, and replacing it would kill the
    // gesture at the next movement (notes 68). The store refuses everything
    // that could ask for one; this is the belt beside that brace.
    if (grab !== null || (store.doc === painted.doc && store.mode === painted.mode)) {
      markSelection(board, store.selection.ids)
      paintPeers()
      reveal()
      syncCard()
      syncNote()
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
    // the stub of Day in front takes room only in Édition: its width, now and
    // after, is what a change of mode would shift the view by
    const stubWidth = (frame: Element): number => frame.querySelector<HTMLElement>('.board-body .board-phantom-before')?.offsetWidth ?? 0
    const stubWas = stubWidth(board)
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
    mountStrip()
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
    // switching between Lecture and Édition adds or takes away that stub, which
    // pushes every column sideways: the scroll follows, so the view stays put
    if (now) now.scrollLeft += stubWidth(next) - stubWas
    // after the scroll is carried over, so that what the reader was looking
    // at is the starting point and only a selection off-screen moves it
    reveal()
    syncCard()
    syncNote()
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
      const entry = 'kind' in row ? row : null
      // a rule between the people and the teams of leaders that follow them
      if (entry?.team === true && i > 0 && (rows[i - 1] as Entry).team !== true) list.append(el('li', 'activity-card-rule'))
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

  /** Write whatever card is open: the click away from either. */
  function commitCards(): void {
    if (store.editor !== null) store.commitEditor()
    if (store.note !== null) store.commitNote(neededMinutes())
  }

  /** The annotation's card on screen: its node and the notes it was built for.
   *  Built when a session opens, let go when it closes. */
  let noteCard: { node: HTMLElement; ids: string; text: HTMLTextAreaElement; aligns: Record<Alignment, HTMLButtonElement> } | null = null

  /** The board's node of annotation `id`, or null when it draws none. */
  const noteNode = (id: string): HTMLElement | null =>
    board.querySelector<HTMLElement>(`.board-note[data-activity-id="${CSS.escape(id)}"]`)

  /** `node` reading `text`, aligned `align` — or as the document has it. */
  function showNote(node: HTMLElement, text: string | null, align: Alignment | null): void {
    const words = node.querySelector('.board-note-content')
    if (text !== null && words !== null && words.textContent !== text) words.textContent = text
    if (align !== null) node.className = node.className.replace(/board-note-(left|center|right)/, `board-note-${align}`)
  }

  /** How many minutes of the grid the draft text takes at the annotation's
   *  own width: measured off the board with a copy of the annotation, since
   *  only the page knows where a line breaks. 0 when it cannot be measured —
   *  and for several notes, whose heights are their own. */
  function neededMinutes(): number {
    const session = store.note
    if (session === null || session.ids.length > 1) return 0
    const cols = board.querySelector<HTMLElement>('.board-cols')
    const node = noteNode(session.id)
    if (cols === null || node === null) return 0
    const probe = node.cloneNode(false) as HTMLElement
    probe.textContent = session.text
    probe.className = `board-note board-note-${session.align ?? 'left'}`
    probe.style.height = 'auto'
    probe.style.visibility = 'hidden'
    probe.style.width = `${node.offsetWidth}px`
    probe.style.gridRow = '1'
    node.after(probe)
    const pixels = probe.offsetHeight
    probe.remove()
    return pixels / measure(cols).pxPerMinute
  }

  function closeNoteCard(): void {
    if (noteCard === null) return
    const node = noteCard.node
    noteCard = null
    node.classList.add('activity-card-closing')
    setTimeout(() => { node.remove() }, CARD_CLOSING_MS)
  }

  /** Bring the annotation's card in line with the store's session. */
  function syncNote(): void {
    if (noteCard !== null && !board.contains(noteCard.node)) noteCard = null
    const session = store.note
    if (session === null) {
      if (noteCard !== null) {
        // the board showed what was being typed: a card abandoned must give the
        // document's own words back, since nothing else repaints for it
        for (const gone of noteCard.ids.split(' ')) {
          const written = store.doc.annotations.find((a) => a.id === gone)
          const shown = noteNode(gone)
          if (written !== undefined && shown !== null) showNote(shown, written.text, written.align ?? 'left')
        }
        closeNoteCard()
      }
      return
    }
    // the board shows what is being typed, as it will read once written — on
    // each note of the card, for what was touched
    for (const id of session.ids) {
      const shown = noteNode(id)
      if (shown !== null) showNote(shown, session.touchedText ? session.text : null, session.touchedAlign ? session.align : null)
    }
    const key = session.ids.join(' ')
    if (noteCard !== null && noteCard.ids === key) {
      for (const [align, button] of Object.entries(noteCard.aligns)) button.setAttribute('aria-pressed', String(align === session.align))
      return
    }
    if (noteCard !== null) closeNoteCard()
    openNoteCard(session, noteNode(session.id))
  }

  function openNoteCard(session: NoteSession, anchor: HTMLElement | null): void {
    const cols = board.querySelector<HTMLElement>('.board-cols')
    if (cols === null) return
    const node = el('div', 'activity-card note-card')
    node.setAttribute('role', 'dialog')
    const text = document.createElement('textarea')
    text.className = 'note-card-text'
    text.rows = 4
    text.value = session.text
    // several notes that read differently: the field says so until it is typed in
    if (session.textMixed) text.placeholder = '—'
    text.setAttribute('aria-label', t('Annotation'))
    text.addEventListener('input', () => { store.notePress({ kind: 'text', value: text.value }) })
    const bar = el('div', 'note-card-aligns')
    bar.setAttribute('role', 'group')
    const aligns = {} as Record<Alignment, HTMLButtonElement>
    for (const [align, label] of [['left', t('Left')], ['center', t('Centre')], ['right', t('Right')]] as const) {
      const button = el('button', 'note-card-align') as HTMLButtonElement
      button.type = 'button'
      button.title = label
      button.setAttribute('aria-label', label)
      button.setAttribute('aria-pressed', String(align === session.align))
      button.append(alignIcon(align))
      // choosing an alignment must not take the focus from the text
      button.addEventListener('mousedown', (event) => { event.preventDefault() })
      button.addEventListener('click', () => { store.notePress({ kind: 'align', value: align }) })
      aligns[align] = button
      bar.append(button)
    }
    const close = el('button', 'note-card-close', '✕')
    close.setAttribute('type', 'button')
    close.setAttribute('aria-label', t('Close'))
    close.addEventListener('click', () => { commitCards() })
    // the text with the alignments under it, and the ✕ at the top right
    const column = el('div', 'note-card-column')
    column.append(text, bar)
    node.append(column, close)
    // the card's keys, and only the card's: a letter typed here is a letter
    node.addEventListener('keydown', (event) => {
      event.stopPropagation()
      if (event.key === 'Escape') { event.preventDefault(); store.notePress({ kind: 'escape' }) }
      // Enter validates, Ctrl+Enter validates and opens the next item of the
      // board, Ctrl+Shift+Enter the previous one; Shift+Enter alone is the line
      // break of the text field
      else if (event.key === 'Enter' && !event.isComposing && (!event.shiftKey || event.ctrlKey || event.metaKey)) {
        event.preventDefault()
        const chain = event.ctrlKey || event.metaKey ? (event.shiftKey ? -1 : 1) : undefined
        store.notePress({ kind: 'enter', needed: neededMinutes(), ...(chain === undefined ? {} : { chain }) })
      }
    })
    if (anchor !== null) {
      const head = board.querySelector('.board-head')
      const axis = board.querySelector('.board-axis')
      anchor.style.scrollMarginTop = `${head === null ? 0 : head.getBoundingClientRect().height}px`
      anchor.style.scrollMarginLeft = `${axis === null ? 0 : axis.getBoundingClientRect().width}px`
      anchor.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
    cols.append(node)
    noteCard = { node, ids: session.ids.join(' '), text, aligns }
    place(node, anchor, cols)
    text.focus({ preventScroll: true })
    text.select()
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
      input.value = draftText(session, name)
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
    // the three reference rows; each ↗ opens the editor of its own entity
    // (notes 156, 350)
    const rows: [Exclude<EditorField, 'label'>, string][] = [['category', t('Category')], ['responsible', t('Responsible')], ['team', t('Team')]]
    for (const [name, title] of rows) {
      const row = el('div', 'activity-card-field')
      const goto = el('button', 'activity-card-goto', '↗')
      goto.setAttribute('type', 'button')
      goto.setAttribute('tabindex', '-1')
      goto.setAttribute('aria-label', t('Edit {what}', { what: title }))
      // the card commits what was typed and closes, and only then does the
      // editor open: a session inside a session would make « one card is one
      // undo entry » false (editors notes 350). It does not come back.
      goto.addEventListener('mousedown', (event) => { event.preventDefault() })
      goto.addEventListener('click', () => {
        store.commitEditor()
        openList(name === 'category' ? openCategoriesDialog : name === 'responsible' ? openResponsiblesDialog : openTeamsDialog)
      })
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
        // Ctrl+Enter chains to the next item, Ctrl+Shift+Enter to the previous
        // one — in both cards, so that each key means one thing
        const chain = event.ctrlKey || event.metaKey ? (event.shiftKey ? -1 : 1) : undefined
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
    // the card is already placed in view: a focus that scrolled would move the board under it
    input.focus({ preventScroll: true })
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
      if (input.value !== draftText(session, name) && !(session.mixed[name] && !session.touched.has(name))) {
        input.value = draftText(session, name)
      }
      input.classList.toggle('activity-card-refused', session.refused && name === session.field)
    }
    // Tab moved the field: the focus follows, and the text is there to replace
    const active = activeInput(session)
    // …and so does a focus left on nothing by the removal of its own row
    const lost = document.activeElement === null || document.activeElement === document.body
    if ((lost || card.node.contains(document.activeElement)) && document.activeElement !== active) {
      active.focus({ preventScroll: true })
      active.select()
    }
    showList(session)
    // a row more or less changes the card's height: put it back where it fits
    if (card.node.offsetHeight !== card.height) {
      card.height = card.node.offsetHeight
      place(card.node, card.box, card.cols)
    }
  }

  /** What a field shows: its draft, except that the alias row says its name in the reader's language. */
  function draftText(session: EditorSession, name: EditorField): string {
    return name === 'category' && session.categoryId === TEXT_ALIAS ? t(TEXT_ALIAS_LABEL) : session.draft[name]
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
    if (entry.kind === 'alias') return t(entry.label)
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
      const entry = 'kind' in row ? row : null
      // a rule between the people and the teams of leaders that follow them
      if (entry?.team === true && i > 0 && (rows[i - 1] as Entry).team !== true) list.append(el('li', 'activity-card-rule'))
      const item = el('li', i === session.highlighted ? 'activity-card-row activity-card-row-on' : 'activity-card-row')
      item.setAttribute('role', 'option')
      item.dataset.index = String(i)
      const chip = el('span', 'activity-card-chip')
      if (row.color !== null) chip.style.background = row.color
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

  const general = createGeneral({
    store, dialogs: { newDialog, showDialog, ask }, say: (message) => { messages.say(message) },
    addDay: addDayAt, removeDay: askRemoveDay, declareField: () => { askNewField('planning') },
  })

  /** Édition begins — and, unless the identity is still to be minted by the
   *  next save, this computer has now edited this document. Entering with no
   *  question at all is « continuer ce planning »: the same identity, the
   *  same history, the same file. */
  function startEditing(outcome: GateOutcome = gateOutcome('continue')): void {
    store.setMode('edit')
    // an armed copy has no identity yet: stamping the ORIGINAL's would exempt
    // it from the gate the next time it is opened, whatever became of the copy
    if (outcome.remember) rememberEdit(modeMemory, docId, Date.now())
    // A browser with no save picker can only ever hand a file to the downloads
    // folder — including every save of this planning from here on. That is
    // worth knowing BEFORE an afternoon's work and not only at the moment a
    // planning is created, so it is said on the way into Édition (Julien,
    // 2026-12-05), once per session.
    if (!canWriteInPlace() && !browserToldOnce) {
      browserToldOnce = true
      messages.say(noSavePickerMessage())
    }
  }

  /** The gate's subtitle: which of the two cases this question is being asked
   *  in — a file this computer has never edited, or one it has not edited for
   *  a long time, said in a unit a leader would use (notes 405). */
  function gateSubtitle(reason: GateReason): string {
    return reason.kind === 'never'
      ? t('This file has never been edited on this computer.')
      // the threshold, not an age: it is the fact that explains the question
      : t('This file has not been edited on this computer for more than {weeks} weeks.', { weeks: GATE_WEEKS })
  }

  /** One way out of the gate: a button that says, in the first person, what
   *  the leader is telling the app. No description under it — the three
   *  sentences ARE the explanation, and a paragraph under each one made three
   *  blocks of prose out of a question with three answers (Julien, after the
   *  browser pass of 2026-12-05). What they mean for the history and for
   *  editing together is said once, under all three. */
  function gateChoice(label: string, take: () => void): HTMLButtonElement {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'picasso-gate-take'
    button.textContent = label
    button.addEventListener('click', take)
    return button
  }

  /** A sentence with one `**bold**` run honoured, so the sentence stays one
   *  catalogue key and the translator decides which word carries the weight. */
  function emphasised(className: string, sentence: string): HTMLElement {
    const text = el('p', className)
    sentence.split('**').forEach((run, index) => {
      if (run === '') return
      text.append(index % 2 === 0 ? document.createTextNode(run) : el('strong', '', run))
    })
    return text
  }

  /**
   * Asked for by the slider and by a double-click: straight in when this
   * computer edited the document lately, through the gate when it never has
   * or not for three weeks (notes 284).
   *
   * The question is one of IDENTITY (notes 405) — « ce planning a-t-il déjà
   * été modifié ici ? » — because the way a camp's planning has always been
   * copied is by duplicating the file in a file manager, and the two files
   * then claim one `docId`, on which the history, the gate's own memory and
   * (one slice from now) the collaboration room are all keyed.
   *
   * One dialog serves both cases and its subtitle says which this is. Three
   * ways out, each with its consequence under its own button; the title field
   * belongs to the branch that renames and is read by nothing else. Escape,
   * the backdrop and Annuler all leave the mode, the document and the dirty
   * state exactly as they were, and nothing reaches the disk on any branch
   * before an explicit save.
   */
  function requestEdit(): void {
    if (store.mode === 'edit') return
    // A recovery offer is standing (the history found work this file does not
    // carry). Édition waits for that answer — but it used to wait SILENTLY:
    // the slider moved back and nothing happened and nothing was said, which
    // reads as a broken control rather than as a question awaiting an answer.
    // Found during the browser pass of 2026-12-05, blocking the gate itself.
    if (historyUi.offered()) {
      messages.say({ key: 'Answer the question about the recovered work first — restore it, or discard it.', persistent: false })
      return
    }
    if (!needsGate(modeMemory, docId, Date.now())) { startEditing(); return }
    const dialog = newDialog('picasso-gate-dialog')
    // The first line is the STATE this file is in, not a question: it is why
    // anything is being asked. The question itself is in the three buttons,
    // each phrased as what the leader is telling the app.
    dialog.append(el('h2', 'picasso-dialog-title', gateSubtitle(gateReason(modeMemory, docId))))
    const answer = (given: GateAnswer): void => { dialog.close(); answerGate(given) }
    const choices = el('div', 'picasso-gate-choices')
    choices.append(
      gateChoice(t('Do not modify this planning and edit a copy'), () => { answer('copy') }),
      gateChoice(t('This planning is already a new copy of another planning'), () => { answer('new-planning') }),
      gateChoice(t('This is not a new planning, I want to edit it'), () => { answer('continue') }),
    )
    // Said once, under all three: what an identity is for. Without it the
    // middle answer is a riddle — nobody can tell the app what it has never
    // been told matters (Julien, 2026-12-05).
    const note = el('p', 'picasso-gate-note', t(
      'Picasso knows a planning by an invisible identity: its history is kept under it, and editing together will use it. Two files sharing one identity share one history — so if you duplicated this file to start a new camp, say so here.'))
    const stay = document.createElement('button')
    stay.type = 'button'
    stay.textContent = t('Cancel')
    stay.addEventListener('click', () => { answer('cancel') })
    const actions = el('div', 'picasso-dialog-actions')
    actions.append(stay)
    dialog.append(choices, note, actions)
    showDialog(dialog)
    // The common answer has the keyboard, and it is a safe one: a return
    // pressed out of habit edits this planning and replaces nothing.
    ;(choices.lastElementChild as HTMLButtonElement).focus()
  }

  /** The gate's answer, acted on (notes 405–408). The two branches that make
   *  a planning of their own ask for its name in a second dialog. */
  function answerGate(answer: GateAnswer): void {
    const outcome = gateOutcome(answer)
    if (!outcome.edit) return
    // Both branches that end in a planning of their own are named in a dialog
    // of their own, right after this one, and commit only once it is
    // confirmed. The gate asks what this file IS; naming it is the next
    // question, not part of the same one.
    if (outcome.arm) { askCopyTitle(); return }
    if (outcome.reidentify) { askNewPlanningTitle(); return }
    // « continuer ce planning » promises THIS file: a copy armed earlier and
    // then left in Lecture is disarmed here, or the next save would go
    // looking for a file this branch said it would not pick
    armed = false
    startEditing(outcome)
  }

  /**
   * « C'est un nouveau planning »: this file holds a planning of its own from
   * now on — what the leader who already duplicated the file in their file
   * manager wants, so that they are not made to copy a copy (story 30).
   *
   * The identity is minted HERE, on the document on screen: a new `docId`, no
   * `collab` (no minted identity inherits the keys — two plannings in one
   * collaboration room is a mess that would surface months from now, notes
   * 408), the title the dialog's field held, and everything else kept, since
   * it IS this camp's planning and only no longer the same document. No file
   * is picked and nothing is written; the next ordinary save rewrites the file
   * that was opened. That is the accepted risk of the slice, and the third
   * description of the dialog is its mitigation (notes 406).
   *
   * One undoable step, and dirty: Ctrl+Z gives the planning's old name back.
   * The identity does not come back with it — undo moves content and never
   * identity, here as in `store.ts` — which is why this session's `docId`,
   * the gate's memory and the history are all pointed at the new one at once.
   */
  function becomeNewPlanning(title: string): void {
    const named = title.trim() === '' ? store.doc.title : title.trim()
    const minted = copyPlanningFrom(store.doc, { title: named, startDate: store.doc.startDate })
    // no picker, no second file: the save ahead is an ordinary one. The old
    // identity's entries are left alone — the original file, wherever it is,
    // keeps its own timeline (notes 407) — and this identity opens an empty one.
    takeNewIdentity(minted, { arm: false, inherit: false })
    startEditing(gateOutcome('new-planning'))
    sayState()
    messages.say({ key: 'This file is now a planning of its own — saving replaces it.', persistent: false })
  }

  /**
   * The one body of every « this window now holds a planning of its own »: the
   * identity minted on the document on screen is put in place as one undoable,
   * dirty step; this session's `docId` is pointed at it (undo moves content,
   * never identity); and the history is re-opened under it — empty, or with
   * the old identity's entries COPIED (never moved: another tab of this
   * computer may still work under the old one). `arm` says whether the next
   * save must pick a file of its own.
   */
  function takeNewIdentity(minted: PlanningDoc, how: { arm: boolean; inherit: boolean }): void {
    store.restoreDoc(minted)
    docId = minted.docId
    armed = how.arm
    // `open` / `inherit` cancel the write the restore just scheduled under the
    // old id, so the live head is asked for again under the new one
    const reopened: Promise<unknown> = how.inherit ? history.inherit(minted) : history.open(minted)
    reopened
      .then(() => {
        // the panel, if it is open, is listing a timeline that is no longer
        // this planning's
        historyUi.refresh()
        history.changed(store.doc, store.dirty)
      })
      .catch(() => { /* no history: the file still works */ })
  }

  /**
   * The leader declined to work together (sync, ticket 07): this document is a
   * copy from now on, a new `docId` and no `collab`. Unlike « c'est un nouveau
   * planning », which says « saving replaces it », a copy made by refusing must
   * NEVER silently overwrite the file it came from — that file is what the
   * others still hold — so the copy is ARMED: its next save asks where to put
   * it, as « Éditer une copie » does, and the bar says « Copy — unsaved ». Its
   * identity is already its own (the room had to be left now), so that save
   * writes it as it is and does not mint a second one. The history is COPIED
   * (the spec asks for the timeline of the work being continued), where a new
   * planning starts empty. The mode is left as it is. Leaving the room is the
   * caller's.
   */
  function becomeRoomCopy(): void {
    const minted = copyPlanningFrom(store.doc, { title: copyTitle(store.doc.title, t('(copy)')), startDate: store.doc.startDate })
    takeNewIdentity(minted, { arm: true, inherit: true })
    sayState()
  }

  /** « En faire une copie »: the copy is named at once and the change applied
   *  at once; nothing is written. Naming a FILE before knowing whether the
   *  edit will be kept is the wrong order — the next save arms the picker
   *  (notes 285). Cancelling leaves the planning in Lecture, unarmed. */
  function askPlanningTitle(opts: {
    /** The question, as the dialog's own heading. */
    question: string
    /** What saving will do, when that is worth a sentence of its own. */
    warning?: string
    /** The label over the field. */
    label: string
    value: string
    confirm: (title: string) => void
  }): void {
    const dialog = newDialog('picasso-field-dialog')
    const form = document.createElement('form')
    form.method = 'dialog'
    const name = document.createElement('input')
    name.type = 'text'
    name.autocomplete = 'off'
    name.className = 'picasso-field-input'
    name.value = opts.value
    const label = el('label', '', opts.label)
    label.append(name)
    const cancel = document.createElement('button')
    cancel.type = 'button'
    cancel.textContent = t('Cancel')
    const ok = document.createElement('button')
    ok.type = 'submit'
    ok.textContent = t('OK')
    const actions = el('div', 'picasso-dialog-actions')
    actions.append(cancel, ok)
    dialog.append(el('h2', 'picasso-dialog-title', opts.question))
    if (opts.warning !== undefined) dialog.append(emphasised('picasso-gate-note', opts.warning))
    form.append(label, actions)
    dialog.append(form)
    cancel.addEventListener('click', () => { dialog.close() })
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      if (name.value.trim() === '') { name.focus(); return }
      dialog.close()
      opts.confirm(name.value)
    })
    showDialog(dialog)
    name.focus()
    name.select()
  }

  /** « Garder ce planning intact et travailler sur une copie »: the copy is
   *  named at once and the change applied at once; nothing is written. Naming
   *  a FILE before knowing whether the edit will be kept is the wrong order —
   *  the next save arms the picker (notes 285). Cancelling leaves Lecture. */
  function askCopyTitle(): void {
    askPlanningTitle({
      question: t('Name the copy'),
      label: t('Title of the copy'),
      value: copyTitle(store.doc.title, t('(copy)')),
      confirm: (title) => {
        startEditing(gateOutcome('copy'))
        store.setTitle(title)
        armed = true
        sayState()
      },
    })
  }

  /**
   * « Ce planning est déjà une nouvelle copie d'un autre planning »: the name
   * is asked in a dialog of its own, right after, as the copy's is.
   *
   * It was a field inside the gate — one block among three, which made the
   * middle answer look like a form and the other two like buttons. Two
   * dialogs in a row is the shape Julien asked for (2026-12-05), and it also
   * puts this branch's consequence where the decision now is: « en
   * enregistrant, vous REMPLACEREZ ce fichier » is this dialog's own warning,
   * and cancelling it leaves Lecture with nothing done (notes 406).
   */
  function askNewPlanningTitle(): void {
    askPlanningTitle({
      question: t('This is a new planning. Would you like to change its name?'),
      warning: t('This file becomes a planning of its own, from what it holds now. When you save, you will **replace** this file.'),
      label: t('Title of the new planning'),
      value: copyTitle(store.doc.title, t('(copy)')),
      confirm: (title) => { becomeNewPlanning(title) },
    })
  }

  /** Tell the chrome how things stand: the bar's title, mode, saved state and
   *  undo steps, the ruban's table, and the page's own title. */
  function sayState(): void {
    bar.update({
      title: store.doc.title,
      editing: store.mode === 'edit',
      dirty: store.dirty,
      copy: armed,
      backedUp: history.backedUp === true,
      undo: store.undoLabel,
      redo: store.redoLabel,
    })
    ruban.update()
    document.title = `${store.doc.title} — ${appConfig().appName}`
  }

  /**
   * The interface language changed (À propos).
   *
   * Nothing about the document changes: a language is a reader's preference
   * on this machine and never the file's (docs/PLATFORM.md §3), so there is
   * no edit, no undo entry, nothing to save. What has to happen is that every
   * label written ONCE — a group's name, the mode's two words, the day names
   * painted into the board — is written again.
   *
   * Not a reload, which would start again from the file and throw away
   * unsaved work; and not a remount, which would lose the undo stack and ask
   * the history for a recovery all over again. The board is forced to repaint
   * the way leaving the aperçu forces it: by saying that what is painted is
   * no document at all.
   */
  function relabel(): void {
    bar.relabel()
    ruban.relabel()
    historyUi.relabel()
    labelStrip()
    painted = { doc: null as never, mode: store.mode }
    sheetsOf = null
    sayState()
    render()
  }

  /** The planning's background colour: the browser's own picker, applied when it
   *  closes (one undo entry), and a way back to white. */
  function openBackground(): void {
    const dialog = newDialog('picasso-background-dialog')
    dialog.append(el('h2', 'picasso-dialog-title', t('Background color')))
    const input = document.createElement('input')
    input.type = 'color'
    input.value = store.doc.view?.background ?? '#ffffff'
    input.ariaLabel = t('Background color')
    input.addEventListener('change', () => { store.setBackground(input.value) })
    const reset = document.createElement('button')
    reset.type = 'button'
    reset.textContent = t('Reset to white')
    reset.addEventListener('click', () => { store.setBackground(null); input.value = '#ffffff' })
    const close = document.createElement('button')
    close.type = 'button'
    close.textContent = t('Close')
    close.addEventListener('click', () => { dialog.close() })
    const row = el('div', 'picasso-dialog-actions')
    row.append(input, reset, close)
    dialog.append(row)
    showDialog(dialog)
  }

  /** The blocs' checklist, dropped from its button and kept open between ticks.
   *  Each tick is its own undo entry — there is no visit to fold them into
   *  (notes 306) — and the marks follow the document. */
  function openBlocksMenu(anchor: HTMLElement): void {
    menu?.close()
    const at = anchor.getBoundingClientRect()
    menu = showMenu(blocksMenu(store.doc), { x: at.left, y: at.bottom }, {
      say: (item) => t(item.label),
      onPick: (action) => {
        if (action.kind !== 'bloc-visibility') return
        store.setBlockShown(action.block, action.show)
        menu?.update(blocksMenu(store.doc))
      },
    })
  }

  // ── The aperçu: the sheets stand where the board was ──
  // A mode, not a dialog (print notes 354): the board and its panels give way,
  // the bar and the ruban stay, so « non enregistré » stays true and the mode
  // can be left from where it was entered.

  /** How wide one `ch` is in the board's font, in board font-size units — the
   *  one fact the print geometry cannot know, measured here once and handed in. */
  function chInU(): number {
    if (chWidth > 0) return chWidth
    const probe = el('div', '')
    probe.style.cssText = 'position:absolute;visibility:hidden;font-size:100px;width:100ch;height:0'
    view.append(probe)
    chWidth = probe.getBoundingClientRect().width / 100 / 100
    probe.remove()
    return chWidth > 0 ? chWidth : 0.6
  }

  /** The sheets for the document as it is now, in their frame: a scroller with
   *  the sheets fitted to its width, the panel of print settings beside it, and
   *  the strip that says what the sheets are underneath. */
  function paintPreview(): HTMLElement {
    const sheetLayout = layoutBoard(store.doc, { ...viewOptions(), mode: 'show', surface: 'paper' })
    const { paper, print } = resolveView(store.doc)
    const plan = planSheets(sheetLayout, paper, chInU(), print)
    const frame = el('div', 'picasso-sheets-view')
    const main = el('div', 'sheets-main')
    const scroll = el('div', 'picasso-sheets-scroll')
    const date = new Date().toLocaleDateString()
    const { footer: footerSummary, warnings } = printReadout(plan, paper, t)
    const sheets = paintSheets(sheetLayout, plan, paper, (sheet) => furnitureOf(sheet, plan.sheets.length, {
      title: store.doc.title, print, date, summary: footerSummary,
      sheetLabel: (x, y) => t('sheet {x} / {y}', { x: String(x), y: String(y) }),
    }), print, store.mode === 'edit')
    scroll.append(sheets)
    // « Échelle des jours » is in the panel, with the page controls; the screen's
    // zoom stays at the bottom right, where this app says « my screen, not my
    // document » (print notes 355)
    const panel = paintPrintPanel({
      paper, print, percent: plan.scale * 100, scaleTyped: plan.source === 'manual', editing: store.mode === 'edit',
      setPaper: (change) => { store.setPaper(change) },
      setPrint: (change) => { store.setPrint(change) },
      printNow: () => { window.print() },
      hasAnnexe: print.annexe !== null,
      addAnnexe: () => { store.addAnnexe() },
      removeAnnexe: () => { store.removeAnnexe() },
      unused: unusedBlocs(store.doc),
      // set to print, yet on no sheet: it has nothing to say (an empty note)
      empty: VIEW_BLOCKS.filter((b) => resolveView(store.doc).blocks[b].printOn !== 'none'
        && !sheetLayout.blocks.some((k) => k.kind === b) && !(sheetLayout.annexe ?? []).some((k) => k.block.kind === b)),
      // from the tray the hand holds no part of the bloc: it lands where the pointer is
      dragBloc: (block) => { draggedBloc = block; grabOffset = { x: 0, y: 0 } },
      dropOnTray: (block) => { store.setBlockPrint(block, 'none') },
    })
    const left = el('div', 'sheets-left')
    left.append(scroll)
    main.append(left, panel)
    // what the sheets cannot show at a glance, and what is worth a warning
    const stripNode = el('div', 'sheets-strip')
    for (const warning of warnings) stripNode.append(el('span', 'sheets-warning', warning))
    // the pages as a row of small sheets, in the middle: a click goes to that sheet
    const carousel = el('div', 'sheets-carousel')
    const { width: pw, height: ph } = paperMillimetres(paper)
    plan.sheets.forEach((sheet) => {
      // the annexe is just « A »: its name is too wide for a small sheet
      const thumb = el('button', 'sheets-thumb', sheet.annexe === true ? 'A' : '') as HTMLButtonElement
      // the sheet as its activities and nothing else: its number is in the tooltip
      for (const r of miniRects(sheetLayout, sheet)) {
        const mark = el('span', 'sheets-mini')
        mark.style.cssText = `left:${r.x * 100}%;top:${r.y * 100}%;width:${r.w * 100}%;height:${r.h * 100}%;background:${r.color ?? '#b9b5ac'}`
        thumb.append(mark)
      }
      thumb.type = 'button'
      thumb.style.aspectRatio = `${pw} / ${ph}`
      thumb.dataset.sheet = String(sheet.index)
      thumb.title = sheet.annexe === true ? t('Annexe') : t('sheet {x} / {y}', { x: String(sheet.index + 1), y: String(plan.sheets.length) })
      thumb.addEventListener('click', () => {
        // the sheets scroll to show it, wherever it is; the popup of a field goes with the move
        scroll.querySelector<HTMLElement>(`.sheet[data-sheet="${sheet.index}"]`)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'center' })
      })
      carousel.append(thumb)
    })
    stripNode.append(carousel)
    // the sheets in view are lit in the row: one observer per painted preview
    thumbObserver?.disconnect()
    const ratios = new Map<string, number>()
    thumbObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) ratios.set((entry.target as HTMLElement).dataset.sheet ?? '', entry.intersectionRatio)
      const best = Math.max(0, ...ratios.values())
      // those at least a third in view, or the one most in view when none is
      for (const thumb of carousel.querySelectorAll<HTMLElement>('.sheets-thumb')) {
        const r = ratios.get(thumb.dataset.sheet ?? '') ?? 0
        thumb.classList.toggle('sheets-thumb-on', r > 0 && (r >= 0.33 || r === best))
      }
    }, { root: scroll, threshold: [0, 0.1, 0.33, 0.5, 0.75, 1] })
    for (const sheetNode of sheets.querySelectorAll('.sheet')) thumbObserver.observe(sheetNode)
    left.append(stripNode)
    frame.append(main)
    // A bloc is taken by its title on a sheet and put down on another sheet — the
    // panel of the edge nearest the drop — or in the tray, which removes it from
    // the paper: the same store action as « Retirer du papier » (notes 379)
    scroll.addEventListener('dragstart', (event) => {
      // a bloc is taken by any part of it
      const bloc = (event.target instanceof Element ? event.target.closest<HTMLElement>('.board-block') : null)?.dataset.bloc
      if (bloc === undefined) return
      event.dataTransfer?.setData('text/x-picasso-bloc', bloc)
      draggedBloc = bloc as ViewBlock
      // where in the bloc the hand holds it, so that it lands where it was carried to
      const held = (event.target as Element).closest<HTMLElement>('.board-block')!.getBoundingClientRect()
      grabOffset = { x: event.clientX - held.left, y: event.clientY - held.top }
    })
    const clearOver = (): void => {
      for (const other of scroll.querySelectorAll('.sheet-over')) other.classList.remove('sheet-over')
      for (const zone of scroll.querySelectorAll('.sheet-drop')) zone.remove()
    }
    scroll.addEventListener('dragend', () => { draggedBloc = null; grabOffset = { x: 0, y: 0 }; clearOver() })
    /** The annexe's millimetre under a pointer: the margin box's top-left is the origin. */
    const annexePoint = (sheet: HTMLElement, event: DragEvent): { x: number; y: number } | null => {
      const area = sheet.querySelector<HTMLElement>('.sheet-annexe-area')
      if (area === null) return null
      const box = area.getBoundingClientRect()
      const perMm = box.width / annexeBounds(paper).width
      if (!(perMm > 0)) return null
      return { x: (event.clientX - grabOffset.x - box.left) / perMm, y: (event.clientY - grabOffset.y - box.top) / perMm }
    }
    scroll.addEventListener('dragover', (event) => {
      if (draggedBloc === null) return
      const sheet = event.target instanceof Element ? event.target.closest<HTMLElement>('.sheet') : null
      if (sheet === null) { clearOver(); return }
      event.preventDefault()
      // on the annexe: a box at the snapped place it would land, or none where it would be removed
      if (sheet.classList.contains('sheet-annexe')) {
        const at = annexePoint(sheet, event)
        for (const other of scroll.querySelectorAll('.sheet-drop')) other.remove()
        if (at === null) return
        const landing = landOnAnnexe(at.x, at.y, annexeBounds(paper))
        const zone = el('div', `sheet-drop sheet-drop-annexe${landing.kind === 'removed' ? ' sheet-drop-removed' : ''}`)
        const perMm = sheet.querySelector<HTMLElement>('.sheet-annexe-area')!.getBoundingClientRect().width / annexeBounds(paper).width
        if (landing.kind === 'land') {
          zone.style.left = `${landing.x}mm`
          zone.style.top = `${landing.y}mm`
        } else {
          // let go here and it leaves the paper: said where the hand is
          const box = sheet.querySelector<HTMLElement>('.sheet-annexe-area')!.getBoundingClientRect()
          zone.style.left = `${(event.clientX - box.left) / perMm - 25}mm`
          zone.style.top = `${(event.clientY - box.top) / perMm - 12}mm`
        }
        sheet.querySelector('.sheet-annexe-area')?.append(zone)
        return
      }
      // show where the bloc would land: the panel of the nearest edge, as wide as it will be
      const box = sheet.getBoundingClientRect()
      const place = edgeDrop(event.clientX - box.left, event.clientY - box.top, box.width, box.height)
      let zone = sheet.querySelector<HTMLElement>('.sheet-drop')
      if (zone !== null && zone.dataset.place !== place) { zone.remove(); zone = null }
      for (const other of scroll.querySelectorAll('.sheet-drop')) if (other.parentElement !== sheet.querySelector('.sheet-content')) other.remove()
      if (zone === null) {
        zone = el('div', `sheet-drop sheet-drop-${place}`)
        zone.dataset.place = place
        const side = place === 'left' || place === 'right'
        zone.style[side ? 'width' : 'height'] = `${panelSizeU(print, place) * PX_PER_U * plan.scale}px`
        sheet.querySelector('.sheet-content')?.append(zone)
      }
    })
    scroll.addEventListener('dragleave', (event) => {
      // out of the sheets altogether: nothing is the destination any more
      if (!(event.relatedTarget instanceof Element) || event.relatedTarget.closest('.sheets-grid') === null) clearOver()
    })
    scroll.addEventListener('drop', (event) => {
      clearOver()
      const sheet = event.target instanceof Element ? event.target.closest<HTMLElement>('.sheet') : null
      const block = draggedBloc
      draggedBloc = null
      if (sheet === null || block === null) return
      event.preventDefault()
      const box = sheet.getBoundingClientRect()
      if (sheet.classList.contains('sheet-annexe')) {
        const at = annexePoint(sheet, event)
        if (at !== null) store.placeBlocOnAnnexe(block, at.x, at.y)
        return
      }
      store.placeBlocOnPaper(block, edgeDrop(event.clientX - box.left, event.clientY - box.top, box.width, box.height))
    })
    // a header or footer field is edited where it stands: a click opens its popup
    scroll.addEventListener('click', (event) => {
      const slot = event.target instanceof Element ? event.target.closest<HTMLElement>('.sheet-slot-editable') : null
      if (slot === null || store.mode !== 'edit') return
      slotEdit = { band: slot.dataset.band as 'header' | 'footer', index: Number(slot.dataset.slot), sheet: Number(slot.closest<HTMLElement>('.sheet')?.dataset.sheet ?? 0) }
      syncSlotEditor()
      slotEditor.node.querySelector<HTMLInputElement>('.slot-text')?.focus()
    })
    // A panel is pulled by its inner edge, on any sheet: every sheet's panel of that
    // place follows the hand, and the size is written once, on the drop (notes 305)
    scroll.addEventListener('pointerdown', (event) => {
      const grip = event.target instanceof Element ? event.target.closest<HTMLElement>('.print-panel-grip') : null
      if (grip === null || event.button !== 0 || store.mode !== 'edit') return
      event.preventDefault()
      const place = grip.dataset.place as BlockPlace
      const area = grip.closest<HTMLElement>('.board-blocks')
      if (area === null) return
      const side = place === 'left' || place === 'right'
      const was = panelSizeU(print, place)
      const rect = area.getBoundingClientRect()
      // what one board unit is on screen right now, zoom and scale included
      const perU = (side ? rect.width : rect.height) / was
      if (!(perU > 0)) return
      const origin = side ? event.clientX : event.clientY
      // growing is toward the planning: right of a left panel, left of a right one
      const sign = place === 'left' || place === 'top' ? 1 : -1
      let size = was
      const areas = scroll.querySelectorAll<HTMLElement>(`.board-blocks[data-place="${place}"]`)
      const move = (e: PointerEvent): void => {
        const raw = was + (sign * ((side ? e.clientX : e.clientY) - origin)) / perU
        size = Math.min(PAPER_PANEL_RANGE.max, Math.max(PAPER_PANEL_RANGE.min, Math.round(raw * 2) / 2))
        for (const a of areas) a.style.setProperty(side ? '--panel-w' : '--panel-h', `${size * PX_PER_U}px`)
      }
      const stop = (commit: boolean): void => {
        document.removeEventListener('pointermove', move)
        document.removeEventListener('pointerup', up)
        document.removeEventListener('pointercancel', cancel)
        if (commit && size !== was) store.setPrint({ panels: { [place]: size } })
        else for (const a of areas) a.style.setProperty(side ? '--panel-w' : '--panel-h', `${was * PX_PER_U}px`)
      }
      const up = (): void => { stop(true) }
      const cancel = (): void => { stop(false) }
      document.addEventListener('pointermove', move)
      document.addEventListener('pointerup', up)
      document.addEventListener('pointercancel', cancel)
    })
    // the right-click: what is under the pointer decides the menu (notes 372)
    scroll.addEventListener('contextmenu', (event) => { sheetMenu(event, plan.scale * 100) })
    // The screen zoom — what the leader SEES, never what prints: by default the
    // sheets take the whole height of the view and the camp scrolls sideways;
    // the strip's zoom replaces that until « Fit » gives it back. On screen
    // only: the print ignores it.
    const grid = sheets.querySelector<HTMLElement>('.sheets-grid')!
    const zoomOutBtn = el('button', 'print-btn', '−') as HTMLButtonElement
    const zoomInBtn = el('button', 'print-btn', '+') as HTMLButtonElement
    const fitBtn = el('button', 'print-btn', t('Fit')) as HTMLButtonElement
    const range = document.createElement('input')
    range.type = 'range'
    range.min = String(ZOOM_MIN)
    range.max = String(ZOOM_MAX)
    range.step = '5'
    range.className = 'picasso-zoom-range'
    const value = el('span', 'picasso-zoom-value')
    for (const [node, label] of [[zoomOutBtn, 'Zoom out'], [zoomInBtn, 'Zoom in'], [fitBtn, 'Fit the sheets to the height of the view']] as const) {
      node.type = 'button'
      node.title = node.ariaLabel = t(label)
    }
    range.ariaLabel = t('Zoom')
    // two rows at the right: the controls over the value and the Fit button
    const zoomBox = el('div', 'sheets-zoombox')
    const controls = el('div', 'sheets-zoomrow')
    controls.append(zoomOutBtn, range, zoomInBtn)
    const readoutRow = el('div', 'sheets-zoomrow sheets-zoomrow-value')
    readoutRow.append(value, fitBtn)
    zoomBox.append(controls, readoutRow)
    stripNode.append(zoomBox)
    /** The zoom the grid has now, as a multiplier of its real size. */
    let shown = 1
    /** True while the view is being put back, so that its own scroll event is not taken for the leader's. */
    let restoring = false
    scroll.addEventListener('scroll', () => {
      if (restoring) return
      // the popup is anchored to a spot of the sheets: when they move, it goes
      if (slotEdit !== null) { slotEdit = null; syncSlotEditor() }
      sheetView = { x: scroll.scrollLeft / shown, y: scroll.scrollTop / shown }
    })
    // Ctrl + wheel zooms the sheets, as it zooms a page: the screen's, not the paper's
    scroll.addEventListener('wheel', (event) => {
      if (!event.ctrlKey) return
      event.preventDefault()
      zoomTo(shown * 100 + (event.deltaY < 0 ? 10 : -10))
    }, { passive: false })
    const apply = (): void => {
      // not on the page yet (the first call, before the node is attached): the
      // observer calls again once it has a size, and the view is put back then
      if (scroll.clientHeight === 0) return
      grid.style.zoom = '1'
      const natural = grid.getBoundingClientRect()
      // a scrollbar across the bottom takes room the height must leave
      const room = scroll.clientHeight - 20
      const next = sheetZoom === null
        ? (natural.height > 0 && room > 0 ? Math.min(Math.max(room / natural.height, ZOOM_MIN / 100), 2) : 1)
        : sheetZoom / 100
      shown = next
      grid.style.zoom = String(next)
      // the view keeps its top-left, as the board's does (notes 243): what was
      // looked at is kept in real-size units, so a repaint — a margin typed in
      // the panel — and a zoom both put the same corner back
      scroll.scrollLeft = sheetView.x * next
      scroll.scrollTop = sheetView.y * next
      // the scroll event this very assignment may raise is not the leader's
      restoring = true
      requestAnimationFrame(() => { restoring = false })
      range.value = String(Math.round(next * 100))
      value.textContent = `${Math.round(next * 100)} %`
      fitBtn.classList.toggle('print-btn-on', sheetZoom === null)
    }
    const zoomTo = (percent: number): void => { sheetZoom = Math.min(Math.max(Math.round(percent), ZOOM_MIN), ZOOM_MAX); apply() }
    zoomOutBtn.addEventListener('click', () => { zoomTo(shown * 100 - 10) })
    zoomInBtn.addEventListener('click', () => { zoomTo(shown * 100 + 10) })
    range.addEventListener('input', () => { zoomTo(Number(range.value)) })
    fitBtn.addEventListener('click', () => { sheetZoom = null; apply() })
    // one observer per painted preview, released with the node it watches
    previewObserver?.disconnect()
    previewObserver = new ResizeObserver(apply)
    previewObserver.observe(scroll)
    return frame
  }

  /** The menu of a right-click on the sheets, from the one `menuFor`: what was
   *  pointed at says which. In Lecture there is none — the settings are the
   *  author's — and the browser's own menu stays. */
  function sheetMenu(event: MouseEvent, derivedScale: number): void {
    if (store.mode !== 'edit') return
    const at = event.target instanceof Element ? event.target : null
    if (at === null || at.closest('.sheet') === null) return
    event.preventDefault()
    menu?.close()
    const block = at.closest<HTMLElement>('.board-block')?.dataset.bloc as ViewBlock | undefined
    const pointing = block !== undefined ? 'sheet-bloc'
      : at.closest('.board-axis') !== null ? 'sheet-axis'
      : at.closest('.board-head') !== null ? 'sheet-band'
      : at.closest('.board-cols') !== null ? 'sheet-grid' : 'sheet'
    const items = menuFor(store.doc, {
      selected: [], pointing, canPaste: false, derivedScale, ...(block === undefined ? {} : { block }),
    })
    // each pick is its own undo entry, and none keeps the menu open
    menu = showMenu(items, { x: event.clientX, y: event.clientY }, {
      say: (item) => 'literal' in item && item.literal === true ? item.label : t(item.label),
      onPick: doPrintAction,
    })
  }

  function doPrintAction(action: MenuAction): void {
    switch (action.kind) {
      case 'paper': store.setPaper({ ...(action.orientation === undefined ? {} : { orientation: action.orientation }), ...(action.size === undefined ? {} : { size: action.size }) }); break
      case 'print-fit':
        if (action.fit === 'hours') store.setPrint({ fitHours: action.on ? null : false })
        else store.setPrint({ fitDays: action.on ? true : null })
        break
      case 'bloc-print': store.setBlockPrint(action.block, action.printOn); break
      case 'print-band': store.setPrint({ band: action.band === 'every-row' ? null : action.band }); break
      case 'print-axis': store.setPrint({ axis: action.axis === 'every-sheet' ? null : action.axis }); break
      case 'setting': if (action.setting === 'printScale') store.setPrint({ scale: action.value === 100 ? null : action.value }); break
      default: break
    }
  }

  function showSheets(): void {
    const next = paintPreview()
    const was = sheetsNode ?? board
    const panelBefore = was.querySelector<HTMLElement>('.print-panel')
    was.replaceWith(next)
    if (panelBefore !== null) next.querySelector<HTMLElement>('.print-panel')!.scrollTop = panelBefore.scrollTop
    sheetsNode = next
    sheetsOf = store.doc
    sheetsMode = store.mode
    syncSlotEditor()
  }

  /** Put the slot popup under the slot being edited — after every repaint, which
   *  replaced the slot — or take it away when there is nothing to edit. */
  function syncSlotEditor(): void {
    // the slot is looked for on the sheet it was clicked on: a field is on every sheet
    const anchor = slotEdit === null || !previewing || store.mode !== 'edit' || sheetsNode === null ? null
      : sheetsNode.querySelector<HTMLElement>(`.sheet[data-sheet="${slotEdit.sheet}"] .sheet-slot[data-band="${slotEdit.band}"][data-slot="${slotEdit.index}"]`)
    if (slotEdit === null || anchor === null) {
      slotEditor.close()
      // the grey of a field being edited goes with the popup
      for (const open of sheetsNode?.querySelectorAll('.sheet-slot-open') ?? []) open.classList.remove('sheet-slot-open')
      return
    }
    anchor.classList.add('sheet-slot-open')
    if (!slotEditor.node.isConnected) view.append(slotEditor.node)
    slotEditor.update(resolveView(store.doc).print[`${slotEdit.band}Slots`][slotEdit.index], anchor)
  }
  // a press away from the slot and its popup puts the popup away
  document.addEventListener('pointerdown', (event) => {
    if (slotEdit === null) return
    const at = event.target instanceof Element ? event.target : null
    if (at?.closest('.slot-editor') || at?.closest('.sheet-slot-editable')) return
    slotEdit = null
    syncSlotEditor()
  })

  function enterPreview(): void {
    if (previewing) return
    // what is being typed is written first, as any other turn away from the board
    store.commitEditor()
    store.commitCell()
    const scrolling = scroller()
    boardScroll = { left: scrolling?.scrollLeft ?? 0, top: scrolling?.scrollTop ?? 0 }
    previewing = true
    sheetView = { x: 0, y: 0 }
    showSheets()
    sayState()
  }

  function leavePreview(): void {
    if (!previewing || sheetsNode === null) return
    previewing = false
    slotEdit = null
    slotEditor.close()
    // the board may be a document behind (an undo from the first row): it is
    // repainted, then put back where the leader left it
    painted = { doc: null as never, mode: store.mode }
    const shown = sheetsNode
    sheetsNode = null
    sheetsOf = null
    previewObserver?.disconnect()
    previewObserver = null
    thumbObserver?.disconnect()
    thumbObserver = null
    shown.replaceWith(board)
    render()
    const back = scroller()
    if (back) { back.scrollLeft = boardScroll.left; back.scrollTop = boardScroll.top }
    sayState()
  }

  /** The two doors: a planning of its own, in a file of its own, in this
   *  window. Everything they do is their own module's — this only hands it the
   *  planning on screen, the save, the aperçu and the way to replace the
   *  document the window is showing. « Éditer une copie… » is the same flow
   *  with the copy's defaults and its own builder (`case 'edit-copy'`), so
   *  the unsaved question, the picker, the gate's memory and the switch are
   *  written once. */
  const newPlanning = createNewPlanning({
    store,
    dialogs: { newDialog, showDialog },
    say: (message) => { messages.say(message) },
    save: run,
    previewing: () => previewing,
    leavePreview,
    becomes: (next, greeting) => { arrival.becomes(next, greeting) },
    // the gate is told before the planning is mounted, so no identity
    // question can be asked about a document this window just minted
    remember: (id) => { rememberEdit(modeMemory, id, Date.now()) },
    untitled: () => t(UNTITLED),
  })

  /** What a ruban button asks. Only what is built is wired: the rest is shown
   *  disabled and says so, until the ticket that builds it. */
  function runCommand(action: CommandAction, anchor: HTMLElement): void {
    switch (action.kind) {
      case 'save': void run(); break
      case 'new-planning': newPlanning.newPlanning(); break
      case 'edit-copy': newPlanning.start({ form: copyPlanningForm(store.doc, t('(copy)')), build: copyPlanningOf }); break
      case 'history': historyUi.toggle(); break
      case 'theme': setTheme(resolvedTheme() === 'dark' ? 'light' : 'dark'); break
      case 'tracks-dialog': openTracksDialog(); break
      case 'header-fields': openCornerMenu(anchor); break
      case 'time-scale': openShapeFrom(anchor, 'axis', (items) => items.flatMap((i) => i.type === 'submenu' ? i.items : [])); break
      case 'row-height': openShapeFrom(anchor, 'axis', (items) => items.filter((i) => i.type === 'field')); break
      case 'date-format': openShapeFrom(anchor, 'camp', (items) => items.flatMap((i) => i.type === 'submenu' && i.label === 'Date format' ? i.items : [])); break
      case 'width': openWidthHint(); break
      case 'teams': openList(openTeamsDialog); break
      case 'categories': openList(openCategoriesDialog); break
      case 'responsibles': openList(openResponsiblesDialog); break
      case 'start-date': general.startDate(); break
      case 'hours': general.hours(); break
      case 'day-count': general.days(); break
      case 'planning-fields': general.planningFields(); break
      case 'create': store.createAfterSelection(); break
      case 'blocks': openBlocksMenu(anchor); break
      case 'background': openBackground(); break
      case 'shortcuts': help.shortcuts(); break
      case 'language': help.language(); break
      case 'about': help.about(); break
      // the site, in a new tab, with no opener and no referrer — the About
      // dialog's own pattern, and the only navigation the ruban does
      case 'help': window.open(SITE_URL, '_blank', 'noopener,noreferrer'); break
      case 'update': updater.check(true); break
      case 'print': if (previewing) leavePreview(); else enterPreview(); break
      case 'fit-hours': { const p = resolveView(store.doc).print; store.setPrint({ fitHours: p.fitHours ? false : null }); break }
      case 'fit-days': { const p = resolveView(store.doc).print; store.setPrint({ fitDays: p.fitDays ? null : true }); break }
      case 'print-now': enterPreview(); requestAnimationFrame(() => { window.print() }); break
      case 'header': store.setPrint({ header: resolveView(store.doc).print.header ? false : null }); break
      case 'footer': store.setPrint({ footer: resolveView(store.doc).print.footer ? false : null }); break
      case 'orientation': store.setPaper({ orientation: resolveView(store.doc).paper.orientation === 'landscape' ? 'portrait' : 'landscape' }); break
      default: break
    }
  }

  /** One save, whatever triggered it. The in-flight flag is its own variable
   *  rather than the button's `disabled`: a widget property would silently
   *  gate the keyboard path too, the day the button is disabled for some
   *  other reason. Re-entry matters — two writes in flight would race two
   *  serializations of the same shell to the same file. */
  async function run(): Promise<void> {
    if (saving) return
    saving = true
    bar.setSaving(true)
    try {
      // an armed copy picks a file and mints its own identity; every other
      // save keeps the one this session has
      const wasArmed = armed
      // a copy made by refusing a room already holds its identity (it had to leave the room at once)
      const preMinted = wasArmed && docId !== onDisk.docId
      const identity = wasArmed && !preMinted ? crypto.randomUUID() : docId
      // the planning the write starts from: the leader may go on editing while
      // the file is written, and only THIS is what the file will hold
      const sent = store.doc
      const sentRevision = store.revision
      // An armed save MINTS an identity, so it leaves the collaboration keys
      // behind like every other minting path (notes 408): a copy must never
      // end up in the original's room. The paths that mint in the model drop
      // them themselves; this is the one that mints in the shell.
      const written = wasArmed ? withoutCollab({ ...sent, docId: identity }) : { ...sent, docId: identity }
      const result = await savePlanning(written, wasArmed)
      // Keep what is now on disk, so a second save stamps from it — and so
      // that this is where "clean" is. Not on a cancel: nothing was written,
      // and telling a reader their work is safe when it is not is the one
      // lie this app must never tell. An armed save that was cancelled stays
      // armed.
      if (result.outcome !== 'cancelled') {
        // the file is written: what the session believes is settled first, so a
        // history that fails (no IndexedDB, a full quota) cannot turn a save that
        // worked into « could not save » and a second, silent overwrite
        const original = onDisk
        docId = identity
        armed = false
        onDisk = result.doc
        store.markSaved(result.doc, sent, sentRevision)
        told = { doc: store.doc, dirty: store.dirty }
        if (wasArmed) rememberEdit(modeMemory, docId, Date.now())
        sayState()
        try {
          if (wasArmed && !preMinted) {
            // the copy's edits were kept under the original's id: the original's
            // history goes back to the file as it is, so opening it never offers
            // them, and the copy starts a history of its own
            await history.discard(original)
            await history.open(result.doc)
          }
          await history.saved(result.doc)
        } catch { /* no history: the file still works */ }
      }
      messages.say(saveMessage(result.outcome))
    } catch (err) {
      if (err instanceof FileChangedOnDiskError) {
        // a colleague's save that left exactly what is on screen is no conflict
        if (await adoptDiskIfSame()) {
          messages.say(saveMessage('saved'))
        } else {
          messages.say(diskChangedMessage())
          askDiskChanged(err.fileName)
        }
      } else {
        messages.say(saveFailure(err))
      }
    } finally {
      saving = false
      bar.setSaving(false)
    }
  }

  /** The kernel refused a write because the file changed on disk. If it changed
   *  to exactly the planning on screen (a collaborator's save, the usual case
   *  once several people share a file), the disk's file is the new baseline:
   *  no dialog, nothing to write, the screen is clean. Anything else, or any
   *  doubt, is the dialog as ever. */
  async function adoptDiskIfSame(): Promise<boolean> {
    try {
      // the screen as it was when the guard fired: an edit made while the disk
      // is read must not be taken for what the file says
      const screen = store.doc
      const disk = await readDiskVersion()
      const same = diskEqualsScreen(embeddedDocText(disk.html), screen, t(UNTITLED))
      if (same === null) return false
      if (store.doc !== screen) return false // it moved meanwhile: the dialog decides
      disk.accept()
      onDisk = same
      store.markSaved(same, screen)
      told = { doc: store.doc, dirty: store.dirty }
      sayState()
      try { await history.saved(same) } catch { /* no history: the file still works */ }
      return true
    } catch {
      // any doubt (unreadable disk, a throwing history) is the dialog, as before
      return false
    }
  }

  /** The file was changed by another program since this session read or wrote
   *  it, and the kernel refused the write. Two ways forward, both the
   *  leader's: take the disk's version — as ONE undoable step on top of the
   *  work, so « Ctrl+Z » gives their own back — or keep theirs and replace
   *  the file, once. Cancel leaves everything as it is and the next save
   *  asks again (the kernel keeps refusing until one is chosen). */
  function askDiskChanged(name: string): void {
    const dialog = newDialog('picasso-gate-dialog')
    dialog.append(el('h2', 'picasso-dialog-title', t('The file changed on disk')))
    dialog.append(el('p', 'picasso-dialog-text', t(
      '“{name}” was changed by another program since you opened it or last saved it. Nothing was written. Load the version on disk, or keep yours and replace it?', { name })))
    const cancel = document.createElement('button')
    cancel.textContent = t('Cancel')
    const load = document.createElement('button')
    load.textContent = t('Load the version on disk')
    const keep = document.createElement('button')
    keep.textContent = t('Keep mine and replace')
    const actions = el('div', 'picasso-dialog-actions')
    actions.append(cancel, load, keep)
    dialog.append(actions)
    cancel.addEventListener('click', () => { dialog.close() })
    keep.addEventListener('click', () => {
      dialog.close()
      void keepMineOverDisk().then(run)
    })
    load.addEventListener('click', () => {
      dialog.close()
      void loadDiskVersion()
    })
    showDialog(dialog)
  }

  /** The disk's version, validated like any file at boot, taken as the
   *  planning in one undoable step and called clean: it IS what is on disk. */
  async function loadDiskVersion(): Promise<void> {
    try {
      const disk = await readDiskVersion()
      const verdict = planningFrom(embeddedDocText(disk.html), t(UNTITLED))
      if (!verdict.ok) {
        messages.say({ key: 'The version on disk cannot be loaded: {error}', params: { error: verdict.problems.map((p) => `${p.path} ${p.message}`.trim()).join(' ; ') }, persistent: true })
        return
      }
      disk.accept()
      // content from the disk, identity (the room, its keys) from this session
      const loaded = withLiveIdentity(verdict.doc, store.doc)
      store.restoreDoc(loaded)
      onDisk = loaded
      store.markSaved(loaded)
      told = { doc: store.doc, dirty: store.dirty }
      sayState()
      try { await history.saved(loaded) } catch { /* no history: the file still works */ }
      messages.say({ key: 'The version on disk is loaded — Ctrl+Z gets yours back', persistent: false })
    } catch (err) {
      messages.say({ key: 'The version on disk cannot be loaded: {error}', params: { error: String(err) }, persistent: true })
    }
  }
  return view
}

/** The commands the shell can run so far. */
const WIRED = new Set<CommandId>(['new-planning', 'edit-copy', 'help', 'print', 'fit-hours', 'fit-days', 'orientation', 'print-now', 'header', 'footer', 'save', 'history', 'theme', 'tracks-dialog', 'create', 'blocks', 'start-date', 'hours', 'day-count', 'planning-fields', 'background', 'shortcuts', 'language', 'about', 'update', 'teams', 'categories', 'responsibles', 'header-fields', 'time-scale', 'row-height', 'date-format', 'width'])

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
/** An alignment's icon: three lines of different lengths, set to the side it names. */
function alignIcon(align: Alignment): SVGElement {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', '0 0 16 12')
  svg.setAttribute('width', '16')
  svg.setAttribute('height', '12')
  svg.setAttribute('aria-hidden', 'true')
  for (const [y, width] of [[1, 14], [5.5, 9], [10, 12]] as const) {
    const x = align === 'left' ? 1 : align === 'right' ? 15 - width : (16 - width) / 2
    const line = document.createElementNS(ns, 'rect')
    line.setAttribute('x', String(x))
    line.setAttribute('y', String(y))
    line.setAttribute('width', String(width))
    line.setAttribute('height', '1.6')
    line.setAttribute('rx', '0.8')
    line.setAttribute('fill', 'currentColor')
    svg.append(line)
  }
  return svg
}

/**
 * How a planning arrives on screen, and what it may do to the window.
 *
 * `becomes` is what makes « Nouveau picasso… » (and, next, « Éditer une
 * copie… ») possible at all: the flow hands the planning it has just written
 * to a file, and this window stops being the document it opened and starts
 * being that one (notes 409, 413 — a new tab was asked for and ruled out,
 * since a `blob:` document born of a `file://` page can never be saved).
 */
interface Opening {
  becomes(doc: PlanningDoc, greeting?: Message): void
  /** Édition from the first second, with no identity question: for a
   *  document this window minted thirty seconds ago (spec story 14). */
  editing?: boolean
  /** Said once the planning is up — by the window that will be there to say
   *  it, since a message area leaves the page with the view it belongs to. */
  greeting?: Message
}

interface Mounted {
  store: EditorStore
  step: (which: 'undo' | 'redo') => void
  save: () => Promise<void>
  /** Give up the gesture in flight, if there is one: Escape, or the window
   *  losing focus. */
  abandon: () => void
  /** A modifier key going down or up, for a drag that reads it live. */
  keyed: (event: KeyboardEvent) => void
  /** Whether the sheets stand where the board was, and the way out of them. */
  previewing: () => boolean
  leave: () => void
  /** `T`: a note after the selection, or a word on why not. */
  createNote: () => boolean
}
let mounted: Mounted | null = null
/**
 * Whether the browser recommendation has been said in this page's life.
 *
 * Outside `planningView` on purpose: creating a planning replaces the view,
 * and a recommendation that came back on every switch would be nagging. Not
 * in storage either — a reader who reloads is starting again, and a sentence
 * about their browser is worth one reading per session rather than one per
 * computer, which is what Julien asked for (2026-12-05).
 */
let browserToldOnce = false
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

/** A key event as the keymap reads it. The two target tests are the shell's
 *  to make: text being copied out of a dialog or a field is not an activity,
 *  and Enter from a button means what it always meant. */
function pressOf(event: KeyboardEvent): KeyPress {
  const target = event.target instanceof Element ? event.target : null
  return {
    key: event.key, ctrl: event.ctrlKey, meta: event.metaKey, alt: event.altKey, shift: event.shiftKey, repeat: event.repeat,
    inText: target?.closest('input, textarea, select, dialog, [contenteditable]') != null,
    inControl: target?.closest('button, input, textarea, select, dialog, [contenteditable]') != null,
  }
}

/** Run one intent of the keymap. True when the editor took the key, which is
 *  when the browser's own meaning of it is suppressed: undo, redo and save
 *  always are, the rest only when the store used them. A held letter and
 *  Escape never are. */
function runKey(app: NonNullable<typeof mounted>, intent: KeyIntent): boolean {
  const { store } = app
  switch (intent.kind) {
    case 'hold': return false
    case 'abandon': app.abandon(); return false
    case 'save': void app.save(); return true
    case 'undo': app.step('undo'); return true
    case 'redo': app.step('redo'); return true
    case 'cut': return store.cutSelection()
    case 'copy': return store.copySelection()
    case 'paste': return store.pasteClipboard()
    case 'edit': return store.openEditor(store.selection.ids)
    case 'delete': return store.deleteSelection()
    case 'create': return store.createAfterSelection()
    case 'create-note': return app.createNote()
    case 'resize': return store.resizeSelection(intent.edge, intent.direction)
    case 'span': return store.spanSelection(intent.direction)
    case 'move': return store.moveSelection(intent.direction)
    case 'copy-step': return store.copyStep(intent.direction)
    case 'walk': return store.walk(intent.direction, intent.extend)
  }
}

const app = document.getElementById('app')
// The shell always carries #app. If it is missing, the file has been damaged
// in a way no panel can explain — and failing silently here would leave a
// blank page for exactly the hand-edited files the report below exists for.
if (!app) throw new Error('picasso: this file has no #app to mount into')
{
  // the one node a planning is ever mounted into, named here so the switch
  // below can be a function (a narrowing does not reach into one)
  const root = app
  /**
   * Put a planning on screen, in place of whatever is there.
   *
   * Called once at boot with the file's own document, and again every time
   * this window becomes another planning — a « nouveau picasso » written to
   * a file a moment ago, and (ticket 04) a copy. The new view brings its own
   * store, its own undo stack, its own history and its own identity; the one
   * it replaces is detached and inert, its listeners on `view` leaving the
   * page with it. `mounted` is the window's keyboard: the new view sets it,
   * which is what makes this a switch and not two editors.
   */
  function mount(doc: PlanningDoc, arrival: Pick<Opening, 'editing' | 'greeting'> = {}): void {
    const panel = planningView(doc, { ...arrival, becomes: (next, greeting) => { mount(next, { editing: true, greeting }) } })
    // Marked transient as a belt: the pristine capture above already keeps
    // everything here out of a saved file, and this keeps that true if the
    // capture ever moves (docs/PLATFORM.md §4).
    panel.setAttribute('data-picasso-transient', '')
    root.replaceChildren(panel)
  }

  // the default title is resolved HERE, where the locale is known — a
  // title is document data, shown as written and never translated later
  const result = planningFrom(readEmbeddedDoc(), t(UNTITLED))
  if (result.ok) mount(result.doc)
  else {
    const panel = problemPanel(result.problems)
    panel.setAttribute('data-picasso-transient', '')
    app.replaceChildren(panel)
  }

  // same shape kernel/src/save.ts writes into a saved file's <title>, built
  // from the same source rather than a second copy of the format. A planning
  // that replaces this one writes it again, through `sayState`.
  document.title = result.ok
    ? `${result.doc.title} — ${appConfig().appName}`
    : `${t('This picasso cannot be opened')} — ${appConfig().appName}`

  window.addEventListener('keydown', (event) => {
    if (!mounted) return
    // While a card is open the board's keymap is suspended wholesale: the
    // card handles its own keys and every letter types (notes 154). The card
    // stops its keys here already; this is the belt beside that brace.
    if (mounted.store.editor !== null || mounted.store.note !== null || mounted.store.cell !== null) return
    // Every key the board answers to is a row of `keymap.ts`: it says what
    // the press means, and this only runs it. A held letter is remembered
    // BEFORE the drag in flight is told, so the drag reads the key it was
    // just told about.
    // With the sheets on screen the keyboard is the sheets': Escape leaves, undo,
    // redo and save keep their meaning, and nothing else reaches the hidden board
    const inSheets = mounted.previewing()
    const intents = resolveKey(pressOf(event), held).filter((i) =>
      !inSheets || i.kind === 'abandon' || i.kind === 'undo' || i.kind === 'redo' || i.kind === 'save')
    if (inSheets && event.key === 'Escape' && !event.defaultPrevented && !(event.target instanceof Element && event.target.closest('dialog'))) {
      event.preventDefault()
      mounted.leave()
      return
    }
    for (const intent of intents) if (intent.kind === 'hold') held.add(intent.letter)
    mounted.keyed(event)
    // the first intent the editor takes is the key's meaning; one it does not
    // (show mode, nothing selected, an empty clipboard) stays the browser's
    // own, and the arrows stay the board's own scrollbars
    for (const intent of intents) {
      if (!runKey(mounted, intent)) continue
      event.preventDefault()
      break
    }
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
