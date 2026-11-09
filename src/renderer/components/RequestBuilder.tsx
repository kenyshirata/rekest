import { useMemo, useState } from 'react'
import { METHODS, type BodyType, type KV, type Method } from '@shared/types'
import { buildPayload } from '@shared/payload'
import { hasVars } from '@shared/vars'
import { useApp, type Tab } from '../stores/app'
import { KVEditor } from './common'

type Section = 'params' | 'headers' | 'body' | 'auth'

const BODY_TYPES: { v: BodyType; label: string }[] = [
  { v: 'none', label: 'Nenhum' },
  { v: 'json', label: 'JSON' },
  { v: 'xml', label: 'XML' },
  { v: 'text', label: 'Texto' },
  { v: 'form-data', label: 'form-data' },
  { v: 'urlencoded', label: 'x-www-form-urlencoded' }
]

export function RequestBuilder({ tab }: { tab: Tab }): JSX.Element {
  const { patchReq, send, requestSave, scopesFor, settings, envs, globals, tree } = useApp()
  const [section, setSection] = useState<Section>('params')
  const r = tab.req

  // recalculado quando ambiente/variáveis mudam
  const built = useMemo(
    () => buildPayload(r, scopesFor(tab.nodeId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [r, tab.nodeId, settings.activeEnv, envs, globals, tree]
  )
  const showPreview = hasVars(r.url) || r.params.length > 0

  const count = (a: KV[]): number => a.filter((x) => x.enabled && x.key).length
  const tabBtn = (id: Section, label: string, n?: number): JSX.Element => (
    <button className={'subtab' + (section === id ? ' active' : '')} onClick={() => setSection(id)}>
      {label}
      {n ? <span className="badge">{n}</span> : null}
    </button>
  )

  return (
    <div className="builder">
      <div className="urlbar">
        <select className={'method m-' + r.method} value={r.method} onChange={(e) => patchReq(tab.id, { method: e.target.value as Method })} aria-label="Método">
          {METHODS.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <input
          className="url"
          placeholder="https://api.exemplo.com/recurso  ou  {{base_url}}/recurso"
          value={r.url}
          spellCheck={false}
          onChange={(e) => patchReq(tab.id, { url: e.target.value })}
        />
        <button className="primary" disabled={tab.sending} onClick={() => send(tab.id)} title="Ctrl/Cmd + Enter">
          {tab.sending ? 'Enviando…' : 'Enviar'}
        </button>
        <button onClick={() => requestSave(tab.id)} title="Ctrl/Cmd + S">
          Salvar
        </button>
      </div>
      {showPreview && (
        <div className="preview" title="URL final após resolver variáveis">
          → {built.payload.url}
          {built.unresolved.length > 0 && <span className="warn"> · não resolvida: {built.unresolved.join(', ')}</span>}
        </div>
      )}

      <div className="subtabs">
        {tabBtn('params', 'Parâmetros', count(r.params))}
        {tabBtn('headers', 'Headers', count(r.headers))}
        {tabBtn('body', 'Corpo', r.body.type === 'none' ? 0 : 1)}
        {tabBtn('auth', 'Auth', r.auth.type === 'none' ? 0 : 1)}
      </div>

      <div className="section">
        {section === 'params' && <KVEditor rows={r.params} onChange={(params) => patchReq(tab.id, { params })} />}
        {section === 'headers' && <KVEditor rows={r.headers} onChange={(headers) => patchReq(tab.id, { headers })} />}
        {section === 'body' && (
          <div className="stack">
            <div className="row wrap">
              {BODY_TYPES.map((b) => (
                <label key={b.v} className="radio">
                  <input type="radio" name={'bt' + tab.id} checked={r.body.type === b.v} onChange={() => patchReq(tab.id, { body: { ...r.body, type: b.v } })} />
                  {b.label}
                </label>
              ))}
            </div>
            {(r.body.type === 'json' || r.body.type === 'xml' || r.body.type === 'text') && (
              <textarea
                className="editor"
                spellCheck={false}
                placeholder={r.body.type === 'json' ? '{ "chave": "{{valor}}" }' : ''}
                value={r.body.raw}
                onChange={(e) => patchReq(tab.id, { body: { ...r.body, raw: e.target.value } })}
              />
            )}
            {(r.body.type === 'form-data' || r.body.type === 'urlencoded') && (
              <KVEditor rows={r.body.form} onChange={(form) => patchReq(tab.id, { body: { ...r.body, form } })} />
            )}
          </div>
        )}
        {section === 'auth' && (
          <div className="stack">
            <label>
              Tipo
              <select value={r.auth.type} onChange={(e) => patchReq(tab.id, { auth: { ...r.auth, type: e.target.value as typeof r.auth.type } })}>
                <option value="none">Nenhuma</option>
                <option value="bearer">Bearer Token</option>
                <option value="basic">Basic Auth</option>
              </select>
            </label>
            {r.auth.type === 'bearer' && (
              <label>
                Token
                <input value={r.auth.token} placeholder="{{token}}" onChange={(e) => patchReq(tab.id, { auth: { ...r.auth, token: e.target.value } })} />
              </label>
            )}
            {r.auth.type === 'basic' && (
              <>
                <label>
                  Usuário
                  <input value={r.auth.username} onChange={(e) => patchReq(tab.id, { auth: { ...r.auth, username: e.target.value } })} />
                </label>
                <label>
                  Senha
                  <input type="password" value={r.auth.password} onChange={(e) => patchReq(tab.id, { auth: { ...r.auth, password: e.target.value } })} />
                </label>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
