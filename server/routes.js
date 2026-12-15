import { Router } from 'express'
import { db, reference, newToken, hashPassword, verifyPassword, enquiryOut, customerOut, quoteOut, staffOut } from './db.js'
import { clearSession, currentStaff, issueSession, rateLimit, requireOwner, requireStaff } from './security.js'
import * as validate from './validate.js'
import { quoteTotals, serviceLabel, money, todayInCapeTown } from '../shared/business.js'
import { notifyNewEnquiry } from './notify.js'

export const api = Router()
const now = () => new Date().toISOString()
const fail = (res, status, message, errors) => res.status(status).json({ ok: false, message, ...(errors ? { errors } : {}) })
const tx = (fn) => { db.exec('BEGIN'); try { const r = fn(); db.exec('COMMIT'); return r } catch (e) { db.exec('ROLLBACK'); throw e } }

api.get('/health', (_req, res) => res.json({ ok: true, time: now() }))

/* ---------------- Public enquiry ---------------- */
api.post('/enquiries',
  rateLimit({ windowMs: 10 * 60_000, max: 6, message: 'Too many enquiries from this connection. Please try again in a few minutes.' }),
  (req, res) => {
    // Honeypot: real people never fill the hidden "website" field.
    if (typeof req.body?.website === 'string' && req.body.website.trim()) return res.json({ ok: true, message: 'Your enquiry was received.' })
    const d = validate.enquiry(req.body ?? {})
    const { lastInsertRowid } = db.prepare(`INSERT INTO enquiries (full_name, company, email, phone, service, location, preferred_date, frequency, requirements)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(d.fullName, d.company, d.email, d.phone, d.service, d.location, d.preferredDate, d.frequency, d.requirements)
    notifyNewEnquiry({ id: Number(lastInsertRowid), ...d, serviceName: serviceLabel(d.service) }).catch((e) => console.error('[notify]', e.message))
    res.status(201).json({ ok: true, reference: `ENQ-${String(lastInsertRowid).padStart(5, '0')}`, message: 'Your enquiry was received. The Reliable Cleaning team will review it and get back to you.' })
  })


/* ---------------- Public quotation link (for the client) ---------------- */
const publicQuote = (row) => {
  const q = quoteOut(row)
  const expired = !['accepted', 'rejected'].includes(q.status) && q.expiresAt < todayInCapeTown()
  return { reference: q.reference, status: expired ? 'expired' : q.status, expiresAt: q.expiresAt, createdAt: q.createdAt, customerName: q.customerName,
    customerCompany: q.customerCompany, lines: q.lines, discountBps: q.discountBps, vatBps: q.vatBps, subtotal: q.subtotal, discountCents: q.discountCents,
    vatCents: q.vatCents, totalCents: q.totalCents, terms: q.terms, respondedAt: q.respondedAt, responseName: q.responseName }
}
const byToken = (token) => typeof token === 'string' && /^[A-Za-z0-9_-]{20,64}$/.test(token)
  ? db.prepare(`SELECT q.*, c.full_name AS customer_name, c.company AS customer_company, c.email AS customer_email FROM quotations q JOIN customers c ON c.id = q.customer_id WHERE q.public_token = ?`).get(token)
  : null
const quoteLimiter = rateLimit({ windowMs: 10 * 60_000, max: 60, message: 'Too many requests. Please try again shortly.' })
api.get('/quotes/:token', quoteLimiter, (req, res) => {
  const row = byToken(req.params.token)
  if (!row || row.status === 'draft') return fail(res, 404, 'This quotation link is not valid. Please contact Reliable Cleaning.')
  if (row.status === 'sent') {
    db.prepare(`UPDATE quotations SET status = 'viewed', viewed_at = ?, updated_at = ? WHERE id = ?`).run(now(), now(), row.id)
    row.status = 'viewed'
  }
  res.json({ ok: true, quotation: publicQuote(row) })
})
api.post('/quotes/:token/respond', quoteLimiter, (req, res) => {
  const row = byToken(req.params.token)
  if (!row || row.status === 'draft') return fail(res, 404, 'This quotation link is not valid.')
  const current = publicQuote(row)
  if (!['sent', 'viewed'].includes(current.status)) return fail(res, 409, current.status === 'expired' ? 'This quotation has expired. Please ask us for an updated quote.' : 'This quotation has already been answered.')
  const decision = req.body?.decision
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : ''
  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 1000) : ''
  if (!['accept', 'decline'].includes(decision)) return fail(res, 400, 'Choose accept or decline.')
  if (!name || name.length > 120) return fail(res, 400, 'Enter your full name.', { name: 'Enter your full name.' })
  db.prepare(`UPDATE quotations SET status = ?, responded_at = ?, response_name = ?, response_note = ?, updated_at = ? WHERE id = ?`)
    .run(decision === 'accept' ? 'accepted' : 'rejected', now(), name, note, now(), row.id)
  res.json({ ok: true, quotation: publicQuote(byToken(req.params.token)) })
})

/* ---------------- Auth ---------------- */
api.post('/auth/login', rateLimit({ windowMs: 15 * 60_000, max: 10, message: 'Too many sign-in attempts. Try again in 15 minutes.' }), (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim() : ''
  const password = typeof req.body?.password === 'string' ? req.body.password : ''
  const staff = email && db.prepare('SELECT * FROM staff WHERE email = ?').get(email)
  if (!staff || !staff.active || !verifyPassword(password, staff.password_hash)) return fail(res, 401, 'Email or password is incorrect.')
  issueSession(res, staff)
  res.json({ ok: true, staff: { id: staff.id, email: staff.email, name: staff.name, role: staff.role } })
})
api.post('/auth/logout', (_req, res) => { clearSession(res); res.json({ ok: true }) })
api.get('/auth/me', (req, res) => res.json({ ok: true, staff: currentStaff(req) }))

/* ---------------- Staff area ---------------- */
const staff = Router()
api.use('/staff', requireStaff, staff)

staff.get('/stats', (_req, res) => {
  const one = (sql) => db.prepare(sql).get()
  const pipeline = db.prepare('SELECT status, COUNT(*) AS n, COALESCE(SUM(total_cents),0) AS value FROM quotations GROUP BY status').all()
  res.json({
    ok: true,
    newEnquiries: one(`SELECT COUNT(*) n FROM enquiries WHERE status = 'new'`).n,
    totalEnquiries: one('SELECT COUNT(*) n FROM enquiries').n,
    customers: one('SELECT COUNT(*) n FROM customers').n,
    quotations: one('SELECT COUNT(*) n FROM quotations').n,
    openQuoteValue: one(`SELECT COALESCE(SUM(total_cents),0) v FROM quotations WHERE status IN ('draft','sent','viewed')`).v,
    acceptedValue: one(`SELECT COALESCE(SUM(total_cents),0) v FROM quotations WHERE status = 'accepted'`).v,
    pipeline,
    byService: db.prepare('SELECT service, COUNT(*) AS n FROM enquiries GROUP BY service').all(),
  })
})

const enquirySelect = `SELECT e.*, c.id AS customer_id FROM enquiries e LEFT JOIN customers c ON c.source_enquiry = e.id`
function enquiryFilter(query) {
  const q = typeof query.q === 'string' ? query.q.trim().slice(0, 120) : ''
  const status = ['new', 'contacted', 'closed', 'converted'].includes(query.status) ? query.status : ''
  const where = [], params = []
  if (q) { where.push('(e.full_name LIKE ? OR e.company LIKE ? OR e.email LIKE ? OR e.location LIKE ?)'); params.push(...Array(4).fill(`%${q}%`)) }
  if (status === 'converted') where.push('c.id IS NOT NULL')
  else if (status) { where.push('e.status = ? AND c.id IS NULL'); params.push(status) }
  return { sql: where.length ? ` WHERE ${where.join(' AND ')}` : '', params }
}
staff.get('/enquiries', (req, res) => {
  const { sql, params } = enquiryFilter(req.query)
  const rows = db.prepare(`${enquirySelect}${sql} ORDER BY e.created_at DESC LIMIT 200`).all(...params)
  res.json({ ok: true, enquiries: rows.map(enquiryOut) })
})
staff.get('/enquiries.csv', (req, res) => {
  const { sql, params } = enquiryFilter(req.query)
  const rows = db.prepare(`${enquirySelect}${sql} ORDER BY e.created_at DESC`).all(...params).map(enquiryOut)
  const cols = ['id', 'createdAt', 'fullName', 'company', 'email', 'phone', 'service', 'location', 'preferredDate', 'frequency', 'status', 'requirements']
  const cell = (v) => { const s = String(v ?? ''); const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; return `"${safe.replace(/"/g, '""')}"` }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader('Content-Disposition', 'attachment; filename="reliable-cleaning-enquiries.csv"')
  res.send([cols.join(','), ...rows.map((r) => cols.map((c) => cell(c === 'service' ? serviceLabel(r[c]) : r[c])).join(','))].join('\r\n'))
})
staff.get('/enquiries/:id', (req, res) => {
  const row = db.prepare(`${enquirySelect} WHERE e.id = ?`).get(Number(req.params.id))
  row ? res.json({ ok: true, enquiry: enquiryOut(row) }) : fail(res, 404, 'Enquiry not found.')
})
staff.patch('/enquiries/:id', (req, res) => {
  const d = validate.enquiryUpdate(req.body ?? {})
  const id = Number(req.params.id)
  if (!db.prepare('SELECT id FROM enquiries WHERE id = ?').get(id)) return fail(res, 404, 'Enquiry not found.')
  if ('status' in d) db.prepare('UPDATE enquiries SET status = ?, updated_at = ? WHERE id = ?').run(d.status, now(), id)
  if ('internalNotes' in d) db.prepare('UPDATE enquiries SET internal_notes = ?, updated_at = ? WHERE id = ?').run(d.internalNotes, now(), id)
  res.json({ ok: true, enquiry: enquiryOut(db.prepare(`${enquirySelect} WHERE e.id = ?`).get(id)) })
})
staff.post('/enquiries/:id/convert', (req, res) => {
  const lead = db.prepare('SELECT * FROM enquiries WHERE id = ?').get(Number(req.params.id))
  if (!lead || lead.status === 'closed') return fail(res, 400, 'This enquiry is no longer open.')
  if (db.prepare('SELECT id FROM customers WHERE source_enquiry = ?').get(lead.id)) return fail(res, 409, 'A customer already exists for this enquiry.')
  const customer = tx(() => {
    const { lastInsertRowid } = db.prepare(`INSERT INTO customers (reference, full_name, company, email, phone, category, properties, source_enquiry)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(reference('CUS'), lead.full_name, lead.company, lead.email, lead.phone,
      lead.company ? 'Corporate' : 'Residential', JSON.stringify([{ address: lead.location }]), lead.id)
    db.prepare(`UPDATE enquiries SET status = 'contacted', updated_at = ? WHERE id = ? AND status = 'new'`).run(now(), lead.id)
    return db.prepare('SELECT * FROM customers WHERE id = ?').get(lastInsertRowid)
  })
  res.status(201).json({ ok: true, message: 'Customer created.', customer: customerOut(customer) })
})


/* Own account + team */
staff.post('/account/password', (req, res) => {
  const current = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : ''
  const next = typeof req.body?.newPassword === 'string' ? req.body.newPassword : ''
  const row = db.prepare('SELECT * FROM staff WHERE id = ?').get(req.staff.id)
  if (!verifyPassword(current, row.password_hash)) return fail(res, 400, 'Your current password is incorrect.', { currentPassword: 'Incorrect password.' })
  if (next.length < 10 || next.length > 200) return fail(res, 400, 'Use at least 10 characters.', { newPassword: 'Use at least 10 characters.' })
  db.prepare('UPDATE staff SET password_hash = ? WHERE id = ?').run(hashPassword(next), row.id)
  issueSession(res, db.prepare('SELECT * FROM staff WHERE id = ?').get(row.id))
  res.json({ ok: true, message: 'Password changed. Other devices have been signed out.' })
})
staff.get('/team', (_req, res) => res.json({ ok: true, team: db.prepare('SELECT * FROM staff ORDER BY role DESC, name').all().map(staffOut) }))
staff.post('/team', requireOwner, (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : ''
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  const password = typeof req.body?.password === 'string' ? req.body.password : ''
  const role = req.body?.role === 'owner' ? 'owner' : 'staff'
  const errors = {}
  if (!name || name.length > 120) errors.name = 'Enter a name.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email.'
  if (password.length < 10) errors.password = 'Use at least 10 characters.'
  if (Object.keys(errors).length) return fail(res, 400, 'Check the highlighted fields.', errors)
  if (db.prepare('SELECT id FROM staff WHERE email = ?').get(email)) return fail(res, 409, 'A team member with that email already exists.', { email: 'Already in use.' })
  const { lastInsertRowid } = db.prepare('INSERT INTO staff (email, name, password_hash, role) VALUES (?, ?, ?, ?)').run(email, name, hashPassword(password), role)
  res.status(201).json({ ok: true, member: staffOut(db.prepare('SELECT * FROM staff WHERE id = ?').get(lastInsertRowid)) })
})
staff.patch('/team/:id', requireOwner, (req, res) => {
  const id = Number(req.params.id)
  const row = db.prepare('SELECT * FROM staff WHERE id = ?').get(id)
  if (!row) return fail(res, 404, 'Team member not found.')
  if (id === req.staff.id && (req.body?.active === false || req.body?.role === 'staff')) return fail(res, 400, 'You cannot remove your own owner access.')
  if (typeof req.body?.active === 'boolean') db.prepare('UPDATE staff SET active = ? WHERE id = ?').run(req.body.active ? 1 : 0, id)
  if (['owner', 'staff'].includes(req.body?.role)) db.prepare('UPDATE staff SET role = ? WHERE id = ?').run(req.body.role, id)
  if (typeof req.body?.password === 'string') {
    if (req.body.password.length < 10) return fail(res, 400, 'Use at least 10 characters.', { password: 'Use at least 10 characters.' })
    db.prepare('UPDATE staff SET password_hash = ? WHERE id = ?').run(hashPassword(req.body.password), id)
  }
  res.json({ ok: true, member: staffOut(db.prepare('SELECT * FROM staff WHERE id = ?').get(id)) })
})

/* Customers */
staff.get('/customers', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : ''
  const rows = db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM quotations q WHERE q.customer_id = c.id) AS quote_count FROM customers c
    ${q ? 'WHERE c.full_name LIKE ? OR c.company LIKE ? OR c.email LIKE ? OR c.reference LIKE ?' : ''} ORDER BY c.created_at DESC LIMIT 500`)
    .all(...(q ? Array(4).fill(`%${q}%`) : []))
  res.json({ ok: true, customers: rows.map(customerOut) })
})
staff.post('/customers', (req, res) => {
  const d = validate.customer(req.body ?? {})
  const { lastInsertRowid } = db.prepare(`INSERT INTO customers (reference, full_name, company, email, phone, category, company_registration, billing_address, properties, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(reference('CUS'), d.fullName, d.company, d.email, d.phone, d.category, d.companyRegistration, d.billingAddress, JSON.stringify(d.properties), d.notes)
  res.status(201).json({ ok: true, customer: customerOut(db.prepare('SELECT * FROM customers WHERE id = ?').get(lastInsertRowid)) })
})
staff.get('/customers/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM customers WHERE id = ?').get(Number(req.params.id))
  if (!row) return fail(res, 404, 'Customer not found.')
  const quotes = db.prepare(`SELECT q.*, c.full_name AS customer_name, c.company AS customer_company, c.email AS customer_email FROM quotations q JOIN customers c ON c.id = q.customer_id WHERE q.customer_id = ? ORDER BY q.created_at DESC`).all(row.id)
  res.json({ ok: true, customer: customerOut(row), quotations: quotes.map(quoteOut) })
})
const customerColumns = { fullName: 'full_name', company: 'company', email: 'email', phone: 'phone', category: 'category', companyRegistration: 'company_registration', billingAddress: 'billing_address', notes: 'notes', properties: 'properties' }
staff.patch('/customers/:id', (req, res) => {
  const id = Number(req.params.id)
  if (!db.prepare('SELECT id FROM customers WHERE id = ?').get(id)) return fail(res, 404, 'Customer not found.')
  const d = validate.customer(req.body ?? {}, true)
  const keys = Object.keys(d)
  if (keys.length) db.prepare(`UPDATE customers SET ${keys.map((k) => `${customerColumns[k]} = ?`).join(', ')}, updated_at = ? WHERE id = ?`)
    .run(...keys.map((k) => (k === 'properties' ? JSON.stringify(d[k]) : d[k])), now(), id)
  res.json({ ok: true, customer: customerOut(db.prepare('SELECT * FROM customers WHERE id = ?').get(id)) })
})

/* Quotations */
const quoteSelect = `SELECT q.*, c.full_name AS customer_name, c.company AS customer_company, c.email AS customer_email FROM quotations q JOIN customers c ON c.id = q.customer_id`
staff.get('/quotations', (req, res) => {
  const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : null
  const rows = db.prepare(`${quoteSelect} ${status ? 'WHERE q.status = ?' : ''} ORDER BY q.created_at DESC LIMIT 500`).all(...(status ? [status] : []))
  res.json({ ok: true, quotations: rows.map(quoteOut) })
})
staff.get('/quotations/:id', (req, res) => {
  const row = db.prepare(`${quoteSelect} WHERE q.id = ?`).get(Number(req.params.id))
  row ? res.json({ ok: true, quotation: quoteOut(row) }) : fail(res, 404, 'Quotation not found.')
})
staff.post('/quotations', (req, res) => {
  const d = validate.quotation(req.body ?? {})
  if (!db.prepare('SELECT id FROM customers WHERE id = ?').get(d.customerId)) return fail(res, 400, 'Choose an existing customer.', { customerId: 'Choose an existing customer.' })
  const t = quoteTotals(d.lines, d.discountBps, d.vatBps)
  const { lastInsertRowid } = db.prepare(`INSERT INTO quotations (reference, public_token, customer_id, status, expires_at, lines, discount_bps, vat_bps, subtotal, discount_cents, vat_cents, total_cents, terms)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(reference('QUO'), newToken(), d.customerId, d.status, d.expiresAt, JSON.stringify(d.lines), d.discountBps, d.vatBps, t.subtotal, t.discountCents, t.vatCents, t.totalCents, d.terms)
  res.status(201).json({ ok: true, message: `Quotation saved · ${money(t.totalCents)}`, quotation: quoteOut(db.prepare(`${quoteSelect} WHERE q.id = ?`).get(lastInsertRowid)) })
})
staff.patch('/quotations/:id', (req, res) => {
  const id = Number(req.params.id)
  const current = db.prepare('SELECT * FROM quotations WHERE id = ?').get(id)
  if (!current) return fail(res, 404, 'Quotation not found.')
  const d = validate.quotation(req.body ?? {}, true)
  if ('customerId' in d && !db.prepare('SELECT id FROM customers WHERE id = ?').get(d.customerId)) return fail(res, 400, 'Choose an existing customer.')
  const merged = {
    customerId: d.customerId ?? current.customer_id, status: d.status ?? current.status, expiresAt: d.expiresAt ?? current.expires_at,
    lines: d.lines ?? JSON.parse(current.lines), discountBps: d.discountBps ?? current.discount_bps, vatBps: d.vatBps ?? current.vat_bps,
    terms: d.terms ?? current.terms,
  }
  const t = quoteTotals(merged.lines, merged.discountBps, merged.vatBps)
  db.prepare(`UPDATE quotations SET customer_id=?, status=?, expires_at=?, lines=?, discount_bps=?, vat_bps=?, subtotal=?, discount_cents=?, vat_cents=?, total_cents=?, terms=?, updated_at=? WHERE id=?`)
    .run(merged.customerId, merged.status, merged.expiresAt, JSON.stringify(merged.lines), merged.discountBps, merged.vatBps, t.subtotal, t.discountCents, t.vatCents, t.totalCents, merged.terms, now(), id)
  res.json({ ok: true, quotation: quoteOut(db.prepare(`${quoteSelect} WHERE q.id = ?`).get(id)) })
})

/* Errors */
api.use((_req, res) => fail(res, 404, 'Not found.'))
// eslint-disable-next-line no-unused-vars
api.use((err, _req, res, _next) => {
  if (err instanceof validate.Invalid) return fail(res, 400, err.message, err.errors)
  if (err.type === 'entity.parse.failed') return fail(res, 400, 'Malformed JSON.')
  if (err.type === 'entity.too.large') return fail(res, 413, 'Request is too large.')
  console.error('[api]', err)
  fail(res, 500, 'Something went wrong. Please try again in a moment.')
})
