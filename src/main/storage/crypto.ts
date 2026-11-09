import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const PREFIX = 'enc:v1:'
const CHECK_TEXT = 'rekest-ok'

let key: Buffer | null = null

export const isEncrypted = (v: string): boolean => v.startsWith(PREFIX)
export const isUnlocked = (): boolean => key !== null
export const lock = (): void => {
  key = null
}

function encryptWith(k: Buffer, plain: string): string {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', k, iv)
  const data = Buffer.concat([c.update(plain, 'utf8'), c.final()])
  return PREFIX + [iv, c.getAuthTag(), data].map((b) => b.toString('base64')).join(':')
}

function decryptWith(k: Buffer, text: string): string {
  const [iv, tag, data] = text.slice(PREFIX.length).split(':').map((p) => Buffer.from(p, 'base64'))
  const d = createDecipheriv('aes-256-gcm', k, iv)
  d.setAuthTag(tag)
  return Buffer.concat([d.update(data), d.final()]).toString('utf8')
}

export const encrypt = (plain: string): string => {
  if (!key) throw new Error('Workspace bloqueado: informe a senha mestra')
  return encryptWith(key, plain)
}

export const decrypt = (text: string): string => {
  if (!key) throw new Error('Workspace bloqueado: informe a senha mestra')
  return decryptWith(key, text)
}

interface MasterFile {
  salt: string
  check: string
}

const masterPath = (ws: string) => join(ws, '.rekest', 'master.json')

export const hasMaster = (ws: string): boolean => existsSync(masterPath(ws))

/**
 * Deriva a chave (scrypt) da senha mestra. Na primeira vez a senha é definida;
 * depois é verificada contra um valor de teste cifrado. Retorna false se errada.
 */
export function unlock(ws: string, password: string): boolean {
  if (!password) return false
  const p = masterPath(ws)
  if (!existsSync(p)) {
    const salt = randomBytes(16)
    const k = scryptSync(password, salt, 32)
    mkdirSync(join(ws, '.rekest'), { recursive: true })
    const file: MasterFile = { salt: salt.toString('base64'), check: encryptWith(k, CHECK_TEXT) }
    writeFileSync(p, JSON.stringify(file, null, 2))
    key = k
    return true
  }
  const file = JSON.parse(readFileSync(p, 'utf8')) as MasterFile
  const k = scryptSync(password, Buffer.from(file.salt, 'base64'), 32)
  try {
    if (decryptWith(k, file.check) !== CHECK_TEXT) return false
  } catch {
    return false
  }
  key = k
  return true
}
