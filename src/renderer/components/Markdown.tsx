import type { ReactNode } from 'react'

/** Inline: **negrito**, `código` e [texto](url) (link exibido como texto). */
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const t = m[0]
    if (t.startsWith('**')) out.push(<b key={m.index}>{t.slice(2, -2)}</b>)
    else if (t.startsWith('`')) out.push(<code key={m.index}>{t.slice(1, -1)}</code>)
    else out.push(<u key={m.index}>{t.slice(1, t.indexOf(']'))}</u>)
    last = m.index + t.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

/** Renderizador mínimo e seguro (sem HTML) para notas de versão. */
export function Markdown({ text }: { text: string }): JSX.Element {
  const blocks: ReactNode[] = []
  let list: ReactNode[] = []
  const flush = (): void => {
    if (list.length) blocks.push(<ul key={'ul' + blocks.length}>{list}</ul>)
    list = []
  }
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trimEnd()
    const li = /^\s*[-*]\s+(.*)/.exec(line)
    if (li) return void list.push(<li key={i}>{inline(li[1])}</li>)
    flush()
    const h = /^(#{1,4})\s+(.*)/.exec(line)
    if (h) blocks.push(<div key={i} className={'md-h md-h' + h[1].length}>{inline(h[2])}</div>)
    else if (line.trim()) blocks.push(<p key={i}>{inline(line)}</p>)
  })
  flush()
  return <div className="md">{blocks}</div>
}
