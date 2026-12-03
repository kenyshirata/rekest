// Gera build/icon.png (1024px) a partir de resources/icons/<id>.svg, usado pelo electron-builder
// para o ícone do instalador/executável. Uso: npx electron scripts/gen-icons.cjs [id]
const { app, BrowserWindow } = require('electron')
const fs = require('node:fs')
const path = require('node:path')

const id = process.argv.find((a) => /^[a-z]+$/.test(a)) || 'bolt'
const svg = fs.readFileSync(path.join(__dirname, '../resources/icons', id + '.svg'), 'utf8')

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, webPreferences: { offscreen: true } })
  await win.loadURL('data:text/html,<canvas id=c width=1024 height=1024></canvas>')
  const dataUrl = await win.webContents.executeJavaScript(`new Promise((res, rej) => {
    const img = new Image()
    img.onload = () => { const c = document.getElementById('c'); c.getContext('2d').drawImage(img, 0, 0, 1024, 1024); res(c.toDataURL('image/png')) }
    img.onerror = rej
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(${JSON.stringify(svg)})
  })`)
  fs.mkdirSync(path.join(__dirname, '../build'), { recursive: true })
  fs.writeFileSync(path.join(__dirname, '../build/icon.png'), Buffer.from(dataUrl.split(',')[1], 'base64'))
  console.log('build/icon.png gerado a partir de', id)
  app.quit()
})
