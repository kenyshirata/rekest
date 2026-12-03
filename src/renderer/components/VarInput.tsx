import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import type { Environment, TreeNode, VarEntry } from '@shared/types'
import { useApp } from '../stores/app'

export interface VarSuggestion {
  name: string
  value: string
  source: string
  secret?: boolean
  locked?: boolean
  /** variável de um ambiente que não está ativo (não será resolvida) */
  inactive?: boolean
}

/** Variáveis oferecidas no autocompletar de `{{`. Sem provider, o campo é um input comum. */
export const VarSuggestContext = createContext<VarSuggestion[] | null>(null)

/** Lista na ordem de prioridade de resolução: ambiente › coleção › global (nomes repetidos ficam com o primeiro). */
export function collectVars(envs: Environment[], activeEnv: string | null, collection: TreeNode | undefined, globals: VarEntry[]): VarSuggestion[] {
  const out: VarSuggestion[] = []
  const seen = new Set<string>()
  const add = (vars: VarEntry[] | undefined, source: string, inactive = false): void => {
    for (const v of vars ?? []) {
      if (!v.key || !v.enabled || seen.has(v.key)) continue
      seen.add(v.key)
      out.push({ name: v.key, value: v.value, source, secret: v.secret, locked: v.locked, inactive })
    }
  }
  const env = envs.find((e) => e.name === activeEnv)
  if (env) add(env.variables, env.name)
  add(collection?.variables, collection?.name ?? 'Coleção')
  add(globals, 'Global')
  // sem ambiente ativo: ainda mostra os nomes dos ambientes, marcados como inativos
  if (!env) for (const e of envs) add(e.variables, e.name, true)
  return out
}

/** Calcula as variáveis visíveis para uma requisição (usa o estado global). */
export function useRequestVars(nodeId?: string): VarSuggestion[] {
  const { envs, settings, tree, globals } = useApp()
  const col = nodeId ? tree.find((n) => n.id === nodeId.split('/')[0]) : undefined
  return collectVars(envs, settings.activeEnv, col, globals)
}

/** Texto antes do cursor termina em `{{nome-parcial`? Retorna a posição do `{{` e o filtro. */
function openToken(text: string, caret: number): { start: number; query: string } | null {
  const m = /\{\{\s*([\w.-]*)$/.exec(text.slice(0, caret))
  return m ? { start: m.index, query: m[1] } : null
}

/** Posição do cursor em pixels (relativa à viewport), via elemento espelho. */
function caretPoint(el: HTMLInputElement | HTMLTextAreaElement, pos: number): { x: number; y: number } {
  const cs = getComputedStyle(el)
  const mirror = document.createElement('div')
  const props = ['boxSizing', 'width', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing', 'lineHeight', 'textTransform', 'wordSpacing', 'tabSize'] as const
  for (const p of props) mirror.style[p] = cs[p]
  Object.assign(mirror.style, { position: 'absolute', visibility: 'hidden', top: '0', left: '-9999px', overflow: 'hidden' })
  const multi = el.tagName === 'TEXTAREA'
  mirror.style.whiteSpace = multi ? 'pre-wrap' : 'pre'
  mirror.style.wordWrap = multi ? 'break-word' : 'normal'
  mirror.textContent = el.value.slice(0, pos)
  const mark = document.createElement('span')
  mark.textContent = '​'
  mirror.appendChild(mark)
  document.body.appendChild(mirror)
  const r = el.getBoundingClientRect()
  const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3
  const x = r.left + mark.offsetLeft - el.scrollLeft
  const y = r.top + mark.offsetTop - el.scrollTop + lh
  document.body.removeChild(mirror)
  return { x: Math.min(Math.max(x, r.left), r.right), y: Math.min(y, r.bottom) }
}

type Common = { value: string; onChange: (value: string) => void }
type InputProps = Common & { multiline?: false } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>
type AreaProps = Common & { multiline: true } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'>

/**
 * Campo de texto que abre a lista de variáveis ao digitar `{{`.
 * ↑/↓ escolhem, Enter/Tab inserem `{{nome}}`, Esc fecha.
 */
export function VarInput(props: InputProps | AreaProps): JSX.Element {
  const { value, onChange, multiline, onKeyDown, onBlur, ...rest } = props as Common & { multiline?: boolean } & Record<string, unknown>
  const vars = useContext(VarSuggestContext)
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null)
  const [menu, setMenu] = useState<{ start: number; query: string; x: number; y: number } | null>(null)
  const [hi, setHi] = useState(0)
  const pendingCaret = useRef<number | null>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const q = menu?.query.toLowerCase() ?? ''
  const items = menu && vars ? vars.filter((v) => v.name.toLowerCase().includes(q)).sort((a, b) => Number(!a.name.toLowerCase().startsWith(q)) - Number(!b.name.toLowerCase().startsWith(q))) : []

  const refresh = (): void => {
    const el = ref.current
    if (!el || !vars || el.selectionStart !== el.selectionEnd) return setMenu(null)
    const caret = el.selectionStart ?? 0
    const tok = openToken(el.value, caret)
    if (!tok) return setMenu(null)
    const p = caretPoint(el, tok.start)
    setMenu((m) => {
      if (!m || m.start !== tok.start) setHi(0)
      return { ...tok, x: p.x, y: p.y }
    })
  }

  useLayoutEffect(() => {
    if (pendingCaret.current == null || !ref.current) return
    ref.current.setSelectionRange(pendingCaret.current, pendingCaret.current)
    pendingCaret.current = null
  })
  useEffect(() => {
    listRef.current?.querySelector('.hi')?.scrollIntoView({ block: 'nearest' })
  }, [hi])

  const pick = (name: string): void => {
    const el = ref.current
    if (!el || !menu) return
    const caret = el.selectionStart ?? value.length
    // engole o resto do nome e um `}}` que já estejam depois do cursor
    const tail = /^[\w.-]*\s*\}\}/.exec(value.slice(caret))
    const end = caret + (tail ? tail[0].length : 0)
    const insert = `{{${name}}}`
    pendingCaret.current = menu.start + insert.length
    onChange(value.slice(0, menu.start) + insert + value.slice(end))
    setMenu(null)
  }

  const keyDown = (e: React.KeyboardEvent<HTMLInputElement & HTMLTextAreaElement>): void => {
    if (menu) {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        return setMenu(null)
      }
      if (items.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault()
        return setHi((h) => (h + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length)
      }
      if (items.length && (e.key === 'Enter' || e.key === 'Tab') && !e.ctrlKey && !e.metaKey) {
        e.preventDefault()
        return pick(items[Math.min(hi, items.length - 1)].name)
      }
    }
    ;(onKeyDown as ((e: React.KeyboardEvent) => void) | undefined)?.(e)
  }

  const shared = {
    ...rest,
    ref,
    value,
    onChange: (e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => {
      onChange(e.target.value)
      requestAnimationFrame(refresh)
    },
    onKeyDown: keyDown,
    onKeyUp: (e: React.KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') refresh()
    },
    onClick: refresh,
    onBlur: (e: React.FocusEvent<HTMLInputElement & HTMLTextAreaElement>) => {
      setMenu(null)
      ;(onBlur as ((e: React.FocusEvent) => void) | undefined)?.(e)
    }
  }

  const list =
    menu &&
    createPortal(
      <div
        className="var-menu"
        ref={listRef}
        role="listbox"
        style={{ left: Math.min(menu.x, window.innerWidth - 340), top: menu.y + 4 }}
        onMouseDown={(e) => e.preventDefault() /* mantém o foco no campo */}
      >
        {items.map((v, i) => (
          <div
            key={v.name}
            role="option"
            aria-selected={i === hi}
            className={'var-item' + (i === hi ? ' hi' : '') + (v.inactive ? ' inactive' : '')}
            onMouseEnter={() => setHi(i)}
            onClick={() => pick(v.name)}
            title={v.inactive ? 'Ambiente não está ativo: a variável não será resolvida' : undefined}
          >
            <span className="var-name">{v.name}</span>
            <span className="var-value">{v.locked ? '🔒' : v.secret ? '••••••' : v.value || '—'}</span>
            <span className="var-source">{v.source}</span>
          </div>
        ))}
        {items.length === 0 && <div className="var-empty">{vars?.length ? `Nenhuma variável com “${menu.query}”` : 'Nenhuma variável cadastrada'}</div>}
        <div className="var-foot" onClick={() => { setMenu(null); useApp.getState().request('vars') }}>
          Gerenciar variáveis…
        </div>
      </div>,
      document.body
    )

  return (
    <>
      {multiline ? <textarea {...(shared as TextareaHTMLAttributes<HTMLTextAreaElement>)} /> : <input {...(shared as InputHTMLAttributes<HTMLInputElement>)} />}
      {list}
    </>
  )
}
