// End-to-end API tests: `npm run test:api` (starts the real server on a temp database).
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const port = 3900 + Math.floor(Math.random() * 90)
const base = `http://127.0.0.1:${port}`
const dir = mkdtempSync(join(tmpdir(), 'rc-test-'))
let server
const jar = { owner: '', staff: '' }

async function call(path, { method, body, as } = {}) {
  const res = await fetch(base + path, {
    method: method ?? (body ? 'POST' : 'GET'),
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(as ? { Cookie: jar[as] } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const cookie = res.headers.get('set-cookie')
  return { status: res.status, cookie: cookie?.split(';')[0], data: res.headers.get('content-type')?.includes('json') ? await res.json() : await res.text() }
}

before(async () => {
  server = spawn(process.execPath, ['--no-warnings', 'server/index.js'], {
    env: { ...process.env, PORT: String(port), DATABASE_PATH: join(dir, 'test.db'), ADMIN_EMAIL: 'owner@test.local', ADMIN_PASSWORD: 'OwnerPass123', SESSION_SECRET: 'test-secret' },
    stdio: 'ignore',
  })
  for (let i = 0; i < 50; i++) { try { if ((await fetch(`${base}/api/health`)).ok) return } catch {} await new Promise((r) => setTimeout(r, 100)) }
  throw new Error('server did not start')
})
after(() => { server?.kill(); rmSync(dir, { recursive: true, force: true }) })

test('public pages, robots and sitemap', async () => {
  assert.equal((await call('/api/health')).status, 200)
  assert.match((await call('/robots.txt')).data, /Disallow: \/workspace/)
  assert.match((await call('/sitemap.xml')).data, /services\/window-cleaning/)
})

test('enquiry validation and creation', async () => {
  const bad = await call('/api/enquiries', { body: { fullName: '', email: 'x' } })
  assert.equal(bad.status, 400)
  assert.ok(bad.data.errors.email && bad.data.errors.service)
  const ok = await call('/api/enquiries', { body: { fullName: 'Test Client', email: 'client@example.com', service: 'window', location: 'Sea Point' } })
  assert.equal(ok.status, 201)
  assert.match(ok.data.reference, /^ENQ-/)
})

test('staff area requires sign-in; wrong password rejected', async () => {
  assert.equal((await call('/api/staff/stats')).status, 401)
  assert.equal((await call('/api/auth/login', { body: { email: 'owner@test.local', password: 'nope' } })).status, 401)
  const login = await call('/api/auth/login', { body: { email: 'owner@test.local', password: 'OwnerPass123' } })
  assert.equal(login.status, 200)
  assert.equal(login.data.staff.role, 'owner')
  jar.owner = login.cookie
})

test('full sales flow: convert, quote, client accepts via link', async () => {
  const { data: { enquiries } } = await call('/api/staff/enquiries', { as: 'owner' })
  const conv = await call(`/api/staff/enquiries/${enquiries[0].id}/convert`, { method: 'POST', as: 'owner' })
  assert.equal(conv.status, 201)
  const quote = await call('/api/staff/quotations', { as: 'owner', body: { customerId: conv.data.customer.id, lines: [{ service: 'window', description: 'Facade', quantity: 2, unitPriceCents: 420000 }], discountBps: 500, vatBps: 1500 } })
  assert.equal(quote.data.quotation.totalCents, 917700)
  const token = quote.data.quotation.publicToken
  assert.equal((await call(`/api/quotes/${token}`)).status, 404, 'drafts are not public')
  await call(`/api/staff/quotations/${quote.data.quotation.id}`, { method: 'PATCH', as: 'owner', body: { status: 'sent' } })
  const view = await call(`/api/quotes/${token}`)
  assert.equal(view.data.quotation.status, 'viewed')
  assert.equal(view.data.quotation.customerEmail, undefined, 'no private fields leak')
  const accept = await call(`/api/quotes/${token}/respond`, { body: { decision: 'accept', name: 'Test Client' } })
  assert.equal(accept.data.quotation.status, 'accepted')
  assert.equal((await call(`/api/quotes/${token}/respond`, { body: { decision: 'decline', name: 'X' } })).status, 409)
})

test('team: owner adds staff, staff cannot manage team, password change signs out old sessions', async () => {
  const add = await call('/api/staff/team', { as: 'owner', body: { name: 'Sipho', email: 'sipho@test.local', password: 'StaffPass123', role: 'staff' } })
  assert.equal(add.status, 201)
  jar.staff = (await call('/api/auth/login', { body: { email: 'sipho@test.local', password: 'StaffPass123' } })).cookie
  assert.equal((await call('/api/staff/team', { as: 'staff', body: { name: 'X', email: 'x@test.local', password: 'xxxxxxxxxxxx' } })).status, 403)
  const oldCookie = jar.staff
  const change = await call('/api/staff/account/password', { as: 'staff', body: { currentPassword: 'StaffPass123', newPassword: 'NewStaffPass456' } })
  assert.equal(change.status, 200)
  jar.staff = oldCookie
  assert.equal((await call('/api/staff/stats', { as: 'staff' })).status, 401, 'old session revoked')
  await call(`/api/staff/team/${add.data.member.id}`, { method: 'PATCH', as: 'owner', body: { active: false } })
  assert.equal((await call('/api/auth/login', { body: { email: 'sipho@test.local', password: 'NewStaffPass456' } })).status, 401, 'disabled user cannot sign in')
})

test('cross-site writes are blocked', async () => {
  const res = await fetch(`${base}/api/staff/customers`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example', Cookie: jar.owner }, body: '{}' })
  assert.equal(res.status, 403)
})
