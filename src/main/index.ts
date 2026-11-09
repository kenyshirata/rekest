import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Environment, RequestModel, Rule, SendPayload, Settings, VarEntry } from '../shared/types'
import { fromPostman, toPostman } from '../shared/postman'
import { INVOKE_CHANNELS } from '../shared/ipc'
import { Workspace } from './storage/workspace'
import { hasMaster, isUnlocked, unlock } from './storage/crypto'
import { sendRequest } from './http'
import { ProxyManager } from './proxy/manager'
import { decryptCollection, encryptCollection } from './storage/share'
import { gitCommit, gitInit, gitPush, gitStatus } from './git'

const defaults: Settings = { workspace: null, theme: 'dark', proxyPort: 8281, persistHistory: false, activeEnv: null }
let settings: Settings = defaults
let ws: Workspace | null = null
let win: BrowserWindow | null = null

const settingsFile = (): string => join(app.getPath('userData'), 'settings.json')

function loadSettings(): void {
  try {
    settings = { ...defaults, ...JSON.parse(readFileSync(settingsFile(), 'utf8')) }
  } catch {
    settings = { ...defaults }
  }
}

function saveSettings(): void {
  mkdirSync(app.getPath('userData'), { recursive: true })
  writeFileSync(settingsFile(), JSON.stringify(settings, null, 2))
}

function openWorkspace(path: string): void {
  if (!existsSync(path)) mkdirSync(path, { recursive: true })
  ws = new Workspace(path)
  settings.workspace = ws.root
  saveSettings()
}

const emit = (channel: string, payload: unknown): void => {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload)
}

const proxy = new ProxyManager((c, p) => emit(c, p))

const needWs = (): Workspace => {
  if (!ws) throw new Error('Nenhum workspace aberto')
  return ws
}

function registerIpc(): void {
  const h = (channel: (typeof INVOKE_CHANNELS)[number], fn: (...args: any[]) => unknown): void => {
    ipcMain.handle(channel, async (_e, ...args) => fn(...args))
  }

  h('settings:get', () => settings)
  h('settings:set', (patch: Partial<Settings>) => {
    settings = { ...settings, ...patch, workspace: settings.workspace }
    saveSettings()
    return settings
  })

  h('workspace:choose', async () => {
    const r = await dialog.showOpenDialog(win!, { properties: ['openDirectory', 'createDirectory'], title: 'Escolha a pasta do workspace' })
    if (r.canceled || !r.filePaths[0]) return null
    openWorkspace(r.filePaths[0])
    return settings.workspace
  })
  h('workspace:open', (path: string) => {
    openWorkspace(path)
    return settings.workspace
  })

  h('tree:list', () => needWs().tree())
  h('request:save', (id: string, req: RequestModel) => needWs().saveRequest(id, req))
  h('request:create', (folderId: string, req: RequestModel) => needWs().createRequest(folderId, req))
  h('folder:create', (parentId: string, name: string) => needWs().createFolder(parentId, name))
  h('node:delete', (id: string) => needWs().deleteNode(id))
  h('node:rename', (id: string, name: string) => needWs().renameNode(id, name))
  h('node:move', (id: string, target: string) => needWs().moveNode(id, target))
  h('collection:setVars', (id: string, vars: VarEntry[]) => needWs().setCollectionVars(id, vars))

  h('collection:import', async () => {
    const r = await dialog.showOpenDialog(win!, { properties: ['openFile'], filters: [{ name: 'Postman collection', extensions: ['json'] }] })
    if (r.canceled || !r.filePaths[0]) return null
    const parsed = fromPostman(JSON.parse(readFileSync(r.filePaths[0], 'utf8')))
    return needWs().importCollection(parsed)
  })
  h('collection:export', async (id: string) => {
    const col = needWs().exportCollection(id)
    const r = await dialog.showSaveDialog(win!, { defaultPath: `${col.name}.postman_collection.json`, filters: [{ name: 'JSON', extensions: ['json'] }] })
    if (r.canceled || !r.filePath) return null
    writeFileSync(r.filePath, JSON.stringify(toPostman(col), null, 2))
    return r.filePath
  })

  h('share:export', async (id: string, password: string) => {
    const col = needWs().exportCollection(id)
    const text = await encryptCollection(col, password)
    const r = await dialog.showSaveDialog(win!, { defaultPath: `${col.name}.rekest`, filters: [{ name: 'Coleção Rekest (criptografada)', extensions: ['rekest'] }] })
    if (r.canceled || !r.filePath) return null
    writeFileSync(r.filePath, text)
    return r.filePath
  })
  h('share:import', async (password: string, path?: string) => {
    let file = path
    if (!file) {
      const r = await dialog.showOpenDialog(win!, { properties: ['openFile'], filters: [{ name: 'Coleção Rekest', extensions: ['rekest'] }] })
      if (r.canceled || !r.filePaths[0]) return null
      file = r.filePaths[0]
    }
    return needWs().importCollection(await decryptCollection(readFileSync(file, 'utf8'), password))
  })

  h('env:list', () => needWs().listEnvs())
  h('env:save', (env: Environment, oldName?: string) => needWs().saveEnv(env, oldName))
  h('env:delete', (name: string) => needWs().deleteEnv(name))
  h('globals:get', () => needWs().getGlobals())
  h('globals:save', (vars: VarEntry[]) => needWs().saveGlobals(vars))

  h('secrets:status', () => ({ hasMaster: ws ? hasMaster(ws.root) : false, unlocked: isUnlocked() }))
  h('secrets:unlock', (password: string) => ({ ok: unlock(needWs().root, password) }))

  h('http:send', (p: SendPayload) => sendRequest(p))

  h('history:load', () => needWs().loadHistory())
  h('history:save', (items: unknown[]) => needWs().saveHistory(items))

  h('rules:list', () => needWs().listRules())
  h('rules:save', (rule: Rule) => {
    const saved = needWs().saveRule(rule)
    proxy.setRules(needWs().listRules())
    return saved
  })
  h('rules:delete', (id: string) => {
    needWs().deleteRule(id)
    proxy.setRules(needWs().listRules())
  })

  h('proxy:start', (port: number) => proxy.start(port, needWs().listRules()))
  h('proxy:stop', () => proxy.stop())
  h('proxy:state', () => proxy.getState())
  h('proxy:openCa', () => proxy.openCaFolder())

  h('dialog:pickFile', async () => {
    const r = await dialog.showOpenDialog(win!, { properties: ['openFile'] })
    return r.canceled ? null : r.filePaths[0]
  })

  h('git:status', () => gitStatus(needWs().root))
  h('git:init', () => gitInit(needWs().root))
  h('git:commit', (msg: string) => gitCommit(needWs().root, msg))
  h('git:push', () => gitPush(needWs().root))
}

function createWindow(): void {
  win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 560,
    backgroundColor: '#1e1f22',
    title: 'Rekest',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  win.setMenuBarVisibility(false)
  // links externos abrem no navegador do sistema; a janela nunca navega para fora do app
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://') && !url.startsWith(process.env['ELECTRON_RENDERER_URL'] ?? 'file://')) e.preventDefault()
  })

  if (process.env['ELECTRON_RENDERER_URL']) win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  else win.loadFile(join(__dirname, '../renderer/index.html'))
  win.on('closed', () => {
    win = null
  })
}

app.whenReady().then(() => {
  loadSettings()
  if (settings.workspace && existsSync(settings.workspace)) openWorkspace(settings.workspace)
  registerIpc()
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('before-quit', () => {
  void proxy.stop()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
