import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'node:crypto'
import type { ImportedCollection } from '../../shared/postman'

/** Envelope de um arquivo .rekest: coleção cifrada com senha (scrypt + AES-256-GCM). */
interface Envelope {
  format: 'rekest-collection'
  version: 1
  kdf: { name: 'scrypt'; N: number; r: number; p: number; salt: string }
  cipher: { name: 'aes-256-gcm'; iv: string; tag: string }
  data: string
}

const N = 2 ** 15
const R = 8
const P = 1

const derive = (password: string, salt: Buffer, n = N, r = R, p = P): Promise<Buffer> =>
  new Promise((resolve, reject) =>
    scrypt(password, salt, 32, { N: n, r, p, maxmem: 256 * n * r }, (err, key) => (err ? reject(err) : resolve(key)))
  )

/** Valores secretos nunca saem do workspace: o compartilhamento leva apenas as chaves. */
const stripSecrets = (c: ImportedCollection): ImportedCollection => ({
  ...c,
  variables: c.variables.map((v) => (v.secret ? { ...v, value: '', secret: false, locked: false } : v))
})

export async function encryptCollection(col: ImportedCollection, password: string): Promise<string> {
  if (password.length < 8) throw new Error('A senha deve ter ao menos 8 caracteres')
  const salt = randomBytes(16)
  const iv = randomBytes(12)
  const key = await derive(password, salt)
  const c = createCipheriv('aes-256-gcm', key, iv)
  const data = Buffer.concat([c.update(JSON.stringify(stripSecrets(col)), 'utf8'), c.final()])
  const env: Envelope = {
    format: 'rekest-collection',
    version: 1,
    kdf: { name: 'scrypt', N, r: R, p: P, salt: salt.toString('base64') },
    cipher: { name: 'aes-256-gcm', iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64') },
    data: data.toString('base64')
  }
  return JSON.stringify(env, null, 2)
}

export async function decryptCollection(text: string, password: string): Promise<ImportedCollection> {
  let env: Envelope
  try {
    env = JSON.parse(text)
  } catch {
    throw new Error('Arquivo inválido')
  }
  if (env?.format !== 'rekest-collection' || env.version !== 1) throw new Error('Arquivo não é uma coleção Rekest')
  // limita o custo do KDF vindo do arquivo para evitar DoS por parâmetros enormes
  if (env.kdf.N > 2 ** 20 || env.kdf.r > 16 || env.kdf.p > 4) throw new Error('Parâmetros de criptografia inválidos')
  try {
    const key = await derive(password, Buffer.from(env.kdf.salt, 'base64'), env.kdf.N, env.kdf.r, env.kdf.p)
    const d = createDecipheriv('aes-256-gcm', key, Buffer.from(env.cipher.iv, 'base64'))
    d.setAuthTag(Buffer.from(env.cipher.tag, 'base64'))
    const plain = Buffer.concat([d.update(Buffer.from(env.data, 'base64')), d.final()]).toString('utf8')
    return JSON.parse(plain) as ImportedCollection
  } catch {
    throw new Error('Senha incorreta ou arquivo corrompido')
  }
}
