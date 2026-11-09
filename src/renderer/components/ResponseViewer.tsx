import { useMemo, useState } from 'react'
import { Code, detectLang, prettify } from './highlight'
import type { Tab } from '../stores/app'

const fmtSize = (n: number): string => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(2)} MB`)

type View = 'pretty' | 'raw' | 'headers'

export function ResponseViewer({ tab }: { tab: Tab }): JSX.Element {
  const [view, setView] = useState<View>('pretty')
  const res = tab.response

  const parsed = useMemo(() => {
    if (!res) return null
    const ct = res.headers.find((h) => h.key.toLowerCase() === 'content-type')?.value
    const lang = detectLang(ct, res.body)
    return { lang, pretty: prettify(res.body, lang) }
  }, [res])

  if (tab.sending) return <div className="empty">Enviando…</div>
  if (!res) return <div className="empty">Envie uma requisição (Ctrl/Cmd + Enter) para ver a resposta.</div>
  if (!res.ok) return <div className="resp-error"><b>Falha na requisição</b><p>{res.error}</p><small>{res.timeMs} ms</small></div>

  const cls = res.status >= 500 ? 's5' : res.status >= 400 ? 's4' : res.status >= 300 ? 's3' : 's2'
  return (
    <div className="response">
      <div className="resp-bar">
        <span className={'status ' + cls}>
          {res.status} {res.statusText}
        </span>
        <span>{res.timeMs} ms</span>
        <span>{fmtSize(res.size)}</span>
        <span className="spacer" />
        {(['pretty', 'raw', 'headers'] as View[]).map((v) => (
          <button key={v} className={'subtab' + (view === v ? ' active' : '')} onClick={() => setView(v)}>
            {v === 'pretty' ? 'Formatado' : v === 'raw' ? 'Bruto' : `Headers (${res.headers.length})`}
          </button>
        ))}
      </div>
      <div className="resp-body">
        {view === 'pretty' && (res.body ? <Code text={parsed!.pretty} lang={parsed!.lang} /> : <div className="empty">Corpo vazio</div>)}
        {view === 'raw' && <pre className="code">{res.body}</pre>}
        {view === 'headers' && (
          <table className="table">
            <tbody>
              {res.headers.map((h, i) => (
                <tr key={i}>
                  <td className="hk">{h.key}</td>
                  <td>{h.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
