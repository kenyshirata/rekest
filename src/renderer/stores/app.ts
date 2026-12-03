import { create } from 'zustand'
import type {
  Environment,
  HistoryItem,
  HttpResponse,
  ProxyLogEntry,
  ProxyState,
  RequestModel,
  Rule,
  Settings,
  TreeNode,
  VarEntry
} from '@shared/types'
import { emptyRequest } from '@shared/types'
import { buildPayload, splitQuery, urlWithParams } from '@shared/payload'
import { buildScope, type Scope } from '@shared/vars'
import { api } from '../api'
import { applyTheme, watchSystemTheme, type Theme } from '../themes'
import type { AppInfo, UpdateStatus } from '@shared/types'

export interface Tab {
  id: string
  /** id do arquivo na árvore; null = ainda não salva */
  nodeId: string | null
  req: RequestModel
  dirty: boolean
  response: HttpResponse | null
  sending: boolean
  warning?: string
}

export type View = 'client' | 'proxy'

interface State {
  ready: boolean
  settings: Settings
  view: View
  tree: TreeNode[]
  envs: Environment[]
  globals: VarEntry[]
  tabs: Tab[]
  activeTabId: string | null
  history: HistoryItem[]
  rules: Rule[]
  ruleHits: Record<string, number>
  proxy: ProxyState
  logs: ProxyLogEntry[]
  toast: { text: string; error?: boolean } | null
  saveDialogTab: string | null
  sidebarVisible: boolean
  /** pedido pontual para a barra lateral/proxy abrir um diálogo (vindo dos menus) */
  uiRequest: { kind: 'newCollection' | 'importShare' | 'vars' | 'newRule'; n: number } | null
  update: UpdateStatus
  info: AppInfo | null
  about: boolean
  settingsOpen: boolean
  /** aba ativa do modal de configurações */
  settingsSection: string | null

  init: () => Promise<void>
  notify: (text: string, error?: boolean) => void
  setView: (v: View) => void
  setTheme: (t: string) => Promise<void>
  toggleSidebar: () => void
  request: (kind: 'newCollection' | 'importShare' | 'vars' | 'newRule') => void
  setAbout: (v: boolean) => void
  openSettings: (section?: string) => void
  closeSettings: () => void
  updateSettings: (p: Partial<Settings>) => Promise<void>
  chooseWorkspace: () => Promise<void>
  reload: () => Promise<void>

  newTab: (req?: RequestModel, nodeId?: string | null) => void
  openNode: (n: TreeNode) => void
  closeTab: (id: string) => void
  setActive: (id: string) => void
  patchReq: (id: string, patch: Partial<RequestModel>) => void
  saveTab: (id: string, folderId?: string) => Promise<void>
  requestSave: (id: string) => void
  closeSaveDialog: () => void
  send: (id: string) => Promise<void>

  setActiveEnv: (name: string | null) => Promise<void>
  scopesFor: (nodeId: string | null) => Scope[]

  clearHistory: () => void
  saveRule: (r: Rule) => Promise<void>
  deleteRule: (id: string) => Promise<void>
  toggleProxy: () => Promise<void>
  clearLogs: () => void
}

const uid = (): string => Math.random().toString(36).slice(2, 10)
const errText = (e: unknown): string => (e instanceof Error ? e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') : String(e))

/** Cores da barra de título nativa (botões minimizar/maximizar/fechar) acompanham o tema. */
const paintTheme = (t: Theme): void => {
  void api.setOverlay(t.c.bg2, t.c.text).catch(() => undefined)
}

export const useApp = create<State>((set, get) => {
  const guard = async (fn: () => Promise<void>): Promise<void> => {
    try {
      await fn()
    } catch (e) {
      get().notify(errText(e), true)
    }
  }

  return {
    ready: false,
    settings: { workspace: null, theme: 'dark', autoUpdate: true, proxyPort: 8281, persistHistory: false, activeEnv: null },
    view: 'client',
    tree: [],
    envs: [],
    globals: [],
    tabs: [],
    activeTabId: null,
    history: [],
    rules: [],
    ruleHits: {},
    proxy: { running: false, port: 8281, caPath: '' },
    logs: [],
    toast: null,
    saveDialogTab: null,
    sidebarVisible: true,
    uiRequest: null,
    update: { state: 'idle' },
    info: null,
    about: false,
    settingsOpen: false,
    settingsSection: null,

    init: async () => {
      const settings = await api.getSettings()
      paintTheme(applyTheme(settings.theme))
      watchSystemTheme(() => get().settings.theme, paintTheme)
      set({ settings, proxy: await api.proxyState(), info: await api.appInfo(), update: await api.updateStatus() })
      api.onUpdate((update) => set({ update }))
      api.onProxyState((s) => set({ proxy: s }))
      api.onProxyHit((id) => set((st) => ({ ruleHits: { ...st.ruleHits, [id]: (st.ruleHits[id] ?? 0) + 1 } })))
      api.onProxyLog((e) =>
        set((st) => {
          const i = st.logs.findIndex((l) => l.id === e.id)
          if (i >= 0) {
            const logs = st.logs.slice()
            logs[i] = e
            return { logs }
          }
          return { logs: [e, ...st.logs].slice(0, 1000) }
        })
      )
      if (settings.workspace) await get().reload()
      if (get().tabs.length === 0) get().newTab()
      set({ ready: true })
    },

    notify: (text, error) => {
      set({ toast: { text, error } })
      setTimeout(() => set((s) => (s.toast?.text === text ? { toast: null } : {})), 4000)
    },

    setView: (view) => set({ view }),

    setTheme: async (theme) => {
      paintTheme(applyTheme(theme))
      set({ settings: await api.setSettings({ theme }) })
    },

    toggleSidebar: () => set((s) => ({ sidebarVisible: !s.sidebarVisible })),

    request: (kind) => set((s) => ({ uiRequest: { kind, n: (s.uiRequest?.n ?? 0) + 1 }, view: kind === 'newRule' ? 'proxy' : 'client', sidebarVisible: true })),

    setAbout: (about) => set({ about }),

    openSettings: (section) => set((s) => ({ settingsOpen: true, settingsSection: section ?? s.settingsSection ?? 'workspace' })),

    closeSettings: () => set({ settingsOpen: false }),

    updateSettings: async (p) => {
      set({ settings: await api.setSettings(p) })
    },

    chooseWorkspace: async () =>
      guard(async () => {
        const path = await api.chooseWorkspace()
        if (!path) return
        set({ settings: await api.getSettings(), tabs: [], activeTabId: null, logs: [], ruleHits: {} })
        await get().reload()
        get().newTab()
      }),

    reload: async () =>
      guard(async () => {
        const [tree, envs, globals, rules] = await Promise.all([api.tree(), api.envs(), api.globals(), api.rules()])
        const settings = get().settings
        const active = envs.some((e) => e.name === settings.activeEnv) ? settings.activeEnv : null
        const history = settings.persistHistory ? await api.loadHistory() : get().history
        set({ tree, envs, globals, rules, history, settings: { ...settings, activeEnv: active } })
      }),

    newTab: (req, nodeId = null) => {
      const r = req ?? emptyRequest()
      // requisições antigas guardavam a query só na tabela: mostra também na URL
      if (!splitQuery(r.url).params.length && r.params.some((p) => p.enabled && (p.key || p.value))) r.url = urlWithParams(r.url, r.params)
      const tab: Tab = { id: uid(), nodeId, req: r, dirty: false, response: null, sending: false }
      set((s) => ({ tabs: [...s.tabs, tab], activeTabId: tab.id, view: 'client' }))
    },

    openNode: (n) => {
      if (n.type !== 'request' || !n.request) return
      const existing = get().tabs.find((t) => t.nodeId === n.id)
      if (existing) return set({ activeTabId: existing.id, view: 'client' })
      get().newTab(structuredClone(n.request), n.id)
    },

    closeTab: (id) =>
      set((s) => {
        const tabs = s.tabs.filter((t) => t.id !== id)
        let active = s.activeTabId
        if (active === id) active = tabs[Math.max(0, s.tabs.findIndex((t) => t.id === id) - 1)]?.id ?? null
        return { tabs, activeTabId: active }
      }),

    setActive: (id) => set({ activeTabId: id }),

    patchReq: (id, patch) =>
      set((s) => ({ tabs: s.tabs.map((t) => (t.id === id ? { ...t, req: { ...t.req, ...patch }, dirty: true } : t)) })),

    requestSave: (id) => {
      const tab = get().tabs.find((t) => t.id === id)
      if (!tab) return
      if (tab.nodeId) void get().saveTab(id)
      else set({ saveDialogTab: id })
    },

    closeSaveDialog: () => set({ saveDialogTab: null }),

    saveTab: async (id, folderId) =>
      guard(async () => {
        const tab = get().tabs.find((t) => t.id === id)
        if (!tab) return
        let nodeId = tab.nodeId
        if (nodeId) await api.saveRequest(nodeId, tab.req)
        else if (folderId) nodeId = await api.createRequest(folderId, tab.req)
        else return
        set((s) => ({ tabs: s.tabs.map((t) => (t.id === id ? { ...t, nodeId, dirty: false } : t)), saveDialogTab: null }))
        set({ tree: await api.tree() })
        get().notify('Requisição salva')
      }),

    scopesFor: (nodeId) => {
      const { envs, settings, tree, globals } = get()
      const env = envs.find((e) => e.name === settings.activeEnv)
      const col = nodeId ? tree.find((n) => n.id === nodeId.split('/')[0]) : undefined
      return [buildScope(env?.variables), buildScope(col?.variables), buildScope(globals)]
    },

    send: async (id) => {
      const tab = get().tabs.find((t) => t.id === id)
      if (!tab || tab.sending) return
      const { payload, unresolved } = buildPayload(tab.req, get().scopesFor(tab.nodeId))
      if (!tab.req.url.trim()) return get().notify('Informe a URL', true)
      const patch = (p: Partial<Tab>): void => set((s) => ({ tabs: s.tabs.map((t) => (t.id === id ? { ...t, ...p } : t)) }))
      patch({ sending: true, warning: unresolved.length ? `Variáveis não resolvidas: ${unresolved.join(', ')}` : undefined })
      try {
        const response = await api.send(payload)
        patch({ response, sending: false })
        if (response.ok) {
          const item: HistoryItem = {
            id: uid(),
            time: Date.now(),
            method: tab.req.method,
            url: payload.url,
            status: response.status,
            timeMs: response.timeMs,
            request: structuredClone(tab.req)
          }
          const history = [item, ...get().history].slice(0, 100)
          set({ history })
          if (get().settings.persistHistory) void api.saveHistory(history)
        }
      } catch (e) {
        patch({ sending: false })
        get().notify(errText(e), true)
      }
    },

    setActiveEnv: async (name) => {
      set({ settings: await api.setSettings({ activeEnv: name }) })
    },

    clearHistory: () => {
      set({ history: [] })
      if (get().settings.persistHistory) void api.saveHistory([])
    },

    saveRule: async (r) =>
      guard(async () => {
        await api.saveRule(r)
        set({ rules: await api.rules() })
      }),

    deleteRule: async (id) =>
      guard(async () => {
        await api.deleteRule(id)
        set({ rules: await api.rules() })
      }),

    toggleProxy: async () =>
      guard(async () => {
        const st = get().proxy
        const next = st.running ? await api.proxyStop() : await api.proxyStart(get().settings.proxyPort)
        set({ proxy: next })
        if (next.error) get().notify(`Proxy: ${next.error}`, true)
      }),

    clearLogs: () => set({ logs: [] })
  }
})
