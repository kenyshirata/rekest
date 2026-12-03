export type StandardMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS'
/** Métodos padrão ou customizados (qualquer token HTTP válido, ex.: PURGE, PROPFIND). */
export type Method = StandardMethod | (string & {})
export const METHODS: StandardMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']
/** Token de método HTTP (RFC 9110), normalizado em maiúsculas. */
export const isMethodToken = (m: string): boolean => /^[A-Z0-9!#$%&'*+.^_`|~-]{1,32}$/.test(m)

export interface KV {
  key: string
  value: string
  enabled: boolean
}

export type BodyType = 'none' | 'json' | 'xml' | 'text' | 'form-data' | 'urlencoded'
export type AuthType = 'none' | 'bearer' | 'basic'

export interface RequestModel {
  name: string
  method: Method
  url: string
  params: KV[]
  headers: KV[]
  body: { type: BodyType; raw: string; form: KV[] }
  auth: { type: AuthType; token: string; username: string; password: string }
}

export interface VarEntry extends KV {
  /** valor criptografado em repouso (AES-256-GCM) */
  secret?: boolean
  /** secreto e ainda não desbloqueado: `value` guarda o texto cifrado */
  locked?: boolean
}

export interface Environment {
  name: string
  variables: VarEntry[]
  /** posição na lista (ambientes padrão vêm em ordem lógica, não alfabética) */
  order?: number
}

/** Ambientes criados em todo workspace novo, cada um já com a chave base_url. */
export const DEFAULT_ENVIRONMENTS = ['Local', 'Dev', 'Staging', 'Sandbox', 'Production']

/** Linha vazia de variável padrão de um ambiente. */
export const baseUrlVar = (): VarEntry => ({ key: 'base_url', value: '', enabled: true })

/** Remove linhas totalmente vazias (sem chave nem valor) antes de gravar. */
export const compactRows = <T extends KV>(rows: T[]): T[] => rows.filter((r) => r.key.trim() || r.value.trim())

export interface TreeNode {
  /** caminho relativo a collections/ com "/" (para requisições inclui .request.json) */
  id: string
  name: string
  type: 'folder' | 'request'
  children?: TreeNode[]
  request?: RequestModel
  /** apenas em coleções (pastas de nível superior) */
  variables?: VarEntry[]
}

export interface HttpResponse {
  ok: boolean
  error?: string
  status: number
  statusText: string
  headers: { key: string; value: string }[]
  body: string
  size: number
  timeMs: number
}

/** requisição já com variáveis resolvidas, pronta para envio */
export interface SendPayload {
  method: Method
  url: string
  headers: { key: string; value: string }[]
  bodyType: BodyType
  body: string
  form: { key: string; value: string }[]
}

export type MatchType = 'wildcard' | 'regex'
export type ActionType = 'mock' | 'redirect' | 'file'

export interface Rule {
  id: string
  name: string
  enabled: boolean
  matchType: MatchType
  pattern: string
  /** 'ANY' casa qualquer método */
  method: Method | 'ANY'
  action: ActionType
  status: number
  contentType: string
  body: string
  headers: KV[]
  delayMs: number
  redirectUrl: string
  filePath: string
}

export interface ProxyLogEntry {
  id: string
  time: number
  method: string
  url: string
  host: string
  status?: number
  durationMs?: number
  size?: number
  ruleId?: string
  ruleName?: string
  reqHeaders: Record<string, string | string[] | undefined>
  resHeaders?: Record<string, string | string[] | undefined>
  error?: string
  done: boolean
}

export interface ProxyState {
  running: boolean
  port: number
  caPath: string
  error?: string
}

export interface Settings {
  workspace: string | null
  /** id de tema (ver renderer/themes.ts) ou 'system' */
  theme: string
  autoUpdate: boolean
  proxyPort: number
  persistHistory: boolean
  activeEnv: string | null
}

export interface HistoryItem {
  id: string
  time: number
  method: string
  url: string
  status: number
  timeMs: number
  request: RequestModel
}

export interface GitStatus {
  isRepo: boolean
  changes: string[]
  branch?: string
  error?: string
}

export const emptyRequest = (): RequestModel => ({
  name: 'Nova requisição',
  method: 'GET',
  url: '',
  params: [],
  headers: [],
  body: { type: 'none', raw: '', form: [] },
  auth: { type: 'none', token: '', username: '', password: '' }
})

export const emptyRule = (): Rule => ({
  id: '',
  name: 'Nova regra',
  enabled: true,
  matchType: 'wildcard',
  pattern: '',
  method: 'ANY',
  action: 'mock',
  status: 200,
  contentType: 'application/json',
  body: '{\n  "ok": true\n}',
  headers: [],
  delayMs: 0,
  redirectUrl: '',
  filePath: ''
})

export type UpdateState = 'idle' | 'checking' | 'available' | 'not-available' | 'downloading' | 'downloaded' | 'error' | 'unsupported'

export interface UpdateStatus {
  state: UpdateState
  version?: string
  percent?: number
  error?: string
  checkedAt?: number
}

export interface ReleaseNote {
  version: string
  name: string
  date: string
  body: string
  url: string
}

export interface AppInfo {
  version: string
  platform: string
  packaged: boolean
  repoUrl: string
}

export const REPO = { owner: 'kenyshirata', name: 'rekest' }
export const REPO_URL = `https://github.com/${REPO.owner}/${REPO.name}`
