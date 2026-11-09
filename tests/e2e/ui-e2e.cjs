// Lança o app real com um workspace pré-criado e dirige a UI via CDP. Uso: node tests/e2e/ui-e2e.cjs <screenshot.png>
const { spawn } = require('node:child_process')
const http = require('node:http')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const WebSocket = require('ws')

const root = path.join(__dirname, '../..')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rekest-ui-'))
const ws = path.join(tmp, 'ws'), userData = path.join(tmp, 'ud')
for (const d of ['collections/Demo', 'environments']) fs.mkdirSync(path.join(ws, d), { recursive: true })
fs.mkdirSync(userData, { recursive: true })

const api = http.createServer((q, r) => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify({ hello: 'mundo', path: q.url, items: [1, 2, 3] })) })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

api.listen(0, '127.0.0.1', async () => {
  const port = api.address().port
  fs.writeFileSync(path.join(ws, 'environments/dev.json'), JSON.stringify({ name: 'dev', variables: [{ key: 'host', value: `http://127.0.0.1:${port}`, enabled: true }, { key: 'base_url', value: '{{host}}/v1', enabled: true }] }))
  fs.writeFileSync(path.join(ws, 'collections/Demo/_collection.json'), JSON.stringify({ variables: [] }))
  fs.writeFileSync(path.join(ws, 'collections/Demo/listar.request.json'), JSON.stringify({ name: 'listar', method: 'GET', url: '{{base_url}}/users', params: [{ key: 'q', value: 'a b', enabled: true }], headers: [], body: { type: 'none', raw: '', form: [] }, auth: { type: 'none', token: '', username: '', password: '' } }))
  fs.writeFileSync(path.join(userData, 'settings.json'), JSON.stringify({ workspace: ws, theme: 'dark', proxyPort: 18282, activeEnv: 'dev' }))

  const electron = require(path.join(root, 'node_modules/electron'))
  const child = spawn(electron, ['.', '--remote-debugging-port=9333', `--user-data-dir=${userData}`], { cwd: root, stdio: 'ignore' })
  let target
  for (let i = 0; i < 40 && !target; i++) {
    await sleep(500)
    try { target = (await (await fetch('http://127.0.0.1:9333/json')).json()).find((t) => t.type === 'page') } catch {}
  }
  if (!target) { console.log('app nao subiu'); child.kill(); process.exit(2) }
  const sock = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r) => sock.on('open', r))
  let id = 0; const pend = new Map(); const errors = []
  sock.on('message', (m) => { const d = JSON.parse(m); if (d.id && pend.has(d.id)) pend.get(d.id)(d); if (d.method === 'Runtime.exceptionThrown' || (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error')) errors.push(JSON.stringify(d.params).slice(0, 300)) })
  const cdp = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); sock.send(JSON.stringify({ id: i, method, params })) })
  const ev = async (expr) => (await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result.result.value
  await cdp('Runtime.enable')
  await sleep(1500)

  const results = {}
  results.treeShown = await ev(`document.body.innerText.includes('listar')`)
  await ev(`[...document.querySelectorAll('.node')].find(n=>n.textContent.includes('listar'))?.click()`)
  await sleep(300)
  results.previewResolved = await ev(`document.querySelector('.preview')?.textContent`)
  await ev(`[...document.querySelectorAll('button')].find(b=>b.textContent==='Enviar').click()`)
  await sleep(1200)
  const resp = await ev(`document.querySelector('.resp-body')?.innerText`)
  results.responseJson = resp
  results.status = await ev(`document.querySelector('.status')?.textContent`)
  // atalho Ctrl+Enter
  await ev(`document.querySelector('.status').remove(); window.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',ctrlKey:true})); 0`)
  await sleep(1000)
  results.ctrlEnter = await ev(`!!document.querySelector('.status')`)
  const shot = await cdp('Page.captureScreenshot', { format: 'png' })
  fs.writeFileSync(process.argv[2] || path.join(tmp, 'shot.png'), Buffer.from(shot.result.data, 'base64'))
  0
  await sleep(400)
  const shot2 = await cdp('Page.captureScreenshot', { format: 'png' })
  fs.writeFileSync((process.argv[2] || path.join(tmp, 'shot.png')).replace('.png', '-proxy.png'), Buffer.from(shot2.result.data, 'base64'))
  results.shareBtns = await ev(`document.querySelectorAll('button[title*="Compartilhar"], button[title*=".rekest"]').length`)
  await ev(`document.querySelector('button[title*="Compartilhar"]').click()`); await sleep(300)
  results.shareModal = await ev(`document.querySelector('.modal')?.innerText.slice(0,60)`)
  results.errors = errors
  console.log(JSON.stringify(results, null, 1))
  sock.close(); child.kill(); api.close()
  setTimeout(() => process.exit(0), 300)
})
