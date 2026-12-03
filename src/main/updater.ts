import { app } from 'electron'
import { autoUpdater } from 'electron-updater'
import type { ReleaseNote, UpdateStatus } from '../shared/types'
import { REPO } from '../shared/types'

type Emit = (status: UpdateStatus) => void

const CHECK_EVERY_MS = 4 * 60 * 60 * 1000

/** Mensagens do electron-updater são longas (incluem headers HTTP); resume para a UI. */
function friendly(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e)
  if (/\b404\b/.test(msg)) return 'Nenhuma versão publicada encontrada no GitHub.'
  if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|net::ERR_/.test(msg)) return 'Sem conexão com o GitHub.'
  return msg.split('\n')[0].slice(0, 200)
}

/**
 * Atualizações via GitHub Releases (electron-updater lê o latest*.yml publicado
 * pelo electron-builder). Só funciona na versão instalada/empacotada.
 */
export class Updater {
  private status: UpdateStatus = { state: 'idle' }
  private timer: NodeJS.Timeout | null = null
  private readonly supported = app.isPackaged

  constructor(private emit: Emit) {
    if (!this.supported) {
      this.status = { state: 'unsupported', error: 'Atualizações automáticas só funcionam na versão instalada do app.' }
      return
    }
    autoUpdater.autoDownload = false
    autoUpdater.autoInstallOnAppQuit = true
    autoUpdater.on('checking-for-update', () => this.set({ state: 'checking' }))
    autoUpdater.on('update-available', (i) => {
      this.set({ state: 'available', version: i.version })
      if (autoUpdater.autoDownload) this.set({ state: 'downloading', version: i.version, percent: 0 })
    })
    autoUpdater.on('update-not-available', () => this.set({ state: 'not-available', checkedAt: Date.now() }))
    autoUpdater.on('download-progress', (p) => this.set({ state: 'downloading', version: this.status.version, percent: Math.round(p.percent) }))
    autoUpdater.on('update-downloaded', (i) => this.set({ state: 'downloaded', version: i.version }))
    autoUpdater.on('error', (e) => this.set({ state: 'error', error: friendly(e) }))
  }

  private set(s: UpdateStatus): void {
    this.status = { checkedAt: this.status.checkedAt, ...s }
    this.emit(this.status)
  }

  getStatus(): UpdateStatus {
    return this.status
  }

  /** auto = baixa sozinho e instala ao sair; também agenda verificações periódicas. */
  configure(auto: boolean): void {
    if (!this.supported) return
    autoUpdater.autoDownload = auto
    autoUpdater.autoInstallOnAppQuit = auto
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    if (auto) {
      setTimeout(() => void this.check(), 8000)
      this.timer = setInterval(() => void this.check(), CHECK_EVERY_MS)
    }
  }

  async check(): Promise<UpdateStatus> {
    if (!this.supported) return this.status
    try {
      await autoUpdater.checkForUpdates()
    } catch (e) {
      this.set({ state: 'error', error: friendly(e) })
    }
    return this.status
  }

  async download(): Promise<void> {
    if (!this.supported) return
    this.set({ state: 'downloading', version: this.status.version, percent: 0 })
    await autoUpdater.downloadUpdate()
  }

  install(): void {
    if (this.supported && this.status.state === 'downloaded') autoUpdater.quitAndInstall()
  }
}

/** Notas das versões publicadas no GitHub (repositório público, sem autenticação). */
export async function fetchReleaseNotes(): Promise<ReleaseNote[]> {
  const res = await fetch(`https://api.github.com/repos/${REPO.owner}/${REPO.name}/releases?per_page=20`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Rekest-desktop' }
  })
  if (!res.ok) throw new Error(`GitHub respondeu ${res.status}`)
  const data = (await res.json()) as { tag_name: string; name: string | null; published_at: string; body: string | null; html_url: string; draft: boolean }[]
  return data
    .filter((r) => !r.draft)
    .map((r) => ({
      version: r.tag_name.replace(/^v/, ''),
      name: r.name || r.tag_name,
      date: r.published_at,
      body: r.body ?? '',
      url: r.html_url
    }))
}
