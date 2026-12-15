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

/** Seed or refresh the staff account from ADMIN_EMAIL / ADMIN_PASSWORD. */
export function ensureAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim()
  const password = process.env.ADMIN_PASSWORD
  if (!email || !password) {
    const count = db.prepare('SELECT COUNT(*) AS n FROM staff').get().n
    if (!count) console.warn('[auth] No staff account yet. Set ADMIN_EMAIL and ADMIN_PASSWORD to create one.')
    return
  }
  if (password.length < 10) { console.warn('[auth] ADMIN_PASSWORD must be at least 10 characters; staff account not updated.'); return }
  const existing = db.prepare('SELECT id, password_hash FROM staff WHERE email = ?').get(email)
  if (!existing) {
    db.prepare('INSERT INTO staff (email, name, password_hash) VALUES (?, ?, ?)').run(email, process.env.ADMIN_NAME || 'Staff', hashPassword(password))
    console.log(`[auth] Staff account created for ${email}`)
  } else if (!verifyPassword(password, existing.password_hash)) {
    db.prepare('UPDATE staff SET password_hash = ? WHERE id = ?').run(hashPassword(password), existing.id)
    console.log(`[auth] Staff password updated for ${email}`)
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
export const quoteOut = (r) => r && ({
  id: r.id, reference: r.reference, customerId: r.customer_id, customerName: r.customer_name, customerCompany: r.customer_company || '',
  customerEmail: r.customer_email, status: r.status, expiresAt: r.expires_at, lines: JSON.parse(r.lines), discountBps: r.discount_bps,
  vatBps: r.vat_bps, subtotal: r.subtotal, discountCents: r.discount_cents, vatCents: r.vat_cents, totalCents: r.total_cents,
  terms: r.terms || '', createdAt: r.created_at, updatedAt: r.updated_at,
})
