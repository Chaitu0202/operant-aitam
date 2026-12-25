/* The real server on a free port, with a temporary database. */
const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const http = require('node:http')
const os = require('node:os')
const path = require('node:path')
const { createOperant } = require('../src/index.cjs')

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'operant-'))
const { server, start } = createOperant({ dir, port: 0 })
let origin

before(async () => {
  await start()
  origin = `http://127.0.0.1:${server.address().port}`
})
after(async () => {
  server.closeAllConnections()
  await new Promise((done) => server.close(done))
  fs.rmSync(dir, { recursive: true, force: true })
})

const post = (url, body, headers = {}) =>
  fetch(origin + url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin, ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
const person = { email: 'founder@example.com', password: 'a-long-test-password' }

test('health answers', async () => {
  assert.deepEqual(await (await fetch(origin + '/health')).json(), { ok: true })
})

test('other websites and other host names are refused', async () => {
  assert.equal((await post('/account/me', {}, { Origin: 'https://elsewhere.example' })).status, 403)
  const status = await new Promise((done) =>
    http.get(origin + '/health', { headers: { Host: 'elsewhere.example' } }, (r) => done(r.resume().statusCode)))
  assert.equal(status, 403)
})

test('sign up, save, log out and log in', async () => {
  const made = await post('/account/signup', person)
  assert.equal(made.status, 200)
  const header = made.headers.get('set-cookie')
  assert.match(header, /HttpOnly; SameSite=Strict/)
  const cookie = header.split(';')[0], profile = await made.json()

  assert.equal((await post('/account/save', { ...profile, company: 'Sample' }, { Cookie: cookie })).status, 200)
  assert.equal((await (await post('/account/me', {}, { Cookie: cookie })).json()).company, 'Sample')
  assert.equal((await post('/account/save', { ...profile, id: 'someone-else' }, { Cookie: cookie })).status, 401)
  assert.equal((await post('/account/signup', person)).status, 409)
  assert.equal((await post('/account/login', { ...person, password: 'the-wrong-password' })).status, 401)

  await post('/account/logout', {}, { Cookie: cookie })
  assert.equal(await (await post('/account/me', {}, { Cookie: cookie })).json(), null)
  assert.equal((await post('/account/login', person)).status, 200)
})

test('bad input is refused without details', async () => {
  assert.equal((await post('/account/signup', { email: 'x', password: 'short' })).status, 400)
  assert.equal((await post('/account/me', '{not json')).status, 400)
  assert.equal((await post('/account/save', JSON.stringify({ x: 'y'.repeat(600_000) }))).status, 413)
  assert.equal((await post('/account/work/status', {})).status, 401)
})

test('repeated logins are slowed down', async () => {
  let last
  for (let i = 0; i < 13; i++) last = await post('/account/login', { email: 'x', password: 'short' })
  assert.equal(last.status, 429)
})
