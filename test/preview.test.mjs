// SPDX-License-Identifier: MIT
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { previewServer } from '../serve.mjs'

test('local preview and modules', async t => {
  const server = previewServer().listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const request = (path, method = 'GET') => fetch('http://127.0.0.1:' + server.address().port + path, { method })
  const home = await request('/?overlay=1')
  assert.equal(home.status, 200)
  const html = await home.text()
  const clip = '/docs/second-sip.mp4'
  assert.ok(html.includes(clip))
  const meta = await request(clip, 'HEAD')
  assert.equal(meta.headers.get('content-type'), 'video/mp4')
  const part = await fetch(meta.url,{ headers:{ Range:'bytes=4-7' } })
  assert.equal(part.status,206)
  assert.equal(await part.text(),'ftyp')
  assert.equal((await fetch(meta.url,{ headers:{ Range:'bytes=999999999-' } })).status,416)
  const map = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1])
  const files = [
    'src/studio.js','src/avatar.js','avatar/host.js','avatar/pose.js','avatar/reaction.js',
    'vendor/three/three.core.min.js','examples/voice.js',...Object.values(map.imports)
  ]
  for (const file of files) {
    const module = await request('/'+file,'HEAD')
    assert.equal(module.status, 200, file)
    assert.match(module.headers.get('content-type'), /javascript/)
  }
  const page = await request('/examples/voice.html')
  assert.equal(page.status, 200)
  const lines = await request('/examples/lines.json')
  assert.ok((await lines.json()).length)
  assert.equal((await request('/.git/config')).status, 404)
  assert.equal((await request('/%2e%2e%2fprivate.txt')).status, 404)
  assert.equal((await request('/nonexistent.js')).status, 404)
  assert.equal((await request('/', 'POST')).status, 405)
})

