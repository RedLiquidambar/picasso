// SPDX-License-Identifier: MIT
// The runtime entry point: everything the built file runs starts here.
//
// Boot order matters and is not arbitrary — see the numbered comments below.
// What gets MOUNTED is deliberately a placeholder: the planning's title and
// what it contains, enough to prove the file read itself, and no more. The
// grid renderer is its own spec, and this panel exists to be replaced by it.

import { appConfig, configureApp } from '../../kernel/src/app.ts'
import { capturePristine, readEmbeddedDoc } from '../../kernel/src/save.ts'
import { startTheme } from '../../kernel/src/theme.ts'

import { UNTITLED, planningFrom } from './boot.ts'
// never kernel/src/i18n.ts directly — the facade is what guarantees the
// catalogs are registered before the first t() (that module says so itself)
import { t } from './i18n.ts'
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

/** English source strings, one per grammatical number: the kernel's t() does
 *  interpolation, not pluralization, and inventing a plural engine for three
 *  counts would be the wrong trade. */
const plural = (n: number, one: string, many: string) => t(n === 1 ? one : many, { n })

/** The planning's shape in one line — days, tracks, activities — read
 *  straight from the document, holding no state of its own. */
function summarize(doc: PlanningDoc): string {
  const tracks = doc.grid.days.reduce((total, day) => total + day.tracks.length, 0)
  return [
    plural(doc.grid.days.length, '{n} day', '{n} days'),
    plural(tracks, '{n} track', '{n} tracks'),
    plural(doc.activities.length, '{n} activity', '{n} activities'),
  ].join(' · ')
}

function el(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag)
  node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

function planningPanel(doc: PlanningDoc): HTMLElement {
  const panel = el('div', 'picasso-panel')
  panel.append(el('h1', 'picasso-title', doc.title), el('p', 'picasso-summary', summarize(doc)))

  // Rendered but inert: ticket 04 wires saving. A control that looked ready
  // and did nothing would be worse than one that says so.
  const save = document.createElement('button')
  save.className = 'picasso-save'
  save.textContent = t('Save')
  save.disabled = true
  save.title = t('Saving arrives in the next step')
  panel.append(save)
  return panel
}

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
  const panel = result.ok ? planningPanel(result.doc) : problemPanel(result.problems)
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
}
