import type { VarEntry } from './types'

export type Scope = Record<string, string>

const VAR_RE = /\{\{\s*([\w.\-]+)\s*\}\}/g

/** Variáveis habilitadas e legíveis (secretos bloqueados ficam de fora). */
export function buildScope(vars: VarEntry[] | undefined): Scope {
  const s: Scope = {}
  for (const v of vars ?? []) {
    if (v.enabled && v.key && !v.locked) s[v.key] = v.value
  }
  return s
}

export interface Resolved {
  text: string
  unresolved: string[]
}

/**
 * Resolve `{{nome}}`. `scopes` vem em ordem de prioridade (ambiente > coleção > global).
 * Valores podem referenciar outras variáveis; ciclos e profundidade excessiva são
 * deixados como estão e reportados em `unresolved`.
 */
export function resolveText(text: string, scopes: Scope[], maxDepth = 10): Resolved {
  const unresolved = new Set<string>()
  const lookup = (name: string): string | undefined => {
    for (const s of scopes) if (Object.prototype.hasOwnProperty.call(s, name)) return s[name]
    return undefined
  }
  const expand = (input: string, stack: string[]): string =>
    input.replace(VAR_RE, (whole, name: string) => {
      const val = lookup(name)
      if (val === undefined || stack.includes(name) || stack.length >= maxDepth) {
        unresolved.add(name)
        return whole
      }
      return expand(val, [...stack, name])
    })
  return { text: expand(text, []), unresolved: [...unresolved] }
}

export function hasVars(text: string): boolean {
  return /\{\{\s*[\w.\-]+\s*\}\}/.test(text)
}
