import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { EVENT_CHANNELS, INVOKE_CHANNELS } from '../shared/ipc'

const invokeOk = new Set<string>(INVOKE_CHANNELS)
const eventOk = new Set<string>(EVENT_CHANNELS)

const api = {
  platform: process.platform,
  invoke: (channel: string, ...args: unknown[]): Promise<unknown> => {
    if (!invokeOk.has(channel)) return Promise.reject(new Error(`Canal IPC não permitido: ${channel}`))
    return ipcRenderer.invoke(channel, ...args)
  },
  on: (channel: string, cb: (payload: unknown) => void): (() => void) => {
    if (!eventOk.has(channel)) throw new Error(`Evento IPC não permitido: ${channel}`)
    const fn = (_e: IpcRendererEvent, payload: unknown): void => cb(payload)
    ipcRenderer.on(channel, fn)
    return () => ipcRenderer.removeListener(channel, fn)
  }
}

contextBridge.exposeInMainWorld('api', api)

export type Api = typeof api
