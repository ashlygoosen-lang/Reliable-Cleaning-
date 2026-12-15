import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { db } from './db.js'

const secret = process.env.SESSION_SECRET || randomBytes(32).toString('hex')
if (!process.env.SESSION_SECRET) console.warn('[auth] SESSION_SECRET not set; sessions reset on every restart.')
const COOKIE = 'rc_session'
const MAX_AGE = 1000 * 60 * 60 * 12 // 12 hours
const production = process.env.NODE_ENV === 'production'

const sign = (value) => createHmac('sha256', secret).update(value).digest('base64url')

// Ties a session to the current password: changing the password signs out other sessions.
const passwordVersion = (hash) => createHmac('sha256', secret).update(String(hash)).digest('base64url').slice(0, 12)

export function issueSession(res, staff) {
  const payload = Buffer.from(JSON.stringify({ sub: staff.id, pv: passwordVersion(staff.password_hash), exp: Date.now() + MAX_AGE })).toString('base64url')
  res.cookie(COOKIE, `${payload}.${sign(payload)}`, { httpOnly: true, sameSite: 'lax', secure: production, maxAge: MAX_AGE, path: '/' })
}
export const clearSession = (res) => res.clearCookie(COOKIE, { path: '/' })

function readCookie(req) {
  const raw = req.headers.cookie?.split(';').map((c) => c.trim()).find((c) => c.startsWith(`${COOKIE}=`))
  return raw ? decodeURIComponent(raw.slice(COOKIE.length + 1)) : null
}

export function currentStaff(req) {
  const token = readCookie(req)
  if (!token) return null
  const [payload, signature] = token.split('.')
  if (!payload || !signature) return null
  const expected = Buffer.from(sign(payload))
  const given = Buffer.from(signature)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null
  try {
    const { sub, pv, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString())
    if (typeof exp !== 'number' || exp < Date.now()) return null
    const row = db.prepare('SELECT id, email, name, role, active, password_hash FROM staff WHERE id = ?').get(sub)
    if (!row || !row.active || pv !== passwordVersion(row.password_hash)) return null
    return { id: row.id, email: row.email, name: row.name, role: row.role }
  } catch { return null }
}

export function requireStaff(req, res, next) {
  const staff = currentStaff(req)
  if (!staff) return res.status(401).json({ ok: false, message: 'Staff sign-in is required.' })
  req.staff = staff
  next()
}

export function requireOwner(req, res, next) {
  if (req.staff?.role !== 'owner') return res.status(403).json({ ok: false, message: 'Only the account owner can manage the team.' })
  next()
}

/** Blocks cross-site state changes: JSON-only bodies + same-origin check. */
export function sameOrigin(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next()
  const origin = req.headers.origin
  if (origin) {
    try {
      if (new URL(origin).host !== req.headers.host) return res.status(403).json({ ok: false, message: 'Cross-origin request blocked.' })
    } catch { return res.status(403).json({ ok: false, message: 'Cross-origin request blocked.' }) }
  }
  if (req.headers['content-length'] !== '0' && req.body !== undefined && !req.is('application/json')) {
    return res.status(415).json({ ok: false, message: 'Send JSON.' })
  }
  next()
}

/** Small in-memory fixed-window limiter (single instance). */
export function rateLimit({ windowMs, max, message }) {
  const hits = new Map()
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (v.reset < now) hits.delete(k) }, windowMs).unref()
  return (req, res, next) => {
    const key = req.ip
    const now = Date.now()
    const entry = hits.get(key)
    if (!entry || entry.reset < now) { hits.set(key, { count: 1, reset: now + windowMs }); return next() }
    if (++entry.count > max) {
      res.setHeader('Retry-After', Math.ceil((entry.reset - now) / 1000))
      return res.status(429).json({ ok: false, message })
    }
    next()
  }
}
