import { app, utilityProcess, shell, type UtilityProcess } from 'electron'
import { join } from 'node:path'
import type { ProxyLogEntry, ProxyState, Rule } from '../../shared/types'

type Emit = (channel: 'proxy:log' | 'proxy:hit' | 'proxy:state', payload: unknown) => void

/** Controla o subprocesso do proxy MITM. */
export class ProxyManager {
  private child: UtilityProcess | null = null
  private state: ProxyState
  private readonly caDir = join(app.getPath('userData'), 'proxy-ca')

  constructor(private emit: Emit) {
    this.state = { running: false, port: 8281, caPath: join(this.caDir, 'certs', 'ca.pem') }
  }

  getState(): ProxyState {
    return this.state
  }

  private setState(patch: Partial<ProxyState>): void {
    this.state = { ...this.state, ...patch }
    this.emit('proxy:state', this.state)
  }

  start(port: number, rules: Rule[]): Promise<ProxyState> {
    if (this.child) return Promise.resolve(this.state)
    return new Promise((resolve) => {
      const child = utilityProcess.fork(join(__dirname, 'proxy-worker.js'), [], { serviceName: 'rekest-proxy' })
      this.child = child
      this.setState({ port, error: undefined })
      let settled = false
      const done = (): void => {
        if (!settled) {
          settled = true
          resolve(this.state)
        }
      }
      child.on('message', (m: { type: string; entry?: ProxyLogEntry; ruleId?: string; message?: string }) => {
        if (m.type === 'log') this.emit('proxy:log', m.entry)
        else if (m.type === 'hit') this.emit('proxy:hit', m.ruleId)
        else if (m.type === 'started') {
          this.setState({ running: true })
          done()
        } else if (m.type === 'error') {
          this.setState({ running: false, error: m.message })
          this.kill()
          done()
        } else if (m.type === 'stopped') {
          this.setState({ running: false })
          this.kill()
        }
      })
      child.on('exit', () => {
        this.child = null
        this.setState({ running: false })
        done()
      })
      child.postMessage({ type: 'start', port, caDir: this.caDir, rules })
    })
  }

  stop(): Promise<ProxyState> {
    const child = this.child
    if (!child) return Promise.resolve(this.state)
    return new Promise((resolve) => {
      child.once('exit', () => resolve(this.state))
      child.postMessage({ type: 'stop' })
      setTimeout(() => this.kill(), 1500)
    })
  }

  private kill(): void {
    this.child?.kill()
  }

  setRules(rules: Rule[]): void {
    this.child?.postMessage({ type: 'rules', rules })
  }

  openCaFolder(): Promise<string> {
    return shell.openPath(join(this.caDir, 'certs'))
  }
}
