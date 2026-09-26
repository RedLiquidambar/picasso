// SPDX-License-Identifier: MIT
// `npm run dev` — the development camp in a browser tab that follows the
// code: edit a source file, and the tab rebuilds and reloads on its own,
// back at the same scroll position. For DEVELOPMENT only; nothing here
// reaches a built file.
//
// What is served is the real single file (build.mjs, unchanged) with the
// development camp spliced into its document block, as `build:sample`
// does — plus a small reload script, injected into the RESPONSE only.
// That script removes its own element before the runtime boots, so the
// pristine copy a save writes out (kernel/src/save.ts) never contains it.
//
// Bound to 127.0.0.1: the page carries a planning, and a dev server has no
// business being reachable from the camp's Wi-Fi.

import { execFile } from 'node:child_process'
import { readFile, watch } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { ServerResponse } from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { sampleCamp } from './sample-camp.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PORT = Number(process.env.PORT ?? 5173)
const BLOCK_OPEN = '<script type="application/picasso+json" id="picasso-doc">'

// Built once: a change to the sample camp itself needs a restart, which
// the watcher says when it sees one.
const planning = JSON.stringify(sampleCamp()).replace(/</g, '\\u003c')

/** Reload the tab on a new build, keeping the Board's scroll; show a
 *  failed build in the page rather than a stale one silently. Removes its
 *  own element first — see the header. */
const RELOADER = `<script>
document.currentScript.remove();
(() => {
  const KEY = 'picasso-dev-scroll';
  addEventListener('DOMContentLoaded', () => {
    try {
      const at = JSON.parse(sessionStorage.getItem(KEY) || 'null');
      const board = document.querySelector('.board');
      if (at && board) board.scrollTo(at.x, at.y);
    } catch {}
  });
  const events = new EventSource('/events');
  events.addEventListener('reload', () => {
    const board = document.querySelector('.board');
    try { if (board) sessionStorage.setItem(KEY, JSON.stringify({ x: board.scrollLeft, y: board.scrollTop })); } catch {}
    location.reload();
  });
  events.addEventListener('failed', (e) => {
    let box = document.getElementById('picasso-dev-error');
    if (!box) {
      box = document.createElement('pre');
      box.id = 'picasso-dev-error';
      box.style.cssText = 'position:fixed;inset:auto 0 0 0;max-height:40vh;overflow:auto;margin:0;padding:1rem;z-index:99;background:#a3341f;color:#fff;font:12px/1.4 monospace;white-space:pre-wrap';
      document.body.append(box);
    }
    box.textContent = 'Build failed — the page shows the last good build.\\n\\n' + JSON.parse(e.data);
  });
})();
</scr` + `ipt>`

let page = ''
const clients = new Set<ServerResponse>()

function send(event: string, data = ''): void {
  for (const client of clients) client.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
}

/** Run the real build, splice the camp in, and hand out the result. */
async function rebuild(): Promise<void> {
  const started = Date.now()
  try {
    await new Promise<void>((resolve, reject) => {
      execFile('node', ['build.mjs'], { cwd: root }, (err, _out, stderr) => (err ? reject(new Error(stderr || err.message)) : resolve()))
    })
    const shell = await readFile(path.join(root, 'dist-single', 'picasso.html'), 'utf8')
    const from = shell.indexOf(BLOCK_OPEN) + BLOCK_OPEN.length
    const to = shell.indexOf('</scr' + 'ipt', from)
    const withCamp = shell.slice(0, from) + '\n' + planning + '\n' + shell.slice(to)
    // before </body>: parsed after #app, run before the deferred runtime
    page = withCamp.replace('</body>', RELOADER + '</body>')
    console.log(`rebuilt in ${Date.now() - started} ms`)
    send('reload')
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error(`build failed:\n${message}`)
    send('failed', message)
  }
}

/** Rebuild once things settle: an editor's save is often several writes. */
let pending: NodeJS.Timeout | undefined
function schedule(): void {
  clearTimeout(pending)
  pending = setTimeout(() => { void rebuild() }, 120)
}

async function follow(dir: string, recursive: boolean): Promise<void> {
  for await (const change of watch(dir, { recursive })) {
    const name = change.filename ?? ''
    if (dir === root && name !== 'shell.html' && name !== 'build.mjs') continue
    schedule()
  }
}

async function followSample(): Promise<void> {
  for await (const change of watch(path.join(root, 'dev'))) {
    if (change.filename === 'sample-camp.ts') console.log('sample-camp.ts changed — restart `npm run dev` to load it')
  }
}

await rebuild()
createServer((req, res) => {
  if (req.url === '/events') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' })
    res.write(': connected\n\n')
    clients.add(res)
    req.on('close', () => clients.delete(res))
    return
  }
  if (req.url === '/' || req.url === '/index.html') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
    res.end(page)
    return
  }
  res.writeHead(404).end()
}).listen(PORT, '127.0.0.1', () => console.log(`Picasso dev — http://127.0.0.1:${PORT}  (Ctrl+C to stop)`))

void follow(path.join(root, 'src'), true)
void follow(root, false)
void followSample()
