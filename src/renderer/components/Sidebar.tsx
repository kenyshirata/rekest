import { useEffect, useState } from 'react'
import type { TreeNode } from '@shared/types'
import { emptyRequest } from '@shared/types'
import { useApp } from '../stores/app'
import { methodClass, methodShort } from './MethodSelect'
import { api } from '../api'
import { PasswordModal, PromptModal } from './common'
import { VariablesModal } from './VariablesModal'

type Prompt = { kind: 'folder' | 'rename' | 'request'; node?: TreeNode } | null

export function Sidebar(): JSX.Element {
  const { tree, envs, settings, setActiveEnv, openNode, reload, notify, history, newTab, clearHistory, tabs } = useApp()
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [prompt, setPrompt] = useState<Prompt>(null)
  const [vars, setVars] = useState(false)
  const uiRequest = useApp((s) => s.uiRequest)
  const [dragOver, setDragOver] = useState<string | null>(null)
  const [showHistory, setShowHistory] = useState(false)
  const [share, setShare] = useState<{ kind: 'export'; node: TreeNode } | { kind: 'import' } | null>(null)

  // diálogos pedidos pelos menus da barra de título
  useEffect(() => {
    if (!uiRequest) return
    if (uiRequest.kind === 'newCollection') setPrompt({ kind: 'folder' })
    else if (uiRequest.kind === 'importShare') setShare({ kind: 'import' })
    else if (uiRequest.kind === 'vars') setVars(true)
    else return
    useApp.setState({ uiRequest: null })
  }, [uiRequest])

  const run = async (fn: () => Promise<unknown>): Promise<void> => {
    try {
      await fn()
      await reload()
    } catch (e) {
      notify((e as Error).message, true)
    }
  }

  const onDrop = (target: TreeNode, e: React.DragEvent): void => {
    e.preventDefault()
    e.stopPropagation()
    setDragOver(null)
    const id = e.dataTransfer.getData('text/rekest-node')
    if (!id || id === target.id) return
    void run(async () => {
      const newId = await api.moveNode(id, target.id)
      // abas abertas apontam para o novo caminho
      useApp.setState((s) => ({
        tabs: s.tabs.map((t) => (t.nodeId && (t.nodeId === id || t.nodeId.startsWith(id + '/')) ? { ...t, nodeId: newId + t.nodeId.slice(id.length) } : t))
      }))
      setOpen((o) => ({ ...o, [target.id]: true }))
    })
  }

  const renderNode = (n: TreeNode, depth: number): JSX.Element => {
    const isFolder = n.type === 'folder'
    const expanded = open[n.id] ?? depth === 0
    return (
      <div key={n.id}>
        <div
          className={'node' + (dragOver === n.id ? ' dragover' : '') + (!isFolder && tabs.some((t) => t.nodeId === n.id) ? ' opened' : '')}
          style={{ paddingLeft: 8 + depth * 14 }}
          draggable
          onDragStart={(e) => e.dataTransfer.setData('text/rekest-node', n.id)}
          onDragOver={(e) => {
            if (isFolder) {
              e.preventDefault()
              setDragOver(n.id)
            }
          }}
          onDragLeave={() => setDragOver(null)}
          onDrop={(e) => isFolder && onDrop(n, e)}
          onClick={() => (isFolder ? setOpen((o) => ({ ...o, [n.id]: !expanded })) : openNode(n))}
        >
          {isFolder ? <span className="caret">{expanded ? '▾' : '▸'}</span> : <span className={methodClass(n.request?.method ?? 'GET')}>{methodShort(n.request?.method ?? 'GET')}</span>}
          <span className="label">{n.name}</span>
          <span className="actions" onClick={(e) => e.stopPropagation()}>
            {isFolder && (
              <>
                <button className="icon" title="Nova requisição aqui" onClick={() => setPrompt({ kind: 'request', node: n })}>＋</button>
                <button className="icon" title="Nova subpasta" onClick={() => setPrompt({ kind: 'folder', node: n })}>📁</button>
              </>
            )}
            <button className="icon" title="Renomear" onClick={() => setPrompt({ kind: 'rename', node: n })}>✎</button>
            {depth === 0 && (
              <button
                className="icon"
                title="Exportar (Postman v2.1)"
                onClick={() => run(async () => { const p = await api.exportCollection(n.id); if (p) notify('Exportada: ' + p) })}
              >
                ⤓
              </button>
            )}
            {depth === 0 && (
              <button className="icon" title="Compartilhar com senha (.rekest criptografado)" onClick={() => setShare({ kind: 'export', node: n })}>
                🔐
              </button>
            )}
            <button
              className="icon"
              title="Excluir"
              onClick={() => {
                if (confirm(`Excluir "${n.name}"?`)) void run(() => api.deleteNode(n.id))
              }}
            >
              🗑
            </button>
          </span>
        </div>
        {isFolder && expanded && n.children?.map((c) => renderNode(c, depth + 1))}
      </div>
    )
  }

  return (
    <aside className="sidebar">
      <div className="env-select">
        <select value={settings.activeEnv ?? ''} onChange={(e) => setActiveEnv(e.target.value || null)} aria-label="Ambiente">
          <option value="">Sem ambiente</option>
          {envs.map((e) => (
            <option key={e.name}>{e.name}</option>
          ))}
        </select>
        <button title="Gerenciar variáveis" onClick={() => setVars(true)}>
          Variáveis
        </button>
      </div>
      <div className="side-head">
        <b>{showHistory ? 'Histórico' : 'Coleções'}</b>
        <span>
          <button className="icon" title={showHistory ? 'Ver coleções' : 'Ver histórico'} onClick={() => setShowHistory(!showHistory)}>🕘</button>
          <button className="icon" title="Nova coleção" onClick={() => setPrompt({ kind: 'folder' })}>＋</button>
          <button className="icon" title="Importar coleção compartilhada (.rekest)" onClick={() => setShare({ kind: 'import' })}>🔓</button>
          <button className="icon" title="Importar coleção Postman" onClick={() => run(() => api.importCollection())}>⤒</button>
        </span>
      </div>
      <div className="tree" onDragOver={(e) => e.preventDefault()}>
        {showHistory ? (
          <>
            {history.length === 0 && <div className="muted pad">Sem histórico ainda.</div>}
            {history.map((h) => (
              <div key={h.id} className="node" onClick={() => newTab(structuredClone(h.request))} title={h.url}>
                <span className={methodClass(h.method)}>{methodShort(h.method)}</span>
                <span className="label">{h.url.replace(/^https?:\/\//, '')}</span>
                <span className={'hs ' + (h.status >= 400 ? 's4' : 's2')}>{h.status}</span>
              </div>
            ))}
            {history.length > 0 && <button className="link pad" onClick={clearHistory}>Limpar histórico</button>}
          </>
        ) : (
          <>
            {tree.length === 0 && <div className="muted pad">Nenhuma coleção. Crie uma com ＋ ou importe do Postman.</div>}
            {tree.map((n) => renderNode(n, 0))}
          </>
        )}
      </div>

      {prompt && (
        <PromptModal
          title={prompt.kind === 'rename' ? 'Renomear' : prompt.kind === 'request' ? 'Nova requisição' : prompt.node ? 'Nova pasta' : 'Nova coleção'}
          label="Nome"
          initial={prompt.kind === 'rename' ? prompt.node!.name : ''}
          onClose={() => setPrompt(null)}
          onSubmit={(name) => {
            const p = prompt
            setPrompt(null)
            void run(async () => {
              if (p.kind === 'rename') {
                const newId = await api.renameNode(p.node!.id, name)
                useApp.setState((s) => ({
                  tabs: s.tabs.map((t) => {
                    if (!t.nodeId) return t
                    if (t.nodeId === p.node!.id) return { ...t, nodeId: newId, req: { ...t.req, name } }
                    if (t.nodeId.startsWith(p.node!.id + '/')) return { ...t, nodeId: newId + t.nodeId.slice(p.node!.id.length) }
                    return t
                  })
                }))
              } else if (p.kind === 'request') {
                const id = await api.createRequest(p.node!.id, { ...emptyRequest(), name })
                setOpen((o) => ({ ...o, [p.node!.id]: true }))
                newTab({ ...emptyRequest(), name }, id)
              } else {
                await api.createFolder(p.node?.id ?? '', name)
                if (p.node) setOpen((o) => ({ ...o, [p.node!.id]: true }))
              }
            })
          }}
        />
      )}
      {share && (
        <PasswordModal
          title={share.kind === 'export' ? `Compartilhar "${share.node.name}"` : 'Importar coleção compartilhada'}
          hint={
            share.kind === 'export'
              ? 'O arquivo .rekest é criptografado (AES-256-GCM, chave derivada por scrypt). Envie a senha por outro canal. Valores de variáveis secretas não são incluídos.'
              : 'Informe a senha; em seguida escolha o arquivo .rekest.'
          }
          confirm={share.kind === 'export'}
          onClose={() => setShare(null)}
          onSubmit={(pw) => {
            const s = share
            setShare(null)
            void run(async () => {
              if (s.kind === 'export') {
                const p = await api.shareExport(s.node.id, pw)
                if (p) notify('Coleção criptografada salva em ' + p)
              } else {
                const id = await api.shareImport(pw)
                if (id) notify('Coleção importada')
              }
            })
          }}
        />
      )}
      {vars && <VariablesModal onClose={() => setVars(false)} />}
    </aside>
  )
}
