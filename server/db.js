import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto'

const file = resolve(process.env.DATABASE_PATH || './data/reliable-cleaning.db')
mkdirSync(dirname(file), { recursive: true })
export const db = new DatabaseSync(file)
db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS staff (
  id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, name TEXT NOT NULL,
  password_hash TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS enquiries (
  id INTEGER PRIMARY KEY, full_name TEXT NOT NULL, company TEXT, email TEXT NOT NULL, phone TEXT,
  service TEXT NOT NULL, location TEXT NOT NULL, preferred_date TEXT, frequency TEXT, requirements TEXT,
  status TEXT NOT NULL DEFAULT 'new', internal_notes TEXT, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS enquiries_status ON enquiries(status);
CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY, reference TEXT NOT NULL UNIQUE, full_name TEXT NOT NULL, company TEXT, email TEXT NOT NULL,
  phone TEXT, category TEXT NOT NULL, company_registration TEXT, billing_address TEXT, properties TEXT NOT NULL DEFAULT '[]',
  notes TEXT, source_enquiry INTEGER UNIQUE REFERENCES enquiries(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS quotations (
  id INTEGER PRIMARY KEY, reference TEXT NOT NULL UNIQUE, customer_id INTEGER NOT NULL REFERENCES customers(id),
  status TEXT NOT NULL DEFAULT 'draft', expires_at TEXT NOT NULL, lines TEXT NOT NULL, discount_bps INTEGER NOT NULL DEFAULT 0,
  vat_bps INTEGER NOT NULL DEFAULT 0, subtotal INTEGER NOT NULL, discount_cents INTEGER NOT NULL, vat_cents INTEGER NOT NULL,
  total_cents INTEGER NOT NULL, terms TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS quotations_customer ON quotations(customer_id);
`)

// Lightweight migrations for databases created by earlier versions
const columns = (table) => db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name)
const addColumn = (table, name, ddl) => { if (!columns(table).includes(name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${ddl}`) }
addColumn('staff', 'role', "TEXT NOT NULL DEFAULT 'staff'")
addColumn('staff', 'active', 'INTEGER NOT NULL DEFAULT 1')
addColumn('quotations', 'public_token', 'TEXT')
addColumn('quotations', 'viewed_at', 'TEXT')
addColumn('quotations', 'responded_at', 'TEXT')
addColumn('quotations', 'response_name', 'TEXT')
addColumn('quotations', 'response_note', 'TEXT')
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS quotations_token ON quotations(public_token)')
for (const { id } of db.prepare('SELECT id FROM quotations WHERE public_token IS NULL').all()) {
  db.prepare('UPDATE quotations SET public_token = ? WHERE id = ?').run(newToken(), id)
}

export function newToken() { return randomBytes(24).toString('base64url') }
export const reference = (prefix) => `${prefix}-${randomUUID().slice(0, 8).toUpperCase()}`

export function hashPassword(password) {
  const salt = randomBytes(16)
  return `${salt.toString('hex')}:${scryptSync(password, salt, 64).toString('hex')}`
}
export function verifyPassword(password, stored) {
  const [salt, hash] = String(stored).split(':')
  if (!salt || !hash) return false
  const test = scryptSync(password, Buffer.from(salt, 'hex'), 64)
  const known = Buffer.from(hash, 'hex')
  return known.length === test.length && timingSafeEqual(known, test)
}

/**
 * Bootstrap the owner account from ADMIN_EMAIL / ADMIN_PASSWORD.
 * Creates it if missing and always keeps it as an active owner. The password from the
 * environment is only applied on first creation, or when ADMIN_PASSWORD_RESET=true,
 * so a password changed in the workspace is not overwritten on every restart.
 */
export function ensureAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim()
  const password = process.env.ADMIN_PASSWORD
  if (!email || !password) {
    const count = db.prepare('SELECT COUNT(*) AS n FROM staff').get().n
    if (!count) console.warn('[auth] No staff account yet. Set ADMIN_EMAIL and ADMIN_PASSWORD to create one.')
    return
  }
  if (password.length < 10) { console.warn('[auth] ADMIN_PASSWORD must be at least 10 characters; owner account not changed.'); return }
  const existing = db.prepare('SELECT id FROM staff WHERE email = ?').get(email)
  if (!existing) {
    db.prepare("INSERT INTO staff (email, name, password_hash, role) VALUES (?, ?, ?, 'owner')").run(email, process.env.ADMIN_NAME || 'Owner', hashPassword(password))
    console.log(`[auth] Owner account created for ${email}`)
    return
  }
  db.prepare("UPDATE staff SET role = 'owner', active = 1 WHERE id = ?").run(existing.id)
  if (process.env.ADMIN_PASSWORD_RESET === 'true') {
    db.prepare('UPDATE staff SET password_hash = ? WHERE id = ?').run(hashPassword(password), existing.id)
    console.log(`[auth] Owner password reset from ADMIN_PASSWORD for ${email}. Remove ADMIN_PASSWORD_RESET now.`)
  }
}

// Row mappers -> camelCase JSON
export const enquiryOut = (r) => r && ({
  id: r.id, fullName: r.full_name, company: r.company || '', email: r.email, phone: r.phone || '', service: r.service,
  location: r.location, preferredDate: r.preferred_date || '', frequency: r.frequency || '', requirements: r.requirements || '',
  status: r.status, internalNotes: r.internal_notes || '', createdAt: r.created_at, updatedAt: r.updated_at,
  customerId: r.customer_id ?? null,
})
export const customerOut = (r) => r && ({
  id: r.id, reference: r.reference, fullName: r.full_name, company: r.company || '', email: r.email, phone: r.phone || '',
  category: r.category, companyRegistration: r.company_registration || '', billingAddress: r.billing_address || '',
  properties: JSON.parse(r.properties || '[]'), notes: r.notes || '', sourceEnquiry: r.source_enquiry,
  createdAt: r.created_at, updatedAt: r.updated_at, quoteCount: r.quote_count ?? undefined,
})
export const staffOut = (r) => r && ({ id: r.id, email: r.email, name: r.name, role: r.role, active: !!r.active, createdAt: r.created_at })
export const quoteOut = (r) => r && ({
  id: r.id, reference: r.reference, customerId: r.customer_id, customerName: r.customer_name, customerCompany: r.customer_company || '',
  customerEmail: r.customer_email, status: r.status, expiresAt: r.expires_at, lines: JSON.parse(r.lines), discountBps: r.discount_bps,
  vatBps: r.vat_bps, subtotal: r.subtotal, discountCents: r.discount_cents, vatCents: r.vat_cents, totalCents: r.total_cents,
  terms: r.terms || '', createdAt: r.created_at, updatedAt: r.updated_at, publicToken: r.public_token,
  viewedAt: r.viewed_at || '', respondedAt: r.responded_at || '', responseName: r.response_name || '', responseNote: r.response_note || '',
})
