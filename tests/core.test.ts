import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveText, buildScope } from '../src/shared/vars'
import { buildPayload, appendQuery } from '../src/shared/payload'
import { ruleMatches } from '../src/shared/match'
import { emptyRequest } from '../src/shared/types'
import { fromPostman, toPostman } from '../src/shared/postman'

test('resolve {{base_url}}', () => {
  const r = resolveText('{{base_url}}/users', [{ base_url: 'https://api.test' }])
  assert.equal(r.text, 'https://api.test/users')
  assert.deepEqual(r.unresolved, [])
})

test('prioridade ambiente > coleção > global', () => {
  const r = resolveText('{{a}}', [{ a: 'env' }, { a: 'col' }, { a: 'glob' }])
  assert.equal(r.text, 'env')
  assert.equal(resolveText('{{a}}', [{}, { a: 'col' }, { a: 'glob' }]).text, 'col')
})

test('resolução em cadeia e ciclo', () => {
  assert.equal(resolveText('{{url}}', [{ url: '{{host}}/v1', host: 'h.com' }]).text, 'h.com/v1')
  const c = resolveText('{{a}}', [{ a: '{{b}}', b: '{{a}}' }])
  assert.deepEqual(c.unresolved, ['a'])
})

test('variável inexistente é reportada', () => {
  const r = resolveText('{{x}}', [{}])
  assert.equal(r.text, '{{x}}')
  assert.deepEqual(r.unresolved, ['x'])
})

test('scope ignora desabilitadas e bloqueadas', () => {
  const s = buildScope([
    { key: 'a', value: '1', enabled: true },
    { key: 'b', value: '2', enabled: false },
    { key: 'c', value: 'enc', enabled: true, locked: true }
  ])
  assert.deepEqual(s, { a: '1' })
})

test('payload: url, query codificada e bearer', () => {
  const req = { ...emptyRequest(), url: '{{base_url}}/s', params: [{ key: 'q', value: 'a b&c', enabled: true }] }
  req.auth = { type: 'bearer', token: 'tok', username: '', password: '' }
  const { payload } = buildPayload(req, [{ base_url: 'https://x.io' }])
  assert.equal(payload.url, 'https://x.io/s?q=a%20b%26c')
  assert.deepEqual(payload.headers, [{ key: 'Authorization', value: 'Bearer tok' }])
})

test('payload: basic auth', () => {
  const req = emptyRequest()
  req.url = 'h.com'
  req.auth = { type: 'basic', token: '', username: 'u', password: 'p' }
  const { payload } = buildPayload(req, [])
  assert.equal(payload.url, 'http://h.com')
  assert.equal(payload.headers[0].value, 'Basic ' + Buffer.from('u:p').toString('base64'))
})

test('appendQuery com query existente', () => {
  assert.equal(appendQuery('http://a/b?x=1', [{ key: 'y', value: '2' }]), 'http://a/b?x=1&y=2')
})

test('rules: wildcard, regex, método', () => {
  const w = { matchType: 'wildcard', pattern: 'http://api.test/users/*', method: 'ANY' } as const
  assert.ok(ruleMatches(w, 'GET', 'http://api.test/users/42?x=1'))
  assert.ok(!ruleMatches(w, 'GET', 'http://other/users/42'))
  assert.ok(ruleMatches({ matchType: 'regex', pattern: String.raw`/users/\d+$`, method: 'GET' }, 'GET', 'http://a/users/9'))
  assert.ok(!ruleMatches({ matchType: 'regex', pattern: 'x', method: 'POST' }, 'GET', 'x'))
  assert.ok(!ruleMatches({ matchType: 'regex', pattern: '(', method: 'ANY' }, 'GET', '('))
})

test('postman ida e volta', () => {
  const col = fromPostman({
    info: { name: 'C' },
    variable: [{ key: 'v', value: '1' }],
    item: [{ name: 'F', item: [{ name: 'r', request: { method: 'POST', url: { raw: 'http://a/b?x=1', query: [{ key: 'x', value: '1' }] }, header: [], body: { mode: 'raw', raw: '{"a":1}' } } }] }]
  })
  assert.equal(col.children[0].type, 'folder')
  const out = toPostman(col)
  assert.equal(out.item[0].item[0].request.method, 'POST')
  assert.throws(() => fromPostman({}))
})
