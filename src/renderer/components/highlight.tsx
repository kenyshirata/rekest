const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const MAX_HL = 400_000

export function highlightJson(text: string): string {
  return esc(text).replace(
    /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false)\b|\bnull\b|-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/g,
    (m, str: string | undefined, colon: string | undefined, bool: string | undefined) => {
      if (str) return colon ? `<span class="tk-key">${str}</span>${colon}` : `<span class="tk-str">${str}</span>`
      if (bool) return `<span class="tk-bool">${m}</span>`
      if (m === 'null') return `<span class="tk-null">${m}</span>`
      return `<span class="tk-num">${m}</span>`
    }
  )
}

export function highlightXml(text: string): string {
  return esc(text)
    .replace(/(&lt;!--[\s\S]*?--&gt;)/g, '<span class="tk-null">$1</span>')
    .replace(/(&lt;\/?)([\w:.-]+)([\s\S]*?)(\/?&gt;)/g, (_m, open: string, tag: string, attrs: string, close: string) => {
      const a = attrs.replace(/([\w:.-]+)(=)(&quot;|")([\s\S]*?)(&quot;|")/g, '<span class="tk-key">$1</span>$2<span class="tk-str">$3$4$5</span>')
      return `${open}<span class="tk-tag">${tag}</span>${a}${close}`
    })
}

export type Lang = 'json' | 'xml' | 'text'

export function detectLang(contentType: string | undefined, body: string): Lang {
  const ct = (contentType ?? '').toLowerCase()
  if (ct.includes('json')) return 'json'
  if (ct.includes('xml') || ct.includes('html')) return 'xml'
  const t = body.trimStart()
  if (t.startsWith('{') || t.startsWith('[')) return 'json'
  if (t.startsWith('<')) return 'xml'
  return 'text'
}

export function prettify(body: string, lang: Lang): string {
  if (lang === 'json') {
    try {
      return JSON.stringify(JSON.parse(body), null, 2)
    } catch {
      return body
    }
  }
  return body
}

export function Code({ text, lang }: { text: string; lang: Lang }): JSX.Element {
  if (lang === 'text' || text.length > MAX_HL) return <pre className="code">{text}</pre>
  const html = lang === 'json' ? highlightJson(text) : highlightXml(text)
  return <pre className="code" dangerouslySetInnerHTML={{ __html: html }} />
}
