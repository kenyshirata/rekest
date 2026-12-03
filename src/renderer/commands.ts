import { useApp } from './stores/app'
import { api } from './api'

export interface Command {
  id: string
  label: string
  /** combinação no formato "Mod+Shift+N" (Mod = Ctrl, ou ⌘ no macOS) */
  keys?: string
  /** atalho só exibido no menu (tratado nativamente pelo campo de texto) */
  nativeKeys?: boolean
  run: () => void
  enabled?: () => boolean
}

export type MenuItem = Command | 'sep'
export interface Menu {
  label: string
  items: MenuItem[]
}

const st = () => useApp.getState()
const activeTab = () => {
  const s = st()
  return s.tabs.find((t) => t.id === s.activeTabId)
}
const openSettings = (section?: string): void => useApp.setState({ view: 'settings', settingsSection: section ?? null })

export const isMac = (): boolean => window.api.platform === 'darwin'

export const COMMANDS: Record<string, Command> = Object.fromEntries(
  (
    [
      // Arquivo
      { id: 'newRequest', label: 'Nova requisição', keys: 'Mod+N', run: () => st().newTab() },
      { id: 'newCollection', label: 'Nova coleção…', keys: 'Mod+Shift+N', run: () => st().request('newCollection') },
      { id: 'save', label: 'Salvar requisição', keys: 'Mod+S', run: () => activeTab() && st().requestSave(activeTab()!.id), enabled: () => !!activeTab() },
      { id: 'openWorkspace', label: 'Abrir workspace…', keys: 'Mod+O', run: () => void st().chooseWorkspace() },
      { id: 'importPostman', label: 'Importar coleção do Postman…', run: () => void api.importCollection().then(() => st().reload()) },
      { id: 'importShare', label: 'Importar coleção compartilhada (.rekest)…', run: () => st().request('importShare') },
      { id: 'settings', label: 'Configurações', keys: 'Mod+,', run: () => openSettings() },
      { id: 'quit', label: 'Sair', run: () => void api.action('quit') },
      // Editar
      { id: 'undo', label: 'Desfazer', keys: 'Mod+Z', nativeKeys: true, run: () => void api.action('undo') },
      { id: 'redo', label: 'Refazer', keys: 'Mod+Y', nativeKeys: true, run: () => void api.action('redo') },
      { id: 'cut', label: 'Recortar', keys: 'Mod+X', nativeKeys: true, run: () => void api.action('cut') },
      { id: 'copy', label: 'Copiar', keys: 'Mod+C', nativeKeys: true, run: () => void api.action('copy') },
      { id: 'paste', label: 'Colar', keys: 'Mod+V', nativeKeys: true, run: () => void api.action('paste') },
      { id: 'selectAll', label: 'Selecionar tudo', keys: 'Mod+A', nativeKeys: true, run: () => void api.action('selectAll') },
      // Exibir
      { id: 'viewClient', label: 'Cliente de API', keys: 'Mod+1', run: () => st().setView('client') },
      { id: 'viewProxy', label: 'Proxy & Mock', keys: 'Mod+2', run: () => st().setView('proxy') },
      { id: 'toggleSidebar', label: 'Mostrar/ocultar barra lateral', keys: 'Mod+B', run: () => st().toggleSidebar() },
      { id: 'appearance', label: 'Temas e ícone…', run: () => openSettings('appearance') },
      { id: 'zoomIn', label: 'Aumentar zoom', keys: 'Mod+=', run: () => void api.action('zoomIn') },
      { id: 'zoomOut', label: 'Diminuir zoom', keys: 'Mod+-', run: () => void api.action('zoomOut') },
      { id: 'zoomReset', label: 'Zoom padrão', keys: 'Mod+0', run: () => void api.action('zoomReset') },
      { id: 'fullscreen', label: 'Tela cheia', keys: 'F11', run: () => void api.action('fullscreen') },
      { id: 'reload', label: 'Recarregar janela', keys: 'Mod+R', run: () => void api.action('reload') },
      { id: 'devtools', label: 'Ferramentas do desenvolvedor', keys: 'Mod+Shift+I', run: () => void api.action('devtools') },
      // Requisição
      { id: 'send', label: 'Enviar', keys: 'Mod+Enter', run: () => activeTab() && void st().send(activeTab()!.id), enabled: () => !!activeTab() },
      {
        id: 'duplicate',
        label: 'Duplicar aba',
        keys: 'Mod+D',
        run: () => {
          const t = activeTab()
          if (t) st().newTab({ ...structuredClone(t.req), name: t.req.name + ' (cópia)' })
        },
        enabled: () => !!activeTab()
      },
      {
        id: 'closeTab',
        label: 'Fechar aba',
        keys: 'Mod+W',
        run: () => {
          const t = activeTab()
          if (t && (!t.dirty || confirm('Fechar sem salvar as alterações?'))) st().closeTab(t.id)
        },
        enabled: () => !!activeTab()
      },
      {
        id: 'nextTab',
        label: 'Próxima aba',
        keys: 'Ctrl+Tab',
        run: () => {
          const { tabs, activeTabId, setActive } = st()
          if (tabs.length > 1) setActive(tabs[(tabs.findIndex((t) => t.id === activeTabId) + 1) % tabs.length].id)
        }
      },
      { id: 'vars', label: 'Gerenciar variáveis e ambientes…', keys: 'Mod+Shift+E', run: () => st().request('vars') },
      // Proxy
      { id: 'toggleProxy', label: 'Iniciar/parar proxy', keys: 'Mod+Shift+P', run: () => void st().toggleProxy() },
      { id: 'newRule', label: 'Nova regra de Mock…', run: () => st().request('newRule') },
      { id: 'clearLogs', label: 'Limpar tráfego interceptado', run: () => st().clearLogs() },
      { id: 'openCa', label: 'Abrir pasta do certificado', run: () => void api.openCa() },
      // Ajuda
      { id: 'checkUpdates', label: 'Verificar atualizações', run: () => { openSettings('updates'); void api.checkUpdate() } },
      { id: 'changelog', label: 'Novidades da versão', run: () => openSettings('updates') },
      { id: 'repo', label: 'Repositório no GitHub', run: () => void api.openLink('repo') },
      { id: 'issues', label: 'Reportar um problema', run: () => void api.openLink('issues') },
      { id: 'about', label: 'Sobre o Rekest', run: () => st().setAbout(true) }
    ] as Command[]
  ).map((c) => [c.id, c])
)

const c = (id: string): Command => COMMANDS[id]

export const MENUS: Menu[] = [
  { label: 'Arquivo', items: [c('newRequest'), c('newCollection'), c('save'), 'sep', c('openWorkspace'), 'sep', c('importPostman'), c('importShare'), 'sep', c('settings'), 'sep', c('quit')] },
  { label: 'Editar', items: [c('undo'), c('redo'), 'sep', c('cut'), c('copy'), c('paste'), 'sep', c('selectAll')] },
  {
    label: 'Exibir',
    items: [c('viewClient'), c('viewProxy'), c('toggleSidebar'), 'sep', c('appearance'), 'sep', c('zoomIn'), c('zoomOut'), c('zoomReset'), c('fullscreen'), 'sep', c('reload'), c('devtools')]
  },
  { label: 'Requisição', items: [c('send'), c('save'), 'sep', c('duplicate'), c('closeTab'), c('nextTab'), 'sep', c('vars')] },
  { label: 'Proxy', items: [c('toggleProxy'), 'sep', c('newRule'), c('clearLogs'), 'sep', c('openCa')] },
  { label: 'Ajuda', items: [c('checkUpdates'), c('changelog'), 'sep', c('repo'), c('issues'), 'sep', c('about')] }
]

/** Texto do atalho para exibição (⌘ no macOS). */
export function formatKeys(keys: string): string {
  if (isMac()) return keys.replace('Mod+', '⌘').replace('Shift+', '⇧').replace('Ctrl+', '⌃').replace('Alt+', '⌥')
  return keys.replace('Mod+', 'Ctrl+')
}

function matches(keys: string, e: KeyboardEvent): boolean {
  const parts = keys.split('+')
  const key = parts.pop()!.toLowerCase()
  const mod = isMac() ? e.metaKey : e.ctrlKey
  const want = { mod: parts.includes('Mod'), shift: parts.includes('Shift'), alt: parts.includes('Alt'), ctrl: parts.includes('Ctrl') }
  if (want.mod !== mod && !(want.ctrl && !isMac())) return false
  if (want.ctrl && !e.ctrlKey) return false
  if (want.shift !== e.shiftKey || want.alt !== e.altKey) return false
  const k = e.key.toLowerCase()
  return k === key || (key === '=' && k === '+') || (key === 'enter' && k === 'enter')
}

/** Dispara o comando correspondente ao atalho; retorna true se tratou. */
export function handleShortcut(e: KeyboardEvent): boolean {
  for (const cmd of Object.values(COMMANDS)) {
    if (!cmd.keys || cmd.nativeKeys || !matches(cmd.keys, e)) continue
    if (cmd.enabled && !cmd.enabled()) return false
    e.preventDefault()
    cmd.run()
    return true
  }
  return false
}
