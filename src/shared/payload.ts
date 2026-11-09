import type { RequestModel, SendPayload } from './types'
import { resolveText, type Scope } from './vars'

const b64 = (s: string): string => btoa(Array.from(new TextEncoder().encode(s), (b) => String.fromCharCode(b)).join(''))

export interface BuiltPayload {
  payload: SendPayload
  unresolved: string[]
}

/** Acrescenta os parâmetros (codificados) à URL, respeitando uma query já existente. */
export function appendQuery(url: string, params: { key: string; value: string }[]): string {
  const q = params.filter((p) => p.key).map((p) => `${encodeURIComponent(p.key)}=${encodeURIComponent(p.value)}`)
  if (!q.length) return url
  const hashAt = url.indexOf('#')
  const base = hashAt >= 0 ? url.slice(0, hashAt) : url
  const hash = hashAt >= 0 ? url.slice(hashAt) : ''
  const sep = base.includes('?') ? (/[?&]$/.test(base) ? '' : '&') : '?'
  return base + sep + q.join('&') + hash
}

/** Resolve variáveis em URL/headers/body/auth e monta a requisição final. */
export function buildPayload(req: RequestModel, scopes: Scope[]): BuiltPayload {
  const unresolved = new Set<string>()
  const r = (t: string): string => {
    const out = resolveText(t, scopes)
    out.unresolved.forEach((u) => unresolved.add(u))
    return out.text
  }
  const on = <T extends { enabled: boolean }>(a: T[]): T[] => a.filter((x) => x.enabled)

  let url = r(req.url.trim())
  if (url && !/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) url = 'http://' + url
  url = appendQuery(url, on(req.params).map((p) => ({ key: r(p.key), value: r(p.value) })))

  const headers = on(req.headers).map((h) => ({ key: r(h.key), value: r(h.value) }))
  const has = (n: string): boolean => headers.some((h) => h.key.toLowerCase() === n)
  if (req.auth.type === 'bearer' && req.auth.token && !has('authorization')) {
    headers.push({ key: 'Authorization', value: `Bearer ${r(req.auth.token)}` })
  } else if (req.auth.type === 'basic' && !has('authorization')) {
    const cred = b64(`${r(req.auth.username)}:${r(req.auth.password)}`)
    headers.push({ key: 'Authorization', value: `Basic ${cred}` })
  }

  return {
    payload: {
      method: req.method,
      url,
      headers,
      bodyType: req.body.type,
      body: r(req.body.raw),
      form: on(req.body.form).map((f) => ({ key: r(f.key), value: r(f.value) }))
    },
    unresolved: [...unresolved]
  }
}
