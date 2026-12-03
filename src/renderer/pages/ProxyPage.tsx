import { useEffect, useMemo, useState } from 'react'
import { emptyRule, METHODS, type ProxyLogEntry, type Rule } from '@shared/types'
import { useApp } from '../stores/app'
import { api } from '../api'
import { KVEditor, Modal } from '../components/common'
import { MethodSelect, methodClass } from '../components/MethodSelect'

function SetupInfo(): JSX.Element {
  const { proxy, settings } = useApp()
  const port = settings.proxyPort
  return (
    <details className="setup">
      <summary>Como apontar o sistema para o proxy</summary>
      <ol>
        <li>
          Inicie o proxy (porta <b>{port}</b>) e configure o proxy HTTP/HTTPS do sistema para <code>127.0.0.1:{port}</code>.
          <ul>
            <li>Windows: Configurações › Rede e Internet › Proxy › Configuração manual.</li>
            <li>macOS: Ajustes › Rede › Avançado › Proxies (Web e Web segura).</li>
            <li>Linux/CLI: <code>export http_proxy=http://127.0.0.1:{port} https_proxy=http://127.0.0.1:{port}</code></li>
          </ul>
        </li>
        <li>
          Para interceptar <b>HTTPS</b>, instale e confie no certificado raiz gerado localmente:
          <code className="block">{proxy.caPath || '(iniciado ao ligar o proxy)'}</code>
          <button onClick={() => api.openCa()}>Abrir pasta do certificado</button>
        </li>
        <li>O proxy escuta apenas em 127.0.0.1. O certificado é privado desta máquina — não o compartilhe.</li>
      </ol>
    </details>
  )
}

function RuleEditor({ rule, onClose }: { rule: Rule; onClose: () => void }): JSX.Element {
  const saveRule = useApp((s) => s.saveRule)
  const [r, setR] = useState<Rule>(rule)
  const p = <K extends keyof Rule>(k: K, v: Rule[K]): void => setR((x) => ({ ...x, [k]: v }))
  return (
    <Modal title={rule.id ? 'Editar regra' : 'Nova regra'} onClose={onClose} wide>
      <div className="stack">
        <label>
          Nome
          <input value={r.name} onChange={(e) => p('name', e.target.value)} />
        </label>
        <div className="row">
          <MethodSelect value={r.method} options={['ANY', ...METHODS]} onChange={(m) => p('method', m)} />
          <select value={r.matchType} onChange={(e) => p('matchType', e.target.value as Rule['matchType'])} aria-label="Tipo de correspondência">
            <option value="wildcard">Curinga (*)</option>
            <option value="regex">Regex</option>
          </select>
          <input
            className="grow"
            placeholder={r.matchType === 'wildcard' ? 'http://api.exemplo.com/users/*' : 'https?://api\\.exemplo\\.com/users/\\d+'}
            value={r.pattern}
            onChange={(e) => p('pattern', e.target.value)}
          />
        </div>
        <label>
          Ação
          <select value={r.action} onChange={(e) => p('action', e.target.value as Rule['action'])}>
            <option value="mock">Responder com Mock</option>
            <option value="redirect">Redirecionar para outra URL</option>
            <option value="file">Mapear para arquivo local</option>
          </select>
        </label>
        {r.action === 'mock' && (
          <>
            <div className="row">
              <label>
                Status
                <input type="number" min={100} max={599} value={r.status} onChange={(e) => p('status', Number(e.target.value))} />
              </label>
              <label className="grow">
                Content-Type
                <input value={r.contentType} onChange={(e) => p('contentType', e.target.value)} />
              </label>
            </div>
            <label>
              Corpo da resposta
              <textarea className="editor short" spellCheck={false} value={r.body} onChange={(e) => p('body', e.target.value)} />
            </label>
          </>
        )}
        {r.action === 'redirect' && (
          <label>
            URL de destino
            <input value={r.redirectUrl} placeholder="https://outro-host/rota" onChange={(e) => p('redirectUrl', e.target.value)} />
          </label>
        )}
        {r.action === 'file' && (
          <div className="row">
            <input className="grow" placeholder="Caminho do arquivo local" value={r.filePath} onChange={(e) => p('filePath', e.target.value)} />
            <button onClick={async () => { const f = await api.pickFile(); if (f) p('filePath', f) }}>Escolher…</button>
          </div>
        )}
        <div>
          <div className="muted small">Headers da resposta</div>
          <KVEditor rows={r.headers} onChange={(h) => p('headers', h)} keyPlaceholder="Header" />
        </div>
        <label>
          Atraso (ms)
          <input type="number" min={0} value={r.delayMs} onChange={(e) => p('delayMs', Math.max(0, Number(e.target.value)))} />
        </label>
        <div className="row end">
          <button onClick={onClose}>Cancelar</button>
          <button
            className="primary"
            disabled={!r.pattern.trim()}
            onClick={async () => {
              await saveRule(r)
              onClose()
            }}
          >
            Salvar regra
          </button>
        </div>
      </div>
    </Modal>
  )
}

function LogDetail({ e, onClose }: { e: ProxyLogEntry; onClose: () => void }): JSX.Element {
  const headers = (h?: Record<string, string | string[] | undefined>): string => Object.entries(h ?? {}).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join('\n')
  return (
    <Modal title={`${e.method} ${e.url}`} onClose={onClose} wide>
      <div className="stack">
        <div>
          {e.status ?? '—'} · {e.durationMs ?? '…'} ms · {e.size ?? 0} B {e.ruleName && <b> · Mock: {e.ruleName}</b>}
          {e.error && <span className="warn"> · {e.error}</span>}
        </div>
        <b>Request headers</b>
        <pre className="code">{headers(e.reqHeaders)}</pre>
        <b>Response headers</b>
        <pre className="code">{headers(e.resHeaders) || '—'}</pre>
      </div>
    </Modal>
  )
}

export function ProxyPage(): JSX.Element {
  const { proxy, toggleProxy, rules, saveRule, deleteRule, ruleHits, logs, clearLogs, settings, updateSettings } = useApp()
  const [editing, setEditing] = useState<Rule | null>(null)
  const [detail, setDetail] = useState<ProxyLogEntry | null>(null)
  const [filter, setFilter] = useState('')
  const uiRequest = useApp((s) => s.uiRequest)
  useEffect(() => {
    if (uiRequest?.kind !== 'newRule') return
    setEditing(emptyRule())
    useApp.setState({ uiRequest: null })
  }, [uiRequest])
  const shown = useMemo(() => logs.filter((l) => !filter || l.url.toLowerCase().includes(filter.toLowerCase())), [logs, filter])

  return (
    <div className="proxy-page">
      <div className="proxy-top">
        <button className={proxy.running ? 'danger' : 'primary'} onClick={toggleProxy}>
          {proxy.running ? '■ Parar proxy' : '▶ Iniciar proxy'}
        </button>
        <label className="inline">
          Porta
          <input type="number" min={1} max={65535} disabled={proxy.running} value={settings.proxyPort} onChange={(e) => updateSettings({ proxyPort: Number(e.target.value) })} />
        </label>
        <span className={'pill ' + (proxy.running ? 'on' : '')}>{proxy.running ? `Escutando em 127.0.0.1:${proxy.port}` : 'Parado'}</span>
        {proxy.error && <span className="warn">{proxy.error}</span>}
      </div>
      <SetupInfo />

      <div className="proxy-cols">
        <section className="panel">
          <div className="panel-head">
            <b>Regras de Mock</b>
            <button className="primary" onClick={() => setEditing(emptyRule())}>+ Nova regra</button>
          </div>
          <div className="panel-body">
            {rules.length === 0 && <div className="muted pad">Nenhuma regra. Crie uma para mockar uma URL.</div>}
            {rules.map((r) => {
              const hits = ruleHits[r.id] ?? 0
              return (
                <div key={r.id} className={'rule' + (hits ? ' hit' : '') + (r.enabled ? '' : ' off')}>
                  <label className="switch" title={r.enabled ? 'Ativa' : 'Desativada'}>
                    <input type="checkbox" checked={r.enabled} onChange={(e) => saveRule({ ...r, enabled: e.target.checked })} />
                    <span />
                  </label>
                  <div className="rule-main" onClick={() => setEditing(r)}>
                    <div><b>{r.name}</b> {hits > 0 && <span className="badge hit">acionada ×{hits}</span>}</div>
                    <div className="muted small">
                      {r.method} {r.pattern} → {r.action === 'mock' ? `Mock ${r.status}` : r.action === 'redirect' ? `Redireciona` : 'Arquivo local'}
                      {r.delayMs > 0 && ` · ${r.delayMs}ms`}
                    </div>
                  </div>
                  <button className="icon" title="Excluir" onClick={() => confirm(`Excluir regra "${r.name}"?`) && deleteRule(r.id)}>🗑</button>
                </div>
              )
            })}
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <b>Tráfego interceptado ({logs.length})</b>
            <span className="row">
              <input placeholder="Filtrar URL" value={filter} onChange={(e) => setFilter(e.target.value)} />
              <button onClick={clearLogs}>Limpar</button>
            </span>
          </div>
          <div className="panel-body">
            {shown.length === 0 && <div className="muted pad">{proxy.running ? 'Aguardando requisições…' : 'Inicie o proxy e navegue pelo sistema/navegador configurado.'}</div>}
            <table className="table log">
              <tbody>
                {shown.map((l) => (
                  <tr key={l.id} className={l.ruleId ? 'mocked' : ''} onClick={() => setDetail(l)}>
                    <td className={methodClass(l.method)}>{l.method}</td>
                    <td className="url-cell" title={l.url}>{l.url}</td>
                    <td className={'st ' + (l.error ? 's5' : (l.status ?? 0) >= 400 ? 's4' : 's2')}>{l.error ? 'ERR' : l.status ?? '…'}</td>
                    <td>{l.durationMs ?? ''}{l.durationMs != null && ' ms'}</td>
                    <td>{l.ruleName && <span className="badge hit">Mock</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      {editing && <RuleEditor rule={editing} onClose={() => setEditing(null)} />}
      {detail && <LogDetail e={detail} onClose={() => setDetail(null)} />}
    </div>
  )
}
