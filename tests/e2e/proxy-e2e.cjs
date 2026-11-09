// Roda com: npx electron tests/e2e/proxy-e2e.cjs  (exige `npm run build` antes)
const { app, utilityProcess } = require('electron')
const http = require('node:http')
const path = require('node:path')
const os = require('node:os')

app.whenReady().then(async () => {
  const upstream = http.createServer((req, res) => { res.setHeader('content-type', 'application/json'); res.end('{"real":true}') })
  await new Promise((r) => upstream.listen(0, '127.0.0.1', r))
  const up = upstream.address().port
  const PORT = 18281
  const child = utilityProcess.fork(path.join(__dirname, '../../out/main/proxy-worker.js'))
  const logs = []
  let hits = 0
  let started
  const ready = new Promise((r) => (started = r))
  child.on('message', (m) => {
    if (m.type === 'started') started()
    if (m.type === 'log' && m.entry.done) logs.push(m.entry)
    if (m.type === 'hit') hits++
    if (m.type === 'error') { console.log('ERRO', m.message); app.exit(2) }
  })
  const rules = [{ id: 'r1', name: 'erro500', enabled: true, matchType: 'wildcard', pattern: `http://127.0.0.1:${up}/boom*`, method: 'ANY',
    action: 'mock', status: 500, contentType: 'application/json', body: '{"mock":true}', headers: [{ key: 'X-Custom', value: 'yes', enabled: true }], delayMs: 150, redirectUrl: '', filePath: '' }]
  child.postMessage({ type: 'start', port: PORT, caDir: path.join(os.tmpdir(), 'rekest-e2e-ca'), rules })
  await ready

  const viaProxy = (url) => new Promise((resolve, reject) => {
    const t0 = Date.now()
    http.get({ host: '127.0.0.1', port: PORT, path: url, headers: { host: new URL(url).host } }, (res) => {
      let b = ''; res.on('data', (d) => (b += d)); res.on('end', () => resolve({ status: res.statusCode, body: b, headers: res.headers, ms: Date.now() - t0 }))
    }).on('error', reject)
  })

  const real = await viaProxy(`http://127.0.0.1:${up}/ok`)
  const mock = await viaProxy(`http://127.0.0.1:${up}/boom?x=1`)
  await new Promise((r) => setTimeout(r, 200))
  const out = {
    realPassthrough: real.status === 200 && real.body === '{"real":true}',
    mockStatus500: mock.status === 500 && mock.body === '{"mock":true}',
    mockHeader: mock.headers['x-custom'] === 'yes',
    mockDelay: mock.ms >= 140,
    hitsReported: hits === 1,
    logged: logs.length === 2 && logs.some((l) => l.ruleId === 'r1'),
  }
  console.log(JSON.stringify(out))
  child.postMessage({ type: 'stop' })
  upstream.close()
  setTimeout(() => app.exit(Object.values(out).every(Boolean) ? 0 : 1), 500)
})
