// NOT a release script. Ticket 09 owns `scripts/release.mjs` and the real
// channel; this is the throwaway aid ticket 07 used to try « Mettre à jour »
// on one machine, with a key that is neither Bento's nor Picasso's.
//
// A static server for the local trial: one origin for the picasso, the
// manifest, the new shell and the changelog. 127.0.0.1 is a secure context,
// so the File System Access API works and the dev override is honoured.
import { createReadStream, statSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'
const root = path.resolve(process.argv[2] ?? '.')
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json' }
createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname))
  try {
    statSync(file).isFile()
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'access-control-allow-origin': '*', 'cache-control': 'no-store' })
    createReadStream(file).pipe(res)
  } catch { res.writeHead(404).end('not found') }
}).listen(8777, '127.0.0.1', () => console.log('http://127.0.0.1:8777/'))
