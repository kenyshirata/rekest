/**
 * Processo utilitário separado: roda o proxy MITM sem bloquear a UI.
 * Protocolo (via parentPort):
 *   in : { type: 'start', port, caDir, rules } | { type: 'stop' } | { type: 'rules', rules }
 *   out: { type: 'started' | 'stopped' | 'error' | 'log' | 'hit', ... }
 */
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { randomUUID } from 'node:crypto'
import type { IContext } from 'http-mitm-proxy'
import { Proxy } from 'http-mitm-proxy'
import type { ProxyLogEntry, Rule } from '../../shared/types'
import { ruleMatches } from '../../shared/match'

const port_ = process.parentPort
const send = (msg: unknown): void => port_.postMessage(msg)

let proxy: InstanceType<typeof Proxy> | null = null
let rules: Rule[] = []

const MIME: Record<string, string> = {
  '.json': 'application/json',
  '.html': 'text/html',
  '.htm': 'text/html',
  '.txt': 'text/plain',
  '.xml': 'application/xml',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif'
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function fullUrl(ctx: IContext): string {
  const req = ctx.clientToProxyRequest
  const host = req.headers.host ?? ctx.proxyToServerRequestOptions?.host ?? ''
  return `${ctx.isSSL ? 'https' : 'http'}://${host}${req.url ?? '/'}`
}

async function applyRule(ctx: IContext, rule: Rule, entry: ProxyLogEntry): Promise<void> {
  if (rule.delayMs > 0) await sleep(rule.delayMs)
  const res = ctx.proxyToClientResponse
  let status = rule.status || 200
  let body: Buffer | string = rule.body
  const headers: Record<string, string> = {}

  if (rule.action === 'redirect') {
    status = 302
    headers['Location'] = rule.redirectUrl
    body = ''
  } else if (rule.action === 'file') {
    try {
      body = await readFile(rule.filePath)
      headers['Content-Type'] = rule.contentType || MIME[extname(rule.filePath).toLowerCase()] || 'application/octet-stream'
    } catch (e) {
      status = 404
      body = `Arquivo local não encontrado: ${rule.filePath}\n${(e as Error).message}`
      headers['Content-Type'] = 'text/plain; charset=utf-8'
    }
  } else if (rule.contentType) {
    headers['Content-Type'] = rule.contentType
  }
  for (const h of rule.headers) if (h.enabled && h.key) headers[h.key] = h.value

  const buf = Buffer.isBuffer(body) ? body : Buffer.from(body, 'utf8')
  headers['Content-Length'] = String(buf.length)
  headers['X-Rekest-Mock'] = rule.name
  res.writeHead(status, headers)
  res.end(buf)

  entry.status = status
  entry.size = buf.length
  entry.resHeaders = headers
  entry.durationMs = Date.now() - entry.time
  entry.done = true
  send({ type: 'log', entry })
}

function start(port: number, caDir: string): void {
  const p = new Proxy()
  proxy = p
  const pending = new Map<IContext, ProxyLogEntry>()

  p.onError((ctx, err, kind) => {
    const entry = ctx ? pending.get(ctx) : undefined
    if (entry) {
      entry.error = `${kind ?? 'erro'}: ${err?.message ?? ''}`
      entry.done = true
      entry.durationMs = Date.now() - entry.time
      send({ type: 'log', entry })
      pending.delete(ctx!)
    }
  })

  p.onRequest((ctx, cb) => {
    const req = ctx.clientToProxyRequest
    const url = fullUrl(ctx)
    const entry: ProxyLogEntry = {
      id: randomUUID(),
      time: Date.now(),
      method: req.method ?? 'GET',
      url,
      host: req.headers.host ?? '',
      reqHeaders: { ...req.headers },
      done: false
    }
    pending.set(ctx, entry)

    const rule = rules.find((r) => r.enabled && ruleMatches(r, entry.method, url))
    if (!rule) {
      send({ type: 'log', entry })
      return cb()
    }
    entry.ruleId = rule.id
    entry.ruleName = rule.name
    send({ type: 'hit', ruleId: rule.id })
    send({ type: 'log', entry })
    // Mock: responde direto e NÃO chama cb(), então nada vai ao servidor real.
    req.resume()
    applyRule(ctx, rule, entry)
      .catch((e: Error) => {
        entry.error = e.message
        entry.done = true
        send({ type: 'log', entry })
      })
      .finally(() => pending.delete(ctx))
  })

  p.onResponse((ctx, cb) => {
    const entry = pending.get(ctx)
    if (entry) {
      const r = ctx.serverToProxyResponse
      entry.status = r?.statusCode
      entry.resHeaders = r ? { ...r.headers } : undefined
      entry.size = 0
    }
    cb()
  })

  p.onResponseData((ctx, chunk, cb) => {
    const entry = pending.get(ctx)
    if (entry) entry.size = (entry.size ?? 0) + chunk.length
    cb(null, chunk)
  })

  p.onResponseEnd((ctx, cb) => {
    const entry = pending.get(ctx)
    if (entry) {
      entry.done = true
      entry.durationMs = Date.now() - entry.time
      send({ type: 'log', entry })
      pending.delete(ctx)
    }
    cb()
  })

  p.listen({ port, host: '127.0.0.1', sslCaDir: caDir, keepAlive: true }, (err?: Error | null) => {
    if (err) send({ type: 'error', message: err.message })
    else send({ type: 'started', port })
  })
}

// erros assíncronos do listen (ex.: EADDRINUSE) chegam como exceção não tratada
process.on('uncaughtException', (err) => {
  proxy = null
  send({ type: 'error', message: err.message })
})

port_.on('message', (e) => {
  const msg = e.data as { type: string; port?: number; caDir?: string; rules?: Rule[] }
  if (msg.type === 'rules') rules = msg.rules ?? []
  else if (msg.type === 'start') {
    rules = msg.rules ?? []
    try {
      start(msg.port!, msg.caDir!)
    } catch (err) {
      send({ type: 'error', message: (err as Error).message })
    }
  } else if (msg.type === 'stop') {
    try {
      proxy?.close()
    } finally {
      proxy = null
      send({ type: 'stopped' })
    }
  }
})
