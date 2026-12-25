/* Accounts and sessions. Passwords are stored as scrypt hashes, sessions as SHA-256 digests. */
const crypto = require('node:crypto')
const { promisify } = require('node:util')

const SESSION_MS = 24 * 60 * 60 * 1000
const LOGIN_LIMIT = 12
const MINUTE = 60_000

const derive = promisify(crypto.scrypt)
const digest = (text) => crypto.createHash('sha256').update(text).digest('hex')
const hashPassword = (password, salt) => derive(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024 })

/* A refusal is safe to show to the person using Operant. */
class Refusal extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function createAccounts(db, worker) {
  db.exec(`CREATE TABLE IF NOT EXISTS users(email TEXT PRIMARY KEY, salt TEXT, hash BLOB, profile TEXT);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, email TEXT, expires INTEGER)`)
  const sql = {
    expire: db.prepare('DELETE FROM sessions WHERE expires<=?'),
    current: db.prepare('SELECT email,profile FROM users JOIN sessions USING(email) WHERE token=?'),
    logout: db.prepare('DELETE FROM sessions WHERE token=?'),
    save: db.prepare('UPDATE users SET profile=? WHERE email=?'),
    user: db.prepare('SELECT * FROM users WHERE email=?'),
    signup: db.prepare('INSERT OR IGNORE INTO users VALUES(?,?,?,?)'),
    login: db.prepare('INSERT INTO sessions VALUES(?,?,?)'),
  }
  let attempts = []

  async function signIn(url, data) {
    attempts = attempts.filter((at) => Date.now() - at < MINUTE)
    if (attempts.length >= LOGIN_LIMIT) throw new Refusal(429, 'Try again in one minute.')
    attempts.push(Date.now())

    const email = String(data.email).trim().toLowerCase()
    const { password } = data
    const usable = typeof password === 'string' && password.length >= 12 && password.length <= 256
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !usable) {
      throw new Refusal(400, 'Use a valid email and 12–256 password characters.')
    }
    const user = sql.user.get(email)
    const salt = user?.salt || crypto.randomBytes(16).toString('hex')
    // Hashed even for unknown emails, so the time taken does not reveal who has an account.
    const hash = await hashPassword(password, salt)

    let profile
    if (url === '/account/signup') {
      profile = { id: crypto.randomUUID(), name: email.split('@')[0].slice(0, 30) }
      if (!sql.signup.run(email, salt, hash, JSON.stringify(profile)).changes) {
        throw new Refusal(409, 'Account already exists. Log in to continue.')
      }
    } else {
      if (!user || !crypto.timingSafeEqual(hash, user.hash)) throw new Refusal(401, 'Check your email and password.')
      profile = JSON.parse(user.profile)
    }
    const key = crypto.randomBytes(32).toString('hex')
    sql.login.run(digest(key), email, Date.now() + SESSION_MS)
    return { key, profile }
  }

  return async function handle(request, response, send, { raw, data }) {
    const { url } = request
    const setCookie = (value, seconds) =>
      response.setHeader('Set-Cookie', `operant=${value}; Path=/account; HttpOnly; SameSite=Strict; Max-Age=${seconds}`)
    const token = digest((request.headers.cookie || '').match(/(?:^|; )operant=([a-f0-9]+)/)?.[1] || '')
    sql.expire.run(Date.now())
    const current = sql.current.get(token)
    const profile = current ? JSON.parse(current.profile) : null

    if (url.startsWith('/account/work/')) {
      if (!profile) throw new Refusal(401, 'Please sign in again.')
      return worker(url, profile, data, send)
    }
    if (url === '/account/me') return send(profile)
    if (url === '/account/logout') {
      sql.logout.run(token)
      setCookie('', 0)
      return send(null)
    }
    if (url === '/account/save') {
      if (!profile || data?.id !== profile.id) throw new Refusal(401, 'Sign in again to save changes.')
      sql.save.run(raw, current.email)
      worker.sync(data)
      return send(data)
    }
    if (url !== '/account/signup' && url !== '/account/login') return send({}, 404)
    const signedIn = await signIn(url, data ?? {})
    setCookie(signedIn.key, SESSION_MS / 1000)
    return send(signedIn.profile)
  }
}

module.exports = { createAccounts, Refusal }
