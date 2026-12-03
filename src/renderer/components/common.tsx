import { useEffect, useState, type ReactNode } from 'react'
import type { KV, VarEntry } from '@shared/types'
import { VarInput } from './VarInput'

export function Modal({ title, onClose, children, wide, className = '' }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; className?: string }): JSX.Element {
  useEffect(() => {
    const h = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])
  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className={'modal' + (wide ? ' wide' : '') + (className ? ' ' + className : '')} role="dialog" aria-label={title} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <b>{title}</b>
          <button className="icon" onClick={onClose} aria-label="Fechar">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function PromptModal({
  title,
  label,
  initial = '',
  password,
  onSubmit,
  onClose
}: {
  title: string
  label: string
  initial?: string
  password?: boolean
  onSubmit: (v: string) => void
  onClose: () => void
}): JSX.Element {
  const [v, setV] = useState(initial)
  return (
    <Modal title={title} onClose={onClose}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (v.trim()) onSubmit(v)
        }}
      >
        <label>
          {label}
          <input autoFocus type={password ? 'password' : 'text'} value={v} onChange={(e) => setV(e.target.value)} />
        </label>
        <div className="row end">
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="primary" type="submit">
            OK
          </button>
        </div>
      </form>
    </Modal>
  )
}

/** Quantidade mínima de linhas exibidas nas tabelas chave-valor. */
const MIN_ROWS = 4

/**
 * Linhas de uma tabela chave-valor: sempre exibe ao menos MIN_ROWS linhas. As linhas
 * vazias no fim são só visuais e passam a existir quando o usuário digita nelas.
 * Digitar numa linha vazia marca o checkbox; apagar tudo desmarca.
 */
function useKvRows<T extends KV>(rows: T[], onChange: (rows: T[]) => void) {
  // linhas em branco criadas pelo "Adicionar" além do mínimo; o resto acompanha `rows`
  const [extra, setExtra] = useState(0)
  const base = (len: number): number => Math.max(MIN_ROWS, len)
  const shown = base(rows.length) + extra
  /** Ajusta `extra` para que a tabela tenha `total` linhas com `len` linhas reais. */
  const keep = (total: number, len: number): void => setExtra(Math.max(0, total - base(len)))
  const view = Array.from({ length: shown }, (_, i) => rows[i] ?? ({ key: '', value: '', enabled: false } as T))

  const set = (i: number, patch: Partial<T>): void => {
    const next = view.slice(0, Math.max(rows.length, i + 1))
    const before = next[i]
    const after = { ...before, ...patch }
    if ('key' in patch || 'value' in patch) {
      const wasEmpty = before.key === '' && before.value === ''
      const isEmpty = after.key === '' && after.value === ''
      if (wasEmpty && !isEmpty) after.enabled = true
      else if (!wasEmpty && isEmpty) after.enabled = false
    }
    // linha extra (além das MIN_ROWS) que ficou vazia: some
    if (('key' in patch || 'value' in patch) && after.key === '' && after.value === '' && shown > MIN_ROWS) return remove(i)
    next[i] = after
    keep(shown, next.length)
    onChange(next)
  }
  const remove = (i: number): void => {
    const real = i < rows.length ? rows.filter((_, j) => j !== i) : rows
    keep(shown - 1, real.length)
    if (real !== rows) onChange(real)
  }
  const add = (): void => setExtra(extra + 1)
  return { view, set, remove, add, removable: (r: T) => r.key !== '' || r.value !== '' }
}

/** Tabela de pares chave-valor com checkbox de ativação. */
export function KVEditor({
  rows,
  onChange,
  keyPlaceholder = 'chave',
  valuePlaceholder = 'valor'
}: {
  rows: KV[]
  onChange: (rows: KV[]) => void
  keyPlaceholder?: string
  valuePlaceholder?: string
}): JSX.Element {
  const { view, set, remove, add, removable } = useKvRows(rows, onChange)
  return (
    <div className="kv">
      {view.map((r, i) => (
        <div className="kv-row" key={i}>
          <input type="checkbox" checked={r.enabled} onChange={(e) => set(i, { enabled: e.target.checked })} aria-label="Ativar" />
          <input placeholder={keyPlaceholder} value={r.key} onChange={(e) => set(i, { key: e.target.value })} />
          <VarInput placeholder={valuePlaceholder} value={r.value} spellCheck={false} onChange={(value) => set(i, { value })} />
          {removable(r) ? (
            <button className="icon" onClick={() => remove(i)} aria-label="Remover">
              ✕
            </button>
          ) : (
            <span />
          )}
        </div>
      ))}
      <button className="link" onClick={add}>
        + Adicionar
      </button>
    </div>
  )
}

/** Editor de variáveis, com opção de segredo (criptografado em disco). */
export function VarEditor({ rows, onChange }: { rows: VarEntry[]; onChange: (rows: VarEntry[]) => void }): JSX.Element {
  const { view, set, remove, add, removable } = useKvRows(rows, onChange)
  return (
    <div className="kv">
      <div className="kv-row head">
        <span />
        <span>Variável</span>
        <span>Valor</span>
        <span title="Armazenado criptografado (AES-256-GCM)">Secreto</span>
        <span />
      </div>
      {view.map((r, i) => (
        <div className="kv-row var" key={i}>
          <input type="checkbox" checked={r.enabled} onChange={(e) => set(i, { enabled: e.target.checked })} aria-label="Ativar" />
          <input placeholder="nome" value={r.key} onChange={(e) => set(i, { key: e.target.value })} />
          <input
            placeholder={r.locked ? '🔒 bloqueado' : 'valor'}
            type={r.secret && !r.locked ? 'password' : 'text'}
            disabled={r.locked}
            value={r.locked ? '' : r.value}
            onChange={(e) => set(i, { value: e.target.value })}
          />
          <input type="checkbox" checked={!!r.secret} disabled={r.locked} onChange={(e) => set(i, { secret: e.target.checked })} aria-label="Secreto" />
          {removable(r) ? (
            <button className="icon" onClick={() => remove(i)} aria-label="Remover">
              ✕
            </button>
          ) : (
            <span />
          )}
        </div>
      ))}
      <button className="link" onClick={add}>
        + Adicionar variável
      </button>
    </div>
  )
}

/** Pede senha (com confirmação ao criar) — usado no compartilhamento criptografado. */
export function PasswordModal({
  title,
  hint,
  confirm,
  onSubmit,
  onClose
}: {
  title: string
  hint: string
  confirm?: boolean
  onSubmit: (password: string) => void
  onClose: () => void
}): JSX.Element {
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const tooShort = confirm && pw.length < 8
  const mismatch = confirm && pw !== pw2
  return (
    <Modal title={title} onClose={onClose}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (pw && !tooShort && !mismatch) onSubmit(pw)
        }}
      >
        <small className="muted">{hint}</small>
        <label>
          Senha
          <input autoFocus type="password" value={pw} onChange={(e) => setPw(e.target.value)} />
        </label>
        {confirm && (
          <label>
            Confirmar senha
            <input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
          </label>
        )}
        {confirm && pw && tooShort && <small className="warn">Mínimo de 8 caracteres.</small>}
        {confirm && pw2 && mismatch && <small className="warn">As senhas não coincidem.</small>}
        <div className="row end">
          <button type="button" onClick={onClose}>Cancelar</button>
          <button className="primary" type="submit" disabled={!pw || !!tooShort || !!mismatch}>OK</button>
        </div>
      </form>
    </Modal>
  )
}
