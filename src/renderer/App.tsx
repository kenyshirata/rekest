import { useEffect, useRef, useState } from 'react'
import { useApp } from './stores/app'
import { api } from './api'
import { Sidebar } from './components/Sidebar'
import { RequestBuilder } from './components/RequestBuilder'
import { ResponseViewer } from './components/ResponseViewer'
import { Modal } from './components/common'
import { methodClass, methodShort } from './components/MethodSelect'
import { ActivityBar, TitleBar } from './components/TitleBar'
import { handleShortcut } from './commands'
import { APP_ICON_SVG } from './icons'
import { REPO } from '@shared/types'
import { ProxyPage } from './pages/ProxyPage'
import { SettingsModal } from './pages/SettingsModal'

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

function ClientView({ sidebar }: { sidebar: boolean }): JSX.Element {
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
      {sidebar && <Sidebar />}
      <main className="main">
        <div className="tabs" role="tablist">
          {tabs.map((t) => (
            <div key={t.id} role="tab" aria-selected={t.id === activeTabId} className={'tab' + (t.id === activeTabId ? ' active' : '')} onClick={() => setActive(t.id)}>
              <span className={methodClass(t.req.method)}>{methodShort(t.req.method)}</span>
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

function AboutModal(): JSX.Element | null {
  const { about, setAbout, info } = useApp()
  if (!about) return null
  const close = (): void => setAbout(false)
  const link = (key: Parameters<typeof api.openLink>[0], text: string): JSX.Element => (
    <a href="#" onClick={(e) => { e.preventDefault(); void api.openLink(key) }}>{text}</a>
  )
  return (
    <Modal title="Sobre o Rekest" onClose={close} className="about-modal">
      <div className="about">
        <span className="about-icon" dangerouslySetInnerHTML={{ __html: APP_ICON_SVG }} />
        <div className="about-body">
          <h2>
            Rekest <span className="about-version">{info?.version}</span>
          </h2>
          <p className="muted">Teste de APIs e interceptação HTTP, local primeiro</p>
          <dl className="about-info">
            <dt>Desenvolvido por</dt>
            <dd>Keny Shirata Jolondek</dd>
            <dt>GitHub</dt>
            <dd>{link('profile', '@' + REPO.owner)}</dd>
            <dt>Código-fonte</dt>
            <dd>{link('repo', `github.com/${REPO.owner}/${REPO.name}`)}</dd>
            <dt>Feedback</dt>
            <dd>{link('issues', 'Relatar um problema ou sugerir uma ideia')}</dd>
            <dt>Licença</dt>
            <dd>MIT</dd>
          </dl>
        </div>
      </div>
      <div className="row end">
        <button className="primary" autoFocus onClick={close}>Fechar</button>
      </div>
    </Modal>
  )
}

export default function App(): JSX.Element {
  const { ready, init, view, settings, proxy, toast, chooseWorkspace, sidebarVisible, update } = useApp()

  useEffect(() => {
    void init()
  }, [init])

  useEffect(() => {
    const h = (e: KeyboardEvent): void => void handleShortcut(e)
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  const body = !ready ? (
    <div className="empty">Carregando…</div>
  ) : !settings.workspace ? (
    <div className="welcome">
      <span className="about-icon" dangerouslySetInnerHTML={{ __html: APP_ICON_SVG }} />
      <h1>Rekest</h1>
      <p>Teste de APIs e interceptação HTTP, local primeiro. Escolha a pasta do workspace — tudo será salvo ali como arquivos de texto.</p>
      <button className="primary" onClick={chooseWorkspace}>Escolher pasta do workspace…</button>
    </div>
  ) : (
    <>
      <div className="content">
        <ActivityBar />
        {view === 'client' && <ClientView sidebar={sidebarVisible} />}
        {view === 'proxy' && <ProxyPage />}
      </div>
      <footer className="statusbar">
        <span className={'dotp ' + (proxy.running ? 'on' : '')} />
        <span>{proxy.running ? `Proxy ativo em 127.0.0.1:${proxy.port}` : 'Proxy parado'}</span>
        {update.state === 'downloaded' && (
          <button className="link status-link" onClick={() => api.installUpdate()}>
            Atualização {update.version} pronta · reiniciar
          </button>
        )}
        {update.state === 'available' && (
          <button className="link status-link" onClick={() => useApp.getState().openSettings('updates')}>
            Nova versão {update.version} disponível
          </button>
        )}
        <span className="spacer" />
        <span title="Workspace">{settings.workspace}</span>
      </footer>
      <SaveDialog />
    </>
  )

  return (
    <div className="app">
      <TitleBar />
      {body}
      <SettingsModal />
      <AboutModal />
      {toast && <div className={'toast' + (toast.error ? ' error' : '')}>{toast.text}</div>}
    </div>
  )
}
