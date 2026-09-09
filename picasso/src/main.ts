// SPDX-License-Identifier: MIT
// The runtime entry point: everything the built file runs starts here.
//
// Ticket 01 builds the FILE — one self-contained HTML that carries its own
// runtime and an empty document block. Reading that block, validating the
// planning it holds and mounting a real view is ticket 03; until then this
// only proves the loop reaches the page, so that a built file never opens
// blank or with a console error.

const app = document.getElementById('app')
if (app) {
  const p = document.createElement('p')
  // Runtime-injected DOM carries this so it can never reach a saved file
  // (docs/PLATFORM.md §4) — the pattern every later view follows.
  p.setAttribute('data-picasso-transient', '')
  p.className = 'picasso-loading'
  p.textContent = 'picasso — chargement…'
  app.replaceChildren(p)
}
