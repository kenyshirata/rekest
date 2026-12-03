import type {
  AppInfo,
  ReleaseNote,
  UpdateStatus,
  Environment,
  GitStatus,
  HistoryItem,
  HttpResponse,
  ProxyLogEntry,
  ProxyState,
  RequestModel,
  Rule,
  SendPayload,
  Settings,
  TreeNode,
  VarEntry
} from '@shared/types'

declare global {
  interface Window {
    api: {
      platform: string
      invoke: (channel: string, ...args: unknown[]) => Promise<unknown>
      on: (channel: string, cb: (payload: unknown) => void) => () => void
    }
  }
}

const call = <T,>(channel: string, ...args: unknown[]): Promise<T> => window.api.invoke(channel, ...args) as Promise<T>

export const api = {
  getSettings: () => call<Settings>('settings:get'),
  setSettings: (p: Partial<Settings>) => call<Settings>('settings:set', p),
  chooseWorkspace: () => call<string | null>('workspace:choose'),
  tree: () => call<TreeNode[]>('tree:list'),
  saveRequest: (id: string, r: RequestModel) => call<string>('request:save', id, r),
  createRequest: (folderId: string, r: RequestModel) => call<string>('request:create', folderId, r),
  createFolder: (parent: string, name: string) => call<string>('folder:create', parent, name),
  deleteNode: (id: string) => call<void>('node:delete', id),
  renameNode: (id: string, name: string) => call<string>('node:rename', id, name),
  moveNode: (id: string, target: string) => call<string>('node:move', id, target),
  setCollectionVars: (id: string, v: VarEntry[]) => call<void>('collection:setVars', id, v),
  importCollection: () => call<string | null>('collection:import'),
  exportCollection: (id: string) => call<string | null>('collection:export', id),
  shareExport: (id: string, pw: string) => call<string | null>('share:export', id, pw),
  shareImport: (pw: string, path?: string) => call<string | null>('share:import', pw, path),
  envs: () => call<Environment[]>('env:list'),
  saveEnv: (e: Environment, oldName?: string) => call<void>('env:save', e, oldName),
  deleteEnv: (n: string) => call<void>('env:delete', n),
  globals: () => call<VarEntry[]>('globals:get'),
  saveGlobals: (v: VarEntry[]) => call<void>('globals:save', v),
  secretsStatus: () => call<{ hasMaster: boolean; unlocked: boolean }>('secrets:status'),
  unlock: (pw: string) => call<{ ok: boolean }>('secrets:unlock', pw),
  send: (p: SendPayload) => call<HttpResponse>('http:send', p),
  loadHistory: () => call<HistoryItem[]>('history:load'),
  saveHistory: (h: HistoryItem[]) => call<void>('history:save', h),
  rules: () => call<Rule[]>('rules:list'),
  saveRule: (r: Rule) => call<Rule>('rules:save', r),
  deleteRule: (id: string) => call<void>('rules:delete', id),
  proxyStart: (port: number) => call<ProxyState>('proxy:start', port),
  proxyStop: () => call<ProxyState>('proxy:stop'),
  proxyState: () => call<ProxyState>('proxy:state'),
  openCa: () => call<string>('proxy:openCa'),
  pickFile: () => call<string | null>('dialog:pickFile'),
  appInfo: () => call<AppInfo>('app:info'),
  action: (a: string) => call<void>('app:action', a),
  openLink: (key: 'repo' | 'issues' | 'releases') => call<void>('app:openLink', key),
  setOverlay: (color: string, symbolColor: string) => call<void>('window:setOverlay', { color, symbolColor }),
  setIcon: (dataUrl: string) => call<void>('window:setIcon', dataUrl),
  updateStatus: () => call<UpdateStatus>('update:status'),
  checkUpdate: () => call<UpdateStatus>('update:check'),
  downloadUpdate: () => call<void>('update:download'),
  installUpdate: () => call<void>('update:install'),
  changelog: () => call<ReleaseNote[]>('update:changelog'),
  onUpdate: (cb: (s: UpdateStatus) => void) => window.api.on('update:status', (p) => cb(p as UpdateStatus)),
  gitStatus: () => call<GitStatus>('git:status'),
  gitInit: () => call<string>('git:init'),
  gitCommit: (m: string) => call<string>('git:commit', m),
  gitPush: () => call<string>('git:push'),
  onProxyLog: (cb: (e: ProxyLogEntry) => void) => window.api.on('proxy:log', (p) => cb(p as ProxyLogEntry)),
  onProxyHit: (cb: (id: string) => void) => window.api.on('proxy:hit', (p) => cb(p as string)),
  onProxyState: (cb: (s: ProxyState) => void) => window.api.on('proxy:state', (p) => cb(p as ProxyState))
}
