import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative, resolve, sep } from 'node:path'
import { randomUUID } from 'node:crypto'
import type { Environment, RequestModel, Rule, TreeNode, VarEntry } from '../../shared/types'
import { baseUrlVar, compactRows, DEFAULT_ENVIRONMENTS, emptyRequest } from '../../shared/types'
import type { ImportNode, ImportedCollection } from '../../shared/postman'
import { decrypt, encrypt, isEncrypted, isUnlocked } from './crypto'

const REQ_EXT = '.request.json'
const COL_META = '_collection.json'

const sanitize = (name: string): string => name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim().replace(/[. ]+$/, '') || 'sem-nome'

function readJson<T>(p: string, fallback: T): T {
  try {
    return JSON.parse(readFileSync(p, 'utf8')) as T
  } catch {
    return fallback
  }
}

const writeJson = (p: string, data: unknown): void => {
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, JSON.stringify(data, null, 2) + '\n', 'utf8')
}

/** Estrutura do workspace: collections/, environments/, rules/ */
export class Workspace {
  readonly root: string
  constructor(root: string) {
    this.root = resolve(root)
    for (const d of ['collections', 'environments', 'rules']) mkdirSync(join(this.root, d), { recursive: true })
    const gi = join(this.root, '.gitignore')
    if (!existsSync(gi)) writeFileSync(gi, 'history.json\n')
    this.seedDefaults()
  }

  /**
   * Na primeira abertura do workspace cria os ambientes padrão (Local, Dev, Staging,
   * Sandbox, Production) com base_url. Uma marca em .rekest/workspace.json evita
   * recriá-los caso o usuário os apague depois.
   */
  private seedDefaults(): void {
    const meta = join(this.root, '.rekest', 'workspace.json')
    const state = readJson<{ seeded?: boolean }>(meta, {})
    if (state.seeded) return
    if (this.listEnvs().length === 0) {
      DEFAULT_ENVIRONMENTS.forEach((name, i) => this.saveEnv({ name, order: i + 1, variables: [baseUrlVar()] }))
    }
    writeJson(meta, { ...state, seeded: true })
  }

  private get colRoot(): string {
    return join(this.root, 'collections')
  }

  /** Resolve um id relativo garantindo que fique dentro de collections/. */
  private safe(id: string): string {
    const p = resolve(this.colRoot, ...id.split('/').filter(Boolean))
    if (p !== this.colRoot && !p.startsWith(this.colRoot + sep)) throw new Error('Caminho inválido')
    return p
  }

  private idOf(abs: string): string {
    return relative(this.colRoot, abs).split(sep).join('/')
  }

  /* ---------- variáveis (com segredos) ---------- */

  private decodeVars(vars: VarEntry[]): VarEntry[] {
    return vars.map((v) => {
      if (!v.secret) return v
      if (!isEncrypted(v.value)) return v
      if (!isUnlocked()) return { ...v, locked: true }
      try {
        return { ...v, value: decrypt(v.value) }
      } catch {
        return { ...v, locked: true }
      }
    })
  }

  private encodeVars(vars: VarEntry[]): VarEntry[] {
    return vars
      .filter((v) => v.key || v.value)
      .map((v) => {
        const { locked, ...rest } = v
        if (!rest.secret || (locked && isEncrypted(rest.value)) || isEncrypted(rest.value)) return rest
        return { ...rest, value: encrypt(rest.value) }
      })
  }

  /* ---------- coleções ---------- */

  tree(): TreeNode[] {
    const walk = (dir: string, top: boolean): TreeNode[] => {
      const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
      const out: TreeNode[] = []
      for (const e of entries) {
        const abs = join(dir, e.name)
        if (e.isDirectory()) {
          const node: TreeNode = { id: this.idOf(abs), name: e.name, type: 'folder', children: walk(abs, false) }
          if (top) node.variables = this.decodeVars(readJson<{ variables: VarEntry[] }>(join(abs, COL_META), { variables: [] }).variables)
          out.push(node)
        } else if (e.name.endsWith(REQ_EXT)) {
          const req = { ...emptyRequest(), ...readJson<Partial<RequestModel>>(abs, {}) }
          out.push({ id: this.idOf(abs), name: req.name || e.name.slice(0, -REQ_EXT.length), type: 'request', request: req })
        }
      }
      // pastas primeiro
      return out.sort((a, b) => (a.type === b.type ? 0 : a.type === 'folder' ? -1 : 1))
    }
    return walk(this.colRoot, true)
  }

  private uniquePath(dir: string, base: string, ext = ''): string {
    let p = join(dir, base + ext)
    for (let i = 2; existsSync(p); i++) p = join(dir, `${base} (${i})${ext}`)
    return p
  }

  /** Linhas vazias das tabelas chave-valor não vão para o arquivo. */
  private clean(req: RequestModel): RequestModel {
    return { ...req, params: compactRows(req.params), headers: compactRows(req.headers), body: { ...req.body, form: compactRows(req.body.form) } }
  }

  saveRequest(id: string, req: RequestModel): string {
    const abs = this.safe(id)
    writeJson(abs, this.clean(req))
    return id
  }

  createRequest(folderId: string, req: RequestModel): string {
    const dir = this.safe(folderId)
    if (!statSync(dir).isDirectory()) throw new Error('Destino não é uma pasta')
    const abs = this.uniquePath(dir, sanitize(req.name), REQ_EXT)
    writeJson(abs, this.clean(req))
    return this.idOf(abs)
  }

  createFolder(parentId: string, name: string): string {
    const dir = parentId ? this.safe(parentId) : this.colRoot
    const abs = this.uniquePath(dir, sanitize(name))
    mkdirSync(abs, { recursive: true })
    if (!parentId) writeJson(join(abs, COL_META), { variables: [] })
    return this.idOf(abs)
  }

  deleteNode(id: string): void {
    const abs = this.safe(id)
    if (abs === this.colRoot) throw new Error('Caminho inválido')
    rmSync(abs, { recursive: true, force: true })
  }

  renameNode(id: string, newName: string): string {
    const abs = this.safe(id)
    if (abs === this.colRoot) throw new Error('Caminho inválido')
    const isReq = abs.endsWith(REQ_EXT)
    const target = this.uniquePath(dirname(abs), sanitize(newName), isReq ? REQ_EXT : '')
    if (isReq) {
      const req = readJson<RequestModel>(abs, emptyRequest())
      req.name = newName
      writeJson(abs, req)
    }
    renameSync(abs, target)
    return this.idOf(target)
  }

  moveNode(id: string, targetFolderId: string): string {
    const src = this.safe(id)
    const dstDir = targetFolderId ? this.safe(targetFolderId) : this.colRoot
    if (src === this.colRoot) throw new Error('Caminho inválido')
    if (dstDir === src || dstDir.startsWith(src + sep)) throw new Error('Não é possível mover para dentro de si mesmo')
    if (dirname(src) === dstDir) return id
    const isReq = src.endsWith(REQ_EXT)
    const name = basename(src)
    const target = this.uniquePath(dstDir, isReq ? name.slice(0, -REQ_EXT.length) : name, isReq ? REQ_EXT : '')
    renameSync(src, target)
    return this.idOf(target)
  }

  setCollectionVars(colId: string, vars: VarEntry[]): void {
    writeJson(join(this.safe(colId), COL_META), { variables: this.encodeVars(vars) })
  }

  /* ---------- importação / exportação ---------- */

  importCollection(c: ImportedCollection): string {
    const rootId = this.createFolder('', c.name)
    this.setCollectionVars(rootId, c.variables)
    const write = (parentId: string, nodes: ImportNode[]): void => {
      for (const n of nodes) {
        if (n.type === 'folder') write(this.createFolder(parentId, n.name), n.children)
        else this.createRequest(parentId, n.request)
      }
    }
    write(rootId, c.children)
    return rootId
  }

  exportCollection(colId: string): ImportedCollection {
    const walk = (nodes: TreeNode[]): ImportNode[] =>
      nodes.map((n): ImportNode =>
        n.type === 'folder' ? { type: 'folder', name: n.name, children: walk(n.children ?? []) } : { type: 'request', request: n.request! }
      )
    const col = this.tree().find((n) => n.id === colId)
    if (!col) throw new Error('Coleção não encontrada')
    return { name: col.name, variables: col.variables ?? [], children: walk(col.children ?? []) }
  }

  /* ---------- ambientes ---------- */

  private envPath(name: string): string {
    return join(this.root, 'environments', sanitize(name) + '.json')
  }

  listEnvs(): Environment[] {
    const dir = join(this.root, 'environments')
    return readdirSync(dir)
      .filter((f) => f.endsWith('.json') && f !== '_globals.json')
      .map((f) => {
        const e = readJson<Environment>(join(dir, f), { name: f.slice(0, -5), variables: [] })
        return { name: e.name || f.slice(0, -5), order: e.order, variables: this.decodeVars(e.variables ?? []) }
      })
      .sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) || a.name.localeCompare(b.name))
  }

  saveEnv(env: Environment, oldName?: string): void {
    // preserva a posição ao salvar/renomear (a UI não envia `order`)
    const prev = readJson<Partial<Environment>>(this.envPath(oldName ?? env.name), {})
    const order = env.order ?? prev.order
    if (oldName && oldName !== env.name && existsSync(this.envPath(oldName))) rmSync(this.envPath(oldName))
    writeJson(this.envPath(env.name), { name: env.name, ...(order !== undefined ? { order } : {}), variables: this.encodeVars(env.variables) })
  }

  deleteEnv(name: string): void {
    rmSync(this.envPath(name), { force: true })
  }

  getGlobals(): VarEntry[] {
    return this.decodeVars(readJson<{ variables: VarEntry[] }>(join(this.root, 'environments', '_globals.json'), { variables: [] }).variables)
  }

  saveGlobals(vars: VarEntry[]): void {
    writeJson(join(this.root, 'environments', '_globals.json'), { variables: this.encodeVars(vars) })
  }

  /* ---------- regras ---------- */

  listRules(): Rule[] {
    const dir = join(this.root, 'rules')
    return readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => readJson<Rule | null>(join(dir, f), null))
      .filter((r): r is Rule => !!r && !!r.id)
      .sort((a, b) => a.name.localeCompare(b.name))
  }

  saveRule(rule: Rule): Rule {
    const r = { ...rule, id: rule.id || randomUUID() }
    writeJson(join(this.root, 'rules', r.id + '.json'), r)
    return r
  }

  deleteRule(id: string): void {
    rmSync(join(this.root, 'rules', basename(id) + '.json'), { force: true })
  }

  /* ---------- histórico (opcional) ---------- */

  loadHistory(): unknown[] {
    return readJson<unknown[]>(join(this.root, 'history.json'), [])
  }

  saveHistory(items: unknown[]): void {
    writeJson(join(this.root, 'history.json'), items)
  }
}
