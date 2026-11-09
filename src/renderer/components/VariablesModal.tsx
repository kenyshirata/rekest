import { useEffect, useState } from 'react'
import type { VarEntry } from '@shared/types'
import { useApp } from '../stores/app'
import { api } from '../api'
import { Modal, PromptModal, VarEditor } from './common'

type Sel = { kind: 'global' } | { kind: 'env'; name: string } | { kind: 'col'; id: string }

const same = (a: Sel, b: Sel): boolean =>
  a.kind === b.kind && (a.kind === 'global' || (a.kind === 'env' && b.kind === 'env' && a.name === b.name) || (a.kind === 'col' && b.kind === 'col' && a.id === b.id))

export function VariablesModal({ onClose }: { onClose: () => void }): JSX.Element {
  const { envs, globals, tree, reload, notify } = useApp()
  const [sel, setSel] = useState<Sel>({ kind: 'global' })
  const [draft, setDraft] = useState<VarEntry[]>([])
  const [envName, setEnvName] = useState('')
  const [newEnv, setNewEnv] = useState(false)
  const [sec, setSec] = useState({ hasMaster: false, unlocked: false })
  const [pw, setPw] = useState('')

  useEffect(() => {
    void api.secretsStatus().then(setSec)
  }, [])

  // carrega o rascunho quando troca a seleção ou o store é recarregado
  useEffect(() => {
    if (sel.kind === 'global') setDraft(structuredClone(globals))
    else if (sel.kind === 'env') {
      const e = envs.find((x) => x.name === sel.name)
      setDraft(structuredClone(e?.variables ?? []))
      setEnvName(sel.name)
    } else setDraft(structuredClone(tree.find((c) => c.id === sel.id)?.variables ?? []))
  }, [sel, envs, globals, tree])

  const save = async (): Promise<void> => {
    try {
      if (sel.kind === 'global') await api.saveGlobals(draft)
      else if (sel.kind === 'env') {
        const name = envName.trim() || sel.name
        await api.saveEnv({ name, variables: draft }, sel.name)
        if (name !== sel.name) {
          if (useApp.getState().settings.activeEnv === sel.name) await useApp.getState().setActiveEnv(name)
          setSel({ kind: 'env', name })
        }
      } else await api.setCollectionVars(sel.id, draft)
      await reload()
      notify('Variáveis salvas')
    } catch (e) {
      notify((e as Error).message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), true)
    }
  }

  const unlock = async (): Promise<void> => {
    const r = await api.unlock(pw)
    if (!r.ok) return notify('Senha mestra incorreta', true)
    setPw('')
    setSec(await api.secretsStatus())
    await reload()
  }

  const locked = draft.some((v) => v.locked)

  return (
    <Modal title="Variáveis" onClose={onClose} wide>
      <div className="vars-layout">
        <nav className="vars-nav">
          <div className="muted small">Prioridade: ambiente › coleção › global</div>
          <button className={'nav-item' + (same(sel, { kind: 'global' }) ? ' active' : '')} onClick={() => setSel({ kind: 'global' })}>
            🌐 Globais
          </button>
          <div className="muted small">Ambientes</div>
          {envs.map((e) => (
            <button key={e.name} className={'nav-item' + (same(sel, { kind: 'env', name: e.name }) ? ' active' : '')} onClick={() => setSel({ kind: 'env', name: e.name })}>
              {e.name}
            </button>
          ))}
          <button className="link" onClick={() => setNewEnv(true)}>+ Novo ambiente</button>
          <div className="muted small">Coleções</div>
          {tree.map((c) => (
            <button key={c.id} className={'nav-item' + (same(sel, { kind: 'col', id: c.id }) ? ' active' : '')} onClick={() => setSel({ kind: 'col', id: c.id })}>
              {c.name}
            </button>
          ))}
        </nav>
        <div className="vars-main">
          {sel.kind === 'env' && (
            <label>
              Nome do ambiente
              <input value={envName} onChange={(e) => setEnvName(e.target.value)} />
            </label>
          )}
          <VarEditor rows={draft} onChange={setDraft} />
          <small className="muted">
            Use <code>{'{{nome}}'}</code> na URL, headers e corpo. Um valor pode referenciar outras variáveis.
          </small>
          {(locked || (!sec.unlocked && draft.some((v) => v.secret))) && (
            <div className="row">
              <input type="password" placeholder={sec.hasMaster ? 'Senha mestra' : 'Defina a senha mestra'} value={pw} onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && unlock()} />
              <button onClick={unlock}>{sec.hasMaster ? 'Desbloquear' : 'Definir senha'}</button>
            </div>
          )}
          {!sec.unlocked && !locked && draft.every((v) => !v.secret) && (
            <small className="muted">Marque “Secreto” para criptografar um valor (AES-256-GCM). A senha mestra será pedida.</small>
          )}
          <div className="row end">
            {sel.kind === 'env' && (
              <button
                className="danger"
                onClick={async () => {
                  if (!confirm(`Excluir ambiente "${sel.name}"?`)) return
                  await api.deleteEnv(sel.name)
                  if (useApp.getState().settings.activeEnv === sel.name) await useApp.getState().setActiveEnv(null)
                  setSel({ kind: 'global' })
                  await reload()
                }}
              >
                Excluir ambiente
              </button>
            )}
            <button className="primary" onClick={save}>
              Salvar
            </button>
          </div>
        </div>
      </div>
      {newEnv && (
        <PromptModal
          title="Novo ambiente"
          label="Nome (ex.: dev, staging, prod)"
          onClose={() => setNewEnv(false)}
          onSubmit={async (name) => {
            setNewEnv(false)
            await api.saveEnv({ name: name.trim(), variables: [{ key: 'base_url', value: '', enabled: true }] })
            await reload()
            setSel({ kind: 'env', name: name.trim() })
          }}
        />
      )}
    </Modal>
  )
}
