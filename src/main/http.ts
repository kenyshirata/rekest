import type { HttpResponse, SendPayload } from '../shared/types'

/** Envia a requisição (já resolvida) e mede tempo/tamanho. */
export async function sendRequest(p: SendPayload): Promise<HttpResponse> {
  const headers = new Headers()
  for (const h of p.headers) {
    if (!h.key) continue
    try {
      headers.append(h.key, h.value)
    } catch {
      /* header inválido é ignorado */
    }
  }

  let body: BodyInit | undefined
  const canHaveBody = p.method !== 'GET' && p.method !== 'HEAD'
  if (canHaveBody) {
    if (p.bodyType === 'json' || p.bodyType === 'xml' || p.bodyType === 'text') {
      body = p.body
      if (!headers.has('content-type')) {
        headers.set('content-type', p.bodyType === 'json' ? 'application/json' : p.bodyType === 'xml' ? 'application/xml' : 'text/plain')
      }
    } else if (p.bodyType === 'urlencoded') {
      const usp = new URLSearchParams()
      for (const f of p.form) if (f.key) usp.append(f.key, f.value)
      body = usp.toString()
      if (!headers.has('content-type')) headers.set('content-type', 'application/x-www-form-urlencoded')
    } else if (p.bodyType === 'form-data') {
      const fd = new FormData()
      for (const f of p.form) if (f.key) fd.append(f.key, f.value)
      body = fd // o boundary/Content-Type é definido pelo fetch
      headers.delete('content-type')
    }
  }

  const t0 = performance.now()
  try {
    const res = await fetch(p.url, { method: p.method, headers, body, redirect: 'follow' })
    const buf = Buffer.from(await res.arrayBuffer())
    const timeMs = Math.round(performance.now() - t0)
    const outHeaders: { key: string; value: string }[] = []
    res.headers.forEach((value, key) => outHeaders.push({ key, value }))
    return {
      ok: true,
      status: res.status,
      statusText: res.statusText,
      headers: outHeaders,
      body: buf.toString('utf8'),
      size: buf.length,
      timeMs
    }
  } catch (e) {
    const err = e as Error & { cause?: { message?: string; code?: string } }
    const cause = err.cause?.message ?? err.cause?.code
    return {
      ok: false,
      error: cause ? `${err.message}: ${cause}` : err.message,
      status: 0,
      statusText: '',
      headers: [],
      body: '',
      size: 0,
      timeMs: Math.round(performance.now() - t0)
    }
  }
}
