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

/**
 * Separa a query string de uma URL em parâmetros (inverso de appendQuery).
 * `{{variáveis}}` são preservadas; `+` vira espaço; o fragmento `#...` fica na URL.
 */
export function splitQuery(url: string): { url: string; params: { key: string; value: string; enabled: boolean }[] } {
  const hashAt = url.indexOf('#')
  const base = hashAt >= 0 ? url.slice(0, hashAt) : url
  const hash = hashAt >= 0 ? url.slice(hashAt) : ''
  const q = base.indexOf('?')
  if (q < 0) return { url, params: [] }
  const decode = (t: string): string => {
    try {
      return decodeURIComponent(t.replace(/\+/g, ' '))
    } catch {
      return t
    }
  }
  const params = base
    .slice(q + 1)
    .split('&')
    .filter((p) => p !== '')
    .map((p) => {
      const eq = p.indexOf('=')
      return { key: decode(eq < 0 ? p : p.slice(0, eq)), value: eq < 0 ? '' : decode(p.slice(eq + 1)), enabled: true }
    })
  return { url: base.slice(0, q) + hash, params }
}

type Param = { key: string; value: string; enabled: boolean }

/** Codifica só o que quebraria a query (mantém `{{variáveis}}`, acentos e espaços legíveis). */
const qEnc = (t: string, isKey = false): string => {
  const s = t.replace(/%/g, '%25').replace(/&/g, '%26').replace(/#/g, '%23').replace(/\+/g, '%2B')
  return isKey ? s.replace(/=/g, '%3D') : s
}
const filled = (p: { key: string; value: string }): boolean => p.key !== '' || p.value !== ''

/** Reescreve a query da URL a partir dos parâmetros ativos (tabela → URL). */
export function urlWithParams(url: string, params: Param[]): string {
  const { url: base } = splitQuery(url)
  const hashAt = base.indexOf('#')
  const path = hashAt >= 0 ? base.slice(0, hashAt) : base
  const hash = hashAt >= 0 ? base.slice(hashAt) : ''
  const qs = params.filter((p) => p.enabled && filled(p)).map((p) => (p.value === '' ? qEnc(p.key, true) : `${qEnc(p.key, true)}=${qEnc(p.value)}`))
  return path + (qs.length ? '?' + qs.join('&') : '') + hash
}

/**
 * Atualiza a tabela a partir da query da URL (URL → tabela). Os parâmetros ativos são
 * substituídos, na ordem, pelos da URL; desativados e linhas em branco ficam onde estão.
 */
export function paramsFromUrl<T extends Param>(url: string, params: T[]): T[] {
  const parsed = splitQuery(url).params
  const out: T[] = []
  let k = 0
  for (const p of params) {
    if (p.enabled && filled(p)) {
      if (k < parsed.length) out.push({ ...p, ...parsed[k++] })
    } else out.push(p)
  }
  for (; k < parsed.length; k++) out.push(parsed[k] as T)
  return out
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

  const split = splitQuery(req.url.trim())
  const params = req.params.some(filled) ? on(req.params) : split.params
  let url = r(split.url)
  if (url && !/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) url = 'http://' + url
  url = appendQuery(url, params.filter(filled).map((p) => ({ key: r(p.key), value: r(p.value) })))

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
