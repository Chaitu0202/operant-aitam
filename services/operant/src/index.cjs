/* Operant's local server: the page, accounts, drafting, Co-Operant and the Gotchi's voice.
   It answers this computer only. */
const http = require('node:http')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { DatabaseSync } = require('node:sqlite')
const { createAccounts, Refusal } = require('./accounts.cjs')
const createWorker = require('./worker.cjs')
const createCofounder = require('./cofounder-ai.cjs')
const createVoice = require('./gotchi-voice.cjs')

const PAGE = path.join(__dirname, '..', 'public', 'index.html')
const MAX_BODY = 500_000

async function readJson(request) {
  let raw = ''
  request.setEncoding('utf8')
  for await (const chunk of request) {
    raw += chunk
    if (raw.length > MAX_BODY) throw new Refusal(413, 'Workspace size limit reached.')
  }
  try {
    return { raw, data: JSON.parse(raw) }
  } catch {
    throw new Refusal(400, 'Unable to complete the request.')
  }
}

function createOperant({ dir, port }) {
  fs.mkdirSync(dir, { recursive: true })
  const config = path.join(dir, '.env.local')
  if (fs.existsSync(config)) process.loadEnvFile(config)

  const db = new DatabaseSync(path.join(dir, 'accounts.db'))
  const accounts = createAccounts(db, createWorker(db))
  const cofounder = createCofounder(config)
  const voice = createVoice()

  async function respond(request, response, send) {
    const own = server.address().port
    // Other websites cannot reach this server through a domain pointed at this computer.
    if (![`127.0.0.1:${own}`, `localhost:${own}`].includes(request.headers.host)) return send({}, 403)
    if (request.method === 'GET' && request.url === '/health') return send({ ok: true })
    if (request.method === 'GET' && request.url === '/') {
      if (!fs.existsSync(PAGE)) return send({ error: 'Build the page first: npm run build:operant in frontend.' }, 503)
      response.setHeader('Content-Type', 'text/html;charset=utf-8')
      return response.end(fs.readFileSync(PAGE))
    }
    const sameSite = request.headers.origin === `http://${request.headers.host}`
    if (request.method !== 'POST' || !sameSite || request.headers['content-type'] !== 'application/json') return send({}, 403)

    const body = await readJson(request)
    if (request.url.startsWith('/cofounder/')) return cofounder(request.url, body.data, send)
    if (request.url.startsWith('/voice/')) return voice(request.url, body.data, send)
    return accounts(request, response, send, body)
  }

  const server = http.createServer(async (request, response) => {
    const send = (value, status = 200) => {
      response.writeHead(status, { 'Content-Type': 'application/json' })
      response.end(JSON.stringify(value))
    }
    response.setHeader('Cache-Control', 'no-store')
    response.setHeader('X-Frame-Options', 'DENY')
    response.setHeader('X-Content-Type-Options', 'nosniff')
    response.setHeader('Referrer-Policy', 'no-referrer')
    try {
      await respond(request, response, send)
    } catch (problem) {
      // The rest of an oversized request is never read, so its connection cannot be used again.
      if (problem.status === 413) response.setHeader('Connection', 'close')
      if (problem instanceof Refusal) return send({ error: problem.message }, problem.status)
      // The message could hold account details, so only its kind is logged.
      console.error('Request failed:', problem?.name || 'Error')
      send({ error: 'Unable to complete the request.' }, 500)
    }
  })
  server.on('close', () => db.close())
  const start = () => new Promise((ready, fail) => server.once('error', fail).listen(port, '127.0.0.1', ready))
  return { server, start }
}

module.exports = { createOperant }

if (require.main === module) {
  const dir = process.env.OPERANT_DATA_DIR || path.join(process.env.LOCALAPPDATA || os.homedir(), 'OperantLocal')
  const port = Number(process.env.OPERANT_PORT) || 48125
  const { server, start } = createOperant({ dir, port })
  start().then(
    () => console.log(`Operant is running at http://127.0.0.1:${port}`),
    (problem) => {
      console.error(problem.code === 'EADDRINUSE' ? `Port ${port} is already in use.` : problem.message)
      process.exit(1)
    },
  )
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close(() => process.exit(0)))
}
