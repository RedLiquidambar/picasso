// SPDX-License-Identifier: MIT
// What the app says, and whether it may be left to fade (ruban slice, notes
// 294). Two kinds: a TRANSIENT message is routine — « enregistré » may
// evaporate — and a PERSISTENT one must be read — « je n'ai pas pu écrire le
// fichier » may not, so it stays until it is dismissed. The choice is made
// here, once, so no call site decides it with a flag it can get wrong.

import { SITE_URL } from './about.ts'
import type { OutOfBounds } from './board/layout.ts'
import type { PrintPlan } from './board/print.ts'
import type { HoursProblem, ResolvedPaper } from './model.ts'

/** How long a transient message stays before it fades, in milliseconds. */
export const TRANSIENT_MS = 5000

/**
 * A page a message offers to open.
 *
 * The one thing a message may carry besides words, because a URL IS data: it
 * can be written here, tested here, and read by anyone wondering where the
 * app sends people. Something a message offers to DO is not here — doing is
 * not data — and travels beside the message instead (`MessageAction`, in
 * chrome/messages.ts). `label` is an English source string like `key`; the
 * shell words it. The href is never worded.
 */
export interface MessageLink {
  label: string
  href: string
}

/** What a message needs to be said: an English source string (through `t()`
 *  by the shell), and the parameters it takes. */
export interface Message {
  key: string
  params?: Record<string, string>
  persistent: boolean
  /** Already-worded lines listed under the message (what to look for). */
  details?: string[]
  /** Pages to open from it, in a new tab, with no opener and no referrer. */
  links?: readonly MessageLink[]
}

/** What a save came to. The same strings as `save.ts`'s outcome. */
export type SaveOutcomeName = 'saved' | 'saved-as' | 'downloaded' | 'cancelled'

/** A save that worked is transient. One that produced a download instead of
 *  rewriting the file is persistent: the leader must know the file on disk is
 *  not the one they have been editing. A cancel says nothing was written and
 *  may fade — the picker's own closing already told them. */
export function saveMessage(outcome: SaveOutcomeName): Message {
  switch (outcome) {
    case 'saved':
    case 'saved-as': return { key: 'Saved', persistent: false }
    // "sent", not "downloaded": the kernel hands the copy to the browser and
    // reports success as soon as it has — whether the download actually lands
    // is something no page is told. Claiming more than we know is precisely
    // the failure this product is supposed to not have.
    case 'downloaded': return { key: 'Copy sent to your downloads', persistent: true }
    case 'cancelled': return { key: 'Save cancelled — nothing was written', persistent: false }
  }
}

/** A save that threw. Always persistent. */
export function saveFailure(error: unknown): Message {
  return { key: 'Could not save: {error}', params: { error: String(error) }, persistent: true }
}

/**
 * The help site's chapter on browsers — where the recommendation below sends
 * someone who wants to know why. Built from the site's own root, which
 * `about.ts` spells out in full and calls permanent, so there is one address
 * to change and the chapter's own path is still greppable in a built file.
 *
 * It 404s until the site is published, which is the right failure: the advice
 * is not worth less for the page not being up yet (ticket 09).
 */
export const BROWSERS_HELP_URL = `${SITE_URL}aide/navigateurs.html`

/**
 * What a browser with no save picker is told when a planning is created on it
 * (notes 412): the planning happened, the file went to the downloads folder,
 * and there is a browser that handles files better. A recommendation, never a
 * refusal — Julien's own call — so it is said once, after the fact, and the
 * leader goes on working.
 *
 * Persistent: it says where their new file actually is, which is not
 * something to let fade.
 */
export function noSavePickerMessage(): Message {
  return {
    key: 'We recommend a Chromium browser for better file handling',
    persistent: true,
    links: [{ label: 'Learn more', href: BROWSERS_HELP_URL }],
  }
}

/** A save the kernel refused because another program changed the file since
 *  it was opened or last written. Persistent: nothing was written, and the
 *  leader must know which of the two copies is the newer. */
export function diskChangedMessage(): Message {
  return { key: 'Not saved — the file was changed on disk by another program', persistent: true }
}

/** Words a message through the catalog: the shell's `t`, injected so this
 *  module stays free of the DOM-bound i18n facade. */
export type Say = (key: string, params?: Record<string, string>) => string

/** An activity as a reader finds it again: its Day and timeline, its hours,
 *  its number and name. */
const findAgain = (o: OutOfBounds, say: Say): string =>
  [
    say('Day {n}', { n: String(o.dayOrdinal) }) + (o.trackLabel ? ` ${o.trackLabel}` : ''),
    `${o.start}–${o.end}`,
    [o.number, o.label].filter((x) => x !== null).join(' '),
  ].join(' · ')

/**
 * What the grid cannot show, said out loud: activities past its hours, and
 * Days that show no timeline at all. Silence here would let a reader believe
 * the camp is all on screen when part of it is not — so each is persistent,
 * until the leader dismisses it or the cause is gone. Empty when there is
 * nothing to say.
 */
export function boardNotices(
  layout: { outOfBounds: readonly OutOfBounds[]; days: readonly { ordinal: number; columnCount: number }[] },
  say: Say,
): Message[] {
  const messages: Message[] = []
  const outside = layout.outOfBounds
  if (outside.length > 0) {
    messages.push({
      ...(outside.length === 1
        ? { key: 'One activity falls outside the board’s hours and is not fully shown:' }
        : { key: '{n} activities fall outside the board’s hours and are not fully shown:', params: { n: String(outside.length) } }),
      persistent: true,
      details: outside.map((o) => findAgain(o, say)),
    })
  }
  for (const day of layout.days.filter((d) => d.columnCount === 0)) {
    messages.push({
      key: '{day} shows no timeline, so nothing on it is visible.',
      params: { day: say('Day {n}', { n: String(day.ordinal) }) },
      persistent: true,
    })
  }
  return messages
}

/** A refused change of hours, said in the message area. It fades: the dialog
 *  stays open with its own live count, and the refusal is a pointer to it. */
export function hoursRefusal(problem: HoursProblem | { kind: 'locked' }): Message {
  switch (problem.kind) {
    case 'locked': return { key: 'The planning cannot be changed right now.', persistent: false }
    case 'outside':
      return problem.n === 1
        ? { key: 'These hours would leave 1 activity outside the grid, so they were not applied.', persistent: false }
        : { key: 'These hours would leave {n} activities outside the grid, so they were not applied.', params: { n: String(problem.n) }, persistent: false }
    case 'too-short': return { key: 'The camp’s hours must span at least one hour.', persistent: false }
    case 'too-long': return { key: 'The camp’s hours cannot span more than 24 hours.', persistent: false }
    case 'format': return { key: 'The camp’s hours must be times within one day.', persistent: false }
  }
}

/** What a merge says once it has happened (editors notes 342) — the whole of
 *  the mitigation for a destructive act nothing asks about, so it names both
 *  entries and how many activities were re-pointed. Transient. */
export function mergeMessage(loser: string, winner: string, activities: number): Message {
  return {
    key: activities === 1
      ? '“{loser}” merged into “{winner}” — 1 activity reassigned'
      : '“{loser}” merged into “{winner}” — {n} activities reassigned',
    params: { loser, winner, n: String(activities) },
    persistent: false,
  }
}

/** After an undo or a redo that left `n` properties as someone else set them
 *  (`store.lastStepLeft`; sync, ticket 04): the step came back, these did not,
 *  because they changed after it. Transient; the shell says it only when `n` is
 *  more than 0. */
export function undoLeftMessage(n: number): Message {
  return {
    key: n === 1
      ? 'Undone, except 1 change that someone else made since'
      : 'Undone, except {n} changes that someone else made since',
    params: { n: String(n) },
    persistent: false,
  }
}

// ── keeping the app up to date ───────────────────────────────────────────
//
// Two notices and the three things that can go wrong on the way, all of them
// words only: what to DO about them travels beside the message as a
// `MessageAction` (chrome/messages.ts), and where to READ about them travels
// in the message itself, because a URL is data.

/** A newer Picasso exists. Persistent — a leader who is about to print from
 *  a build that is months old must not have it fade away — and it carries the
 *  changelog page, opened in a new tab with no opener and no referrer. Its
 *  « Mettre à jour » and « Plus tard » are actions, not links: one writes a
 *  file and the other writes a preference, and neither is a page. */
export function updateAvailable(version: string, changelog: string): Message {
  return {
    key: 'Picasso {version} is available',
    params: { version },
    persistent: true,
    links: [{ label: 'What’s new', href: changelog }],
  }
}

/** Nothing newer. Only ever said when a leader ASKED: a silent launch check
 *  that finds nothing has nothing to say (notes 393). Transient. */
export function upToDate(version: string): Message {
  return { key: 'Picasso {version} is up to date', params: { version }, persistent: false }
}

/** The check failed — no network, a server down, a build that cannot name its
 *  own version. Said only when a leader asked for it; at launch this is
 *  silence, because a file that opens must not greet its reader with a
 *  network error they did not go looking for. */
export function updateCheckFailed(error: string): Message {
  return { key: 'Could not check for updates: {error}', params: { error }, persistent: true }
}

/** The update itself failed: the download, its integrity check, or the write.
 *  Nothing was replaced — the file on disk is still the one that was open. */
export function updateFailure(error: unknown): Message {
  return { key: 'Could not update: {error}', params: { error: String(error) }, persistent: true }
}

/** The kernel refused the write because another program changed the file
 *  since it was opened (`FileChangedOnDiskError`). Nothing was written, not
 *  even the rollback copy — a copy of our version beside a refused update
 *  would only mislead. */
export function updateDiskChanged(): Message {
  return { key: 'Not updated — the file was changed on disk by another program', persistent: true }
}

/** The new version went through a picker, so this page cannot know whether
 *  the file it was opened from is the file that was just written. It does not
 *  reload and says what is left to do instead. */
export function updatePicked(): Message {
  return { key: 'The new version was written. Open that file to use it — this window is still the old one.', persistent: true }
}

/**
 * This planning was written by a newer Picasso (`writtenByNewer`). Persistent
 * and dismissed only by its cross: it is the one notice that cannot be
 * ignored without risk, because the file is intact and the SCREEN is not —
 * printing from here gives an incomplete picasso with no hint why (notes 399).
 */
export function writtenByNewerPicasso(): Message {
  return {
    key: 'This picasso was written by a newer version of Picasso. It opens and nothing is lost, but this version may not show everything.',
    persistent: true,
  }
}

/** The catalog key for « 0 activité », « 1 activité », « 14 activités » — the count a list row
 *  and the warning before a delete both write. Never blank. */
export function usageKey(activities: number): string {
  return activities <= 1 ? '{n} activity' : '{n} activities'
}

/**
 * What the sheets cannot show at a glance, said in the aperçu's bottom strip
 * (print notes 355): how many sheets, how many Days each, at what scale —
 * « 4 feuilles : 3, 3, 4, 2 jours · échelle 71 % » — and what is worth a
 * warning: a scale under 50 %, where the text prints too small to read, and an
 * A1 or A2 sheet, which the browser silently scales when the printer lacks the
 * paper. It warns; it never refuses. Words are the shell's (`say`).
 */
export function printReadout(plan: PrintPlan, paper: Pick<ResolvedPaper, 'size'>, say: Say): { summary: string; footer: string; warnings: string[] } {
  const percent = String(Math.round(plan.scale * 100))
  const perGroup = plan.sheets.filter((s) => s.band === 0 && s.annexe !== true).map((s) => s.days[1] - s.days[0])
  const days = perGroup.join(', ')
  const summary = plan.sheets.length === 1
    ? say('1 sheet · scale {percent} %', { percent })
    : say('{n} sheets: {days} days · scale {percent} %', { n: String(plan.sheets.length), days, percent })
  // the same facts, worded for the paper itself: what these sheets show of the picasso
  const footer = plan.sheets.length === 1
    ? say('1 sheet showing {days} days of the picasso', { days })
    : say('{n} sheets showing {days} days of the picasso', { n: String(plan.sheets.length), days })
  const warnings: string[] = []
  if (plan.low) warnings.push(say('Below 50 % the text prints very small'))
  if (paper.size === 'A1' || paper.size === 'A2') {
    warnings.push(say('If the printer has no {size} paper, the browser will scale the sheet to what is loaded', { size: paper.size }))
  }
  return { summary, footer, warnings }
}
