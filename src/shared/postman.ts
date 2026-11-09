import type { BodyType, KV, Method, RequestModel, VarEntry } from './types'
import { emptyRequest, METHODS } from './types'

export type ImportNode =
  | { type: 'folder'; name: string; children: ImportNode[] }
  | { type: 'request'; request: RequestModel }

export interface ImportedCollection {
  name: string
  variables: VarEntry[]
  children: ImportNode[]
}

/* eslint-disable @typescript-eslint/no-explicit-any */
const toKV = (arr: any): KV[] =>
  Array.isArray(arr) ? arr.map((h: any) => ({ key: String(h.key ?? ''), value: String(h.value ?? ''), enabled: !h.disabled })) : []

function guessType(raw: string): BodyType {
  const t = raw.trim()
  if (t.startsWith('{') || t.startsWith('[')) return 'json'
  if (t.startsWith('<')) return 'xml'
  return 'text'
}

function convertRequest(item: any): RequestModel {
  const r = item.request ?? {}
  const req = emptyRequest()
  req.name = String(item.name ?? 'Requisição')
  const m = String(r.method ?? 'GET').toUpperCase()
  req.method = (METHODS as string[]).includes(m) ? (m as Method) : 'GET'
  if (typeof r.url === 'string') req.url = r.url
  else if (r.url) {
    const raw: string = r.url.raw ?? ''
    req.url = raw.split('?')[0]
    req.params = toKV(r.url.query)
  }
  req.headers = toKV(r.header)
  const b = r.body
  if (b) {
    if (b.mode === 'raw') {
      const lang = b.options?.raw?.language
      req.body.raw = String(b.raw ?? '')
      req.body.type = lang === 'xml' ? 'xml' : lang === 'text' ? 'text' : lang === 'json' ? 'json' : guessType(req.body.raw)
    } else if (b.mode === 'urlencoded') {
      req.body.type = 'urlencoded'
      req.body.form = toKV(b.urlencoded)
    } else if (b.mode === 'formdata') {
      req.body.type = 'form-data'
      req.body.form = toKV(b.formdata)
    }
  }
  const a = r.auth
  if (a?.type === 'bearer') {
    req.auth = { ...req.auth, type: 'bearer', token: String(a.bearer?.find?.((x: any) => x.key === 'token')?.value ?? '') }
  } else if (a?.type === 'basic') {
    const g = (k: string) => String(a.basic?.find?.((x: any) => x.key === k)?.value ?? '')
    req.auth = { ...req.auth, type: 'basic', username: g('username'), password: g('password') }
  }
  return req
}

function convertItems(items: any[]): ImportNode[] {
  return (items ?? []).map((it: any): ImportNode =>
    it.item
      ? { type: 'folder', name: String(it.name ?? 'Pasta'), children: convertItems(it.item) }
      : { type: 'request', request: convertRequest(it) }
  )
}

export function fromPostman(json: any): ImportedCollection {
  if (!json || !json.info || !Array.isArray(json.item)) throw new Error('Arquivo não parece uma coleção Postman v2.x')
  return {
    name: String(json.info.name ?? 'Importada'),
    variables: (json.variable ?? []).map((v: any) => ({ key: String(v.key ?? ''), value: String(v.value ?? ''), enabled: !v.disabled })),
    children: convertItems(json.item)
  }
}

const fromKV = (kv: KV[]) => kv.map((k) => ({ key: k.key, value: k.value, ...(k.enabled ? {} : { disabled: true }) }))

function exportRequest(r: RequestModel): any {
  const out: any = {
    name: r.name,
    request: { method: r.method, header: fromKV(r.headers), url: { raw: r.url, query: fromKV(r.params) } }
  }
  const b = r.body
  if (b.type === 'json' || b.type === 'xml' || b.type === 'text')
    out.request.body = { mode: 'raw', raw: b.raw, options: { raw: { language: b.type } } }
  else if (b.type === 'urlencoded') out.request.body = { mode: 'urlencoded', urlencoded: fromKV(b.form) }
  else if (b.type === 'form-data') out.request.body = { mode: 'formdata', formdata: fromKV(b.form).map((f) => ({ ...f, type: 'text' })) }
  if (r.auth.type === 'bearer') out.request.auth = { type: 'bearer', bearer: [{ key: 'token', value: r.auth.token }] }
  if (r.auth.type === 'basic')
    out.request.auth = {
      type: 'basic',
      basic: [{ key: 'username', value: r.auth.username }, { key: 'password', value: r.auth.password }]
    }
  return out
}

function exportNodes(nodes: ImportNode[]): any[] {
  return nodes.map((n) => (n.type === 'folder' ? { name: n.name, item: exportNodes(n.children) } : exportRequest(n.request)))
}

export function toPostman(c: ImportedCollection): any {
  return {
    info: { name: c.name, schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json' },
    item: exportNodes(c.children),
    variable: c.variables
      .filter((v) => !v.secret)
      .map((v) => ({ key: v.key, value: v.value, ...(v.enabled ? {} : { disabled: true }) }))
  }
}
