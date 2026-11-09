import type { Rule } from './types'

export function wildcardToRegex(pattern: string): RegExp {
  const esc = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')
  return new RegExp('^' + esc + '$', 'i')
}

/** Retorna true se a URL (e método) casa com a regra. Regex inválida nunca casa. */
export function ruleMatches(rule: Pick<Rule, 'matchType' | 'pattern' | 'method'>, method: string, url: string): boolean {
  if (!rule.pattern) return false
  if (rule.method !== 'ANY' && rule.method.toUpperCase() !== method.toUpperCase()) return false
  try {
    const re = rule.matchType === 'regex' ? new RegExp(rule.pattern, 'i') : wildcardToRegex(rule.pattern)
    return re.test(url)
  } catch {
    return false
  }
}
