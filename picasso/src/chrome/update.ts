// SPDX-License-Identifier: MIT
// « Mettre à jour » as a leader meets it: the check at launch and on demand,
// the notice that says a newer Picasso exists, the dialog that says what the
// click is about to do, and the notice an older build raises when it opens a
// picasso it cannot fully draw.
//
// Everything decidable without a browser is decided in `../update.ts` and
// tested there — which version a « Plus tard » silences, the button's words,
// the rollback copy's name, where « Nouveautés » goes. What is left here is
// DOM and network: a dialog, two notices, and the kernel's own update code,
// which does all of the dangerous work (signature, hash pin, the write).
//
// The one thing this module decides for itself is WHEN to reload. An update
// that rewrote the file the page was opened from can reload straight into the
// new app with the same planning, the same `docId`, the same history and the
// same 21-day memory — nothing of a document's identity lives in the shell.
// An update that went through a picker cannot: this page has no way of
// knowing the leader pointed it at the file on screen rather than at a new
// one, and reloading would quietly bring the OLD app back and look like a
// failed update. So that path says what is left to do instead.

import {
  applyUpdateInPlace, autoCheckEnabled, canUpdateInPlace, checkForUpdates, updateManifestUrl,
} from '../../../kernel/src/update.ts'
import type { ReleaseInfo } from '../../../kernel/src/update.ts'
import { appVersion } from '../../../kernel/src/app.ts'
import { FileChangedOnDiskError, openedFileName, suggestedFileName } from '../../../kernel/src/save.ts'
import { lsGet, lsSet } from '../../../kernel/src/storage.ts'

import { t } from '../i18n.ts'
import {
  updateAvailable, updateCheckFailed, updateDiskChanged, updateFailure, updatePicked, upToDate,
  writtenByNewerPicasso,
} from '../messages.ts'
import {
  backupFileName, changelogUrl, remindLater, silenced, unsavedWarning, updateButtonLabel, updateWrite,
} from '../update.ts'
import type { Message } from '../messages.ts'
import type { PlanningDoc } from '../model.ts'
import type { Dialogs } from './dialogs.ts'
import type { MessageAction } from './messages.ts'
import { el } from './dom.ts'

export interface UpdateHost {
  dialogs: Dialogs
  /** The message area, as `createMessages().say`. */
  say(message: Message, actions?: readonly MessageAction[]): () => void
  /** The planning as it stands — what the update will write into the file. */
  doc(): PlanningDoc
  /** Is there unsaved work? The dialog says so before writing it. */
  dirty(): boolean
  /** A copy was armed (« modifier une copie ») and has no file of its own
   *  yet, so the unsaved work on screen is not this file's. */
  copying(): boolean
  /** The planning WAS written to the file, as part of the update: the session
   *  is clean, so the reload that follows is not fought over by the
   *  `beforeunload` guard. */
  written(doc: PlanningDoc): void
}

export interface Updater {
  /** Ask the channel. `onDemand` means a leader clicked « Mettre à jour… »:
   *  a check nobody asked for is silent when it fails and when it finds
   *  nothing, and never speaks about a version already put off (notes 393). */
  check(onDemand: boolean): void
  /** The planning was written by a newer Picasso: the notice that does not
   *  fade, with the update right there. */
  warnWrittenByNewer(): void
}

export function createUpdater(host: UpdateHost): Updater {
  /** This machine's own memory of a postponed version, through the kernel's
   *  storage, which cannot throw. */
  const memory = { get: lsGet, set: lsSet }

  /** The update, offered: the notice's own button and the keyboard-reachable
   *  dialog behind it. */
  function offer(release: ReleaseInfo): void {
    const changelog = changelogUrl(updateManifestUrl(), release.notesUrl)
    host.say(updateAvailable(release.version, changelog), [
      { label: 'Update', run: () => { ask(release) } },
      { label: 'Later', run: () => { remindLater(memory, release.version) } },
    ])
  }

  /**
   * What the click will do, before it does it: the version, the rollback
   * copy's name, and — when there is unsaved work — that it goes into the
   * file too. The update IS a write of this file, so asking for a separate
   * save first would be ceremony (notes 398).
   */
  function ask(release: ReleaseInfo): void {
    const write = updateWrite(canUpdateInPlace())
    const dialog = host.dialogs.newDialog('picasso-update-dialog')
    dialog.append(el('h2', 'picasso-dialog-title', t('Update Picasso')))
    dialog.append(el('p', 'picasso-dialog-text', t(
      'Picasso {version} is available. This file is running Picasso {running}.',
      { version: release.version, running: appVersion() })))
    if (write === 'in-place') {
      const backup = backupFileName(openedFileName(), appVersion(), suggestedFileName(host.doc()))
      dialog.append(el('p', 'picasso-dialog-text', t(
        'A copy of this file as it is now is written beside it, named “{backup}”. Then the file itself is rewritten and this page reloads into the new version, with your planning open.',
        { backup })))
    } else {
      dialog.append(el('p', 'picasso-dialog-text', t(
        'Your browser will ask where to write the new version. Point it at the file you have open to replace it, and open that file again afterwards.')))
    }
    // An armed copy REFUSES the update rather than warning about it. The
    // write would go to the file that is open — the original — under the
    // original's identity, and the session would then be told it is saved:
    // « enregistré » about work that has no file is the one lie this app must
    // never tell (`run()` says so in main.ts). So the way out is to save the
    // copy first, and the only button left is Annuler.
    const warning = unsavedWarning(host.dirty(), host.copying())
    if (warning !== null) dialog.append(el('p', 'picasso-dialog-text', t(warning.key)))
    const cancel = document.createElement('button')
    cancel.type = 'button'
    cancel.textContent = t('Cancel')
    const go = document.createElement('button')
    go.type = 'button'
    go.textContent = t(updateButtonLabel(write))
    const actions = el('div', 'picasso-dialog-actions')
    if (warning?.blocks === true) actions.append(cancel)
    else actions.append(cancel, go)
    dialog.append(actions)
    cancel.addEventListener('click', () => { dialog.close() })
    go.addEventListener('click', () => { dialog.close(); void apply(release, write) })
    host.dialogs.showDialog(dialog)
  }

  /** Download the new shell, verify it, splice this planning into it, write
   *  it — and, where this page knows it rewrote its own file, reload. */
  async function apply(release: ReleaseInfo, write: 'in-place' | 'picked'): Promise<void> {
    // The planning the write starts from, read once: a leader may go on
    // editing while the file is written, and only THIS is what the file holds.
    const sent = host.doc()
    try {
      const outcome = await applyUpdateInPlace(release, sent)
      if (outcome === null) {
        host.say({ key: 'Update cancelled — nothing was written', persistent: false })
        return
      }
      // The identity is untouched, deliberately: the same `docId` means the
      // history and the 21-day memory are the same document's after the
      // reload (notes 398).
      host.written(sent)
      if (write === 'in-place') location.reload()
      else host.say(updatePicked())
    } catch (err) {
      host.say(err instanceof FileChangedOnDiskError ? updateDiskChanged() : updateFailure(err))
    }
  }

  function check(onDemand: boolean): void {
    // A launch check is the checkbox's to allow (À propos, `autoCheckEnabled`).
    // A leader who clicked the command asked for this one check and gets it.
    if (!onDemand && !autoCheckEnabled()) return
    void checkForUpdates().then((result) => {
      switch (result.status) {
        case 'update':
          if (!onDemand && silenced(memory, result.release.version)) return
          offer(result.release)
          return
        case 'current':
          if (onDemand) host.say(upToDate(result.version))
          return
        case 'error':
          // Silent at launch: a file that opens must not greet its reader
          // with a network error they did not go looking for.
          if (onDemand) host.say(updateCheckFailed(result.message))
          return
      }
    })
  }

  return {
    check,
    warnWrittenByNewer(): void {
      // Its action is the on-demand check, not the update itself: this build
      // does not yet know whether a newer one exists, and a button that can
      // only say « nothing to update » is still the honest one here.
      host.say(writtenByNewerPicasso(), [{ label: 'Update', run: () => { check(true) } }])
    },
  }
}
