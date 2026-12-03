import { useEffect, useRef, useState } from 'react'
import { isMethodToken, METHODS } from '@shared/types'

/** Classe de cor do método; métodos customizados usam uma cor neutra. */
export const methodClass = (m: string): string => 'm ' + ((METHODS as string[]).includes(m) || m === 'ANY' ? 'm-' + m : 'm-custom')

const SHORT: Record<string, string> = { DELETE: 'DEL', OPTIONS: 'OPT', PATCH: 'PTCH' }
/** Rótulo curto para listas e abas. */
export const methodShort = (m: string): string => SHORT[m] ?? (m.length > 5 ? m.slice(0, 4) : m)

/**
 * Seletor de método HTTP com cores por método e campo para digitar um método
 * customizado (ex.: PURGE). Navegável por teclado.
 */
export function MethodSelect({
  value,
  onChange,
  options = METHODS,
  allowCustom = true,
  className = ''
}: {
  value: string
  onChange: (m: string) => void
  options?: string[]
  allowCustom?: boolean
  className?: string
}): JSX.Element {
  const [open, setOpen] = useState(false)
  const [custom, setCustom] = useState('')
  const [hi, setHi] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const list = options.includes(value) ? options : [...options, value]

  useEffect(() => {
    if (!open) return
    setHi(Math.max(0, list.indexOf(value)))
    const close = (e: MouseEvent): void => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('mousedown', close)
    return () => window.removeEventListener('mousedown', close)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (m: string): void => {
    onChange(m)
    setOpen(false)
    setCustom('')
  }

  const onKey = (e: React.KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement) return
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      setOpen(true)
    } else if (open) {
      if (e.key === 'ArrowDown') setHi((h) => (h + 1) % list.length)
      else if (e.key === 'ArrowUp') setHi((h) => (h - 1 + list.length) % list.length)
      else if (e.key === 'Enter') pick(list[hi])
      else if (e.key === 'Escape') setOpen(false)
      else return
      e.preventDefault()
    }
  }

  const customUp = custom.trim().toUpperCase()
  const customOk = isMethodToken(customUp)

  return (
    <div className={'msel ' + className} ref={root} onKeyDown={onKey}>
      <button type="button" className="msel-btn" aria-haspopup="listbox" aria-expanded={open} aria-label="Método HTTP" onClick={() => setOpen(!open)}>
        <span className={methodClass(value)}>{value}</span>
        <svg className="chev" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div className="msel-pop" role="listbox">
          {list.map((m, i) => (
            <div
              key={m}
              role="option"
              aria-selected={m === value}
              className={'msel-opt' + (i === hi ? ' hi' : '') + (m === value ? ' sel' : '')}
              onMouseEnter={() => setHi(i)}
              onMouseDown={(e) => {
                e.preventDefault()
                pick(m)
              }}
            >
              <span className={methodClass(m)}>{m}</span>
            </div>
          ))}
          {allowCustom && (
            <>
              <div className="msel-sep" />
              <input
                className="msel-input"
                placeholder="Digite um novo método"
                value={custom}
                spellCheck={false}
                onChange={(e) => setCustom(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && customOk) pick(customUp)
                  if (e.key === 'Escape') setOpen(false)
                }}
              />
              {custom && !customOk && <div className="msel-hint">Método inválido</div>}
            </>
          )}
        </div>
      )}
    </div>
  )
}
