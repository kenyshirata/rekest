import { useEffect, useRef, useState } from 'react'
import { useApp } from './stores/app'
import { api } from './api'
import { Sidebar } from './components/Sidebar'
import { RequestBuilder } from './components/RequestBuilder'
import { ResponseViewer } from './components/ResponseViewer'
import { Modal } from './components/common'
import { ProxyPage } from './pages/ProxyPage'
import { SettingsPage } from './pages/SettingsPage'

function SaveDialog(): JSX.Element | null {
  const { saveDialogTab, tabs, tree, saveTab, closeSaveDialog, reload } = useApp()
  const [folder, setFolder] = useState('')
  const [newCol, setNewCol] = useState('')
  const tab = tabs.find((t) => t.id === saveDialogTab)
  if (!tab) return null

  const folders: { id: string; label: string }[] = []
  const walk = (nodes: typeof tree, depth: number): void =>
    nodes.forEach((n) => {
      if (n.type === 'folder') {
        folders.push({ id: n.id, label: '  '.repeat(depth) + n.name })
        walk(n.children ?? [], depth + 1)
      }
    })
  walk(tree, 0)

  const target = folder || folders[0]?.id || ''
  const submit = async (): Promise<void> => {
    let dest = target
    if (!dest || newCol.trim()) {
      dest = await api.createFolder('', newCol.trim() || 'Default')
      await reload()
    }
    await saveTab(tab.id, dest)
  }

  return (
    <Modal title="Salvar requisição" onClose={closeSaveDialog}>
      <div className="stack">
        <label>
          Nome
          <input value={tab.req.name} onChange={(e) => useApp.getState().patchReq(tab.id, { name: e.target.value })} />
        </label>
        {folders.length > 0 && (
          <label>
            Salvar em
            <select value={target} onChange={(e) => setFolder(e.target.value)}>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          {folders.length > 0 ? 'ou criar nova coleção' : 'Nome da coleção'}
          <input value={newCol} placeholder="Default" onChange={(e) => setNewCol(e.target.value)} />
        </label>
        <div className="row end">
          <button onClick={closeSaveDialog}>Cancelar</button>
          <button className="primary" onClick={submit}>Salvar</button>
        </div>
      </div>
    </Modal>
  )
}

function ClientView(): JSX.Element {
  const { tabs, activeTabId, setActive, closeTab, newTab } = useApp()
  const tab = tabs.find((t) => t.id === activeTabId)
  const [split, setSplit] = useState(50)
  const area = useRef<HTMLDivElement>(null)

  const startDrag = (e: React.MouseEvent): void => {
    e.preventDefault()
    const move = (ev: MouseEvent): void => {
      const r = area.current!.getBoundingClientRect()
      setSplit(Math.min(80, Math.max(20, ((ev.clientY - r.top) / r.height) * 100)))
    }
    const up = (): void => {
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', up)
    }
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', up)
  }

  return (
    <div className="client">
      <Sidebar />
      <main className="main">
        <div className="tabs" role="tablist">
          {tabs.map((t) => (
            <div key={t.id} role="tab" aria-selected={t.id === activeTabId} className={'tab' + (t.id === activeTabId ? ' active' : '')} onClick={() => setActive(t.id)}>
              <span className={'m m-' + t.req.method}>{t.req.method.slice(0, 4)}</span>
              <span className="label">{t.req.name || t.req.url || 'Sem título'}</span>
              {t.dirty && <span className="dot" title="Não salvo">●</span>}
              <button
                className="icon"
                aria-label="Fechar aba"
                onClick={(e) => {
                  e.stopPropagation()
                  if (!t.dirty || confirm('Fechar sem salvar as alterações?')) closeTab(t.id)
                }}
              >
                ✕
              </button>
            </div>
          ))}
          <button className="icon add" title="Nova aba" onClick={() => newTab()}>＋</button>
        </div>
        {tab ? (
          <div className="split" ref={area}>
            <div className="pane" style={{ height: `${split}%` }}>
              <RequestBuilder key={tab.id} tab={tab} />
            </div>
            <div className="gutter" onMouseDown={startDrag} />
            <div className="pane grow">
              {tab.warning && <div className="banner">{tab.warning}</div>}
              <ResponseViewer key={tab.id} tab={tab} />
            </div>
          </div>
        ) : (
          <div className="empty">
            <button className="primary" onClick={() => newTab()}>Nova requisição</button>
          </div>
        )}
      </main>
    </div>
  )
}

export default function App(): JSX.Element {
  const { ready, init, view, setView, settings, proxy, toast, chooseWorkspace } = useApp()

  useEffect(() => {
    void init()
  }, [init])

  useEffect(() => {
    const h = (e: KeyboardEvent): void => {
      if (!(e.ctrlKey || e.metaKey)) return
      const s = useApp.getState()
      if (e.key === 'Enter' && s.activeTabId) {
        e.preventDefault()
        void s.send(s.activeTabId)
      } else if (e.key.toLowerCase() === 's' && s.activeTabId) {
        e.preventDefault()
        s.requestSave(s.activeTabId)
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  if (!ready) return <div className="empty">Carregando…</div>

  if (!settings.workspace) {
    return (
      <div className="welcome">
        <h1>Rekest</h1>
        <p>Teste de APIs e interceptação HTTP, local primeiro. Escolha a pasta do workspace — tudo será salvo ali como arquivos de texto.</p>
        <button className="primary" onClick={chooseWorkspace}>Escolher pasta do workspace…</button>
        {toast && <div className={'toast' + (toast.error ? ' error' : '')}>{toast.text}</div>}
      </div>
    )
  }

  return (
    <div className="app">
      <header className="topbar">
        <b className="brand">Rekest</b>
        <nav>
          <button className={view === 'client' ? 'active' : ''} onClick={() => setView('client')}>Cliente de API</button>
          <button className={view === 'proxy' ? 'active' : ''} onClick={() => setView('proxy')}>Proxy &amp; Mock</button>
          <button className={view === 'settings' ? 'active' : ''} onClick={() => setView('settings')}>Configurações</button>
        </nav>
      </header>
      <div className="content">
        {view === 'client' && <ClientView />}
        {view === 'proxy' && <ProxyPage />}
        {view === 'settings' && <SettingsPage />}
      </div>
      <footer className="statusbar">
        <span className={'dotp ' + (proxy.running ? 'on' : '')} />
        <span>{proxy.running ? `Proxy ativo em :${proxy.port}` : 'Proxy parado'}</span>
        <span className="spacer" />
        <span title="Workspace">{settings.workspace}</span>
      </footer>
      <SaveDialog />
      {toast && <div className={'toast' + (toast.error ? ' error' : '')}>{toast.text}</div>}
    </div>
  )
}
