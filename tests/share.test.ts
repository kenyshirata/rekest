import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decryptCollection, encryptCollection } from '../src/main/storage/share'
import { emptyRequest } from '../src/shared/types'

const col = {
  name: 'Minha API',
  variables: [{ key: 'k', value: 'segredo-real', enabled: true, secret: true }, { key: 'v', value: '1', enabled: true }],
  children: [{ type: 'folder' as const, name: 'F', children: [{ type: 'request' as const, request: { ...emptyRequest(), name: 'r', url: '{{base_url}}/x' } }] }]
}

test('ida e volta com a senha certa; segredos removidos', async () => {
  const file = await encryptCollection(col, 'senha-forte-123')
  assert.ok(!file.includes('Minha API') && !file.includes('base_url') && !file.includes('segredo-real'))
  const back = await decryptCollection(file, 'senha-forte-123')
  assert.equal(back.name, 'Minha API')
  assert.equal(back.variables[0].value, '')
  assert.equal(back.variables[1].value, '1')
  assert.equal((back.children[0] as any).children[0].request.url, '{{base_url}}/x')
})

test('senha errada e arquivo adulterado falham', async () => {
  const file = await encryptCollection(col, 'senha-forte-123')
  await assert.rejects(decryptCollection(file, 'outra-senha-1'), /Senha incorreta/)
  const env = JSON.parse(file); env.data = Buffer.from('xx' + Buffer.from(env.data, 'base64').toString('latin1'), 'latin1').toString('base64')
  await assert.rejects(decryptCollection(JSON.stringify(env), 'senha-forte-123'), /Senha incorreta/)
  await assert.rejects(decryptCollection('lixo', 'x'), /inválido/)
})

test('senha curta é recusada', async () => {
  await assert.rejects(encryptCollection(col, 'curta'), /8 caracteres/)
})
