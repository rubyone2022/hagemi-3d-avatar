// SPDX-License-Identifier: MIT
// Local static preview. No build process, directory listings or external calls.
import { createServer } from 'node:http'
import { readFile, realpath } from 'node:fs/promises'
import { extname, resolve, relative, isAbsolute } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = await realpath(fileURLToPath(new URL('.', import.meta.url)))
const types = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8',
  '.md':'text/plain; charset=utf-8', '.txt':'text/plain; charset=utf-8',
  '.webp':'image/webp', '.png':'image/png', '.gif':'image/gif',
  '.wav':'audio/wav', '.ogg':'audio/ogg', '.mp3':'audio/mpeg',
  '.mp4':'video/mp4', '.jpg':'image/jpeg',
  '.vtt':'text/vtt; charset=utf-8', '.srt':'text/plain; charset=utf-8'
}

function outside(file) {
  const path = relative(root, file)
  return isAbsolute(path) || path.startsWith('..')
}

export function previewServer() {
  return createServer(async (req, res) => {
    const error = code => { res.writeHead(code); res.end() }
    if (!['GET', 'HEAD'].includes(req.method)) return error(405)
    try {
      const path = decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html')
      if (!path.startsWith('/') || path.includes('\\') || path.includes(':') ||
          path.split('/').some(part => part.startsWith('.'))) return error(404)
      const file = resolve(root, '.' + path)
      const type = types[extname(file)] ?? (path === '/LICENSE' ? types['.txt'] : null)
      if (!type || outside(file) || outside(await realpath(file))) return error(404)
      const data = await readFile(file)
      const video = type === 'video/mp4'
      const range = video && req.method === 'GET' && req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
      const start = range ? Number(range[1]) : 0
      const end = range?.[2] ? Math.min(Number(range[2]), data.length - 1) : data.length - 1
      if (start > end) {
        res.writeHead(416, { 'Content-Range': 'bytes */' + data.length })
        return res.end()
      }
      if (video) res.setHeader('Accept-Ranges','bytes')
      if (range) res.setHeader('Content-Range', `bytes ${start}-${end}/${data.length}`)
      res.writeHead(range ? 206 : 200, {
        'Content-Type': type, 'Content-Length': end - start + 1,
        'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'
      })
      res.end(req.method === 'HEAD' ? undefined : data.subarray(start, end+1))
    } catch {
      error(404)
    }
  })
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 4173)
  const server = previewServer()
  server.listen(port, '127.0.0.1', () => {
    console.log('Preview  http://127.0.0.1:' + server.address().port + '/')
  })
}
