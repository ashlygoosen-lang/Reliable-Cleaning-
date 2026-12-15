import { customerCategories, enquiryStatuses, frequencies, quoteStatuses, serviceOptions, todayInCapeTown } from '../shared/business.js'

const services = serviceOptions.map((s) => s.value)
const str = (v) => (typeof v === 'string' ? v.trim() : '')
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length <= 254
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v

export class Invalid extends Error {
  constructor(errors, message = 'Check the highlighted fields and try again.') { super(message); this.errors = errors }
}

function finish(errors, data) {
  if (Object.keys(errors).length) throw new Invalid(errors)
  return data
}

export function enquiry(body) {
  const d = {
    fullName: str(body.fullName), company: str(body.company), email: str(body.email).toLowerCase(), phone: str(body.phone),
    service: str(body.service), location: str(body.location), preferredDate: str(body.date ?? body.preferredDate),
    frequency: str(body.frequency), requirements: str(body.requirements),
  }
  const e = {}
  if (!d.fullName) e.fullName = 'Enter your full name.'
  else if (d.fullName.length > 120) e.fullName = 'Use 120 characters or fewer.'
  if (d.company.length > 160) e.company = 'Use 160 characters or fewer.'
  if (!isEmail(d.email)) e.email = 'Enter a valid email address.'
  if (d.phone && !/^[+()\d\s-]{6,40}$/.test(d.phone)) e.phone = 'Enter a valid phone number.'
  if (!services.includes(d.service)) e.service = 'Choose a cleaning service.'
  if (!d.location) e.location = 'Enter the property location.'
  else if (d.location.length > 250) e.location = 'Use 250 characters or fewer.'
  if (d.preferredDate && (!isDate(d.preferredDate) || d.preferredDate < todayInCapeTown())) e.date = 'Choose today or a future date.'
  if (d.frequency && !frequencies.includes(d.frequency)) e.frequency = 'Choose a frequency from the list.'
  if (d.requirements.length > 2500) e.requirements = 'Use 2,500 characters or fewer.'
  return finish(e, d)
}

export function enquiryUpdate(body) {
  const d = {}, e = {}
  if ('status' in body) { if (!enquiryStatuses.includes(body.status)) e.status = 'Unknown status.'; else d.status = body.status }
  if ('internalNotes' in body) { const n = str(body.internalNotes); if (n.length > 5000) e.internalNotes = 'Too long.'; else d.internalNotes = n }
  return finish(e, d)
}

export function customer(body, partial = false) {
  const e = {}, d = {}
  const text = (key, max, required = false) => {
    if (partial && !(key in body)) return
    const v = str(body[key])
    if (required && !v) e[key] = 'Required.'
    else if (v.length > max) e[key] = `Use ${max} characters or fewer.`
    else d[key] = v
  }
  text('fullName', 120, true); text('company', 160); text('phone', 40); text('companyRegistration', 100)
  text('billingAddress', 1000); text('notes', 5000)
  if (!partial || 'email' in body) { const v = str(body.email).toLowerCase(); if (!isEmail(v)) e.email = 'Enter a valid email address.'; else d.email = v }
  if (!partial || 'category' in body) { if (!customerCategories.includes(body.category)) e.category = 'Choose a category.'; else d.category = body.category }
  if (!partial || 'properties' in body) {
    const list = Array.isArray(body.properties) ? body.properties.map((p) => str(typeof p === 'string' ? p : p?.address)).filter(Boolean) : []
    if (list.length > 50 || list.some((p) => p.length > 250)) e.properties = 'Up to 50 addresses of 250 characters each.'
    else d.properties = list.map((address) => ({ address }))
  }
  return finish(e, d)
}

const int = (v) => (typeof v === 'number' ? v : Number(v))
export function quotation(body, partial = false) {
  const e = {}, d = {}
  if (!partial || 'customerId' in body) { const id = int(body.customerId); if (!Number.isSafeInteger(id)) e.customerId = 'Choose a customer.'; else d.customerId = id }
  if (!partial || 'status' in body) { const s = body.status ?? 'draft'; if (!quoteStatuses.includes(s)) e.status = 'Unknown status.'; else d.status = s }
  if (!partial || 'expiresAt' in body) {
    const v = str(body.expiresAt) || new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10)
    if (!isDate(v)) e.expiresAt = 'Choose a valid expiry date.'; else d.expiresAt = v
  }
  if (!partial || 'lines' in body) {
    const lines = Array.isArray(body.lines) ? body.lines : []
    if (!lines.length || lines.length > 50) e.lines = 'Add between 1 and 50 line items.'
    else {
      d.lines = lines.map((l) => ({ service: str(l.service), description: str(l.description), quantity: int(l.quantity), unitPriceCents: int(l.unitPriceCents) }))
      if (d.lines.some((l) => !services.includes(l.service) || !l.description || l.description.length > 500 ||
        !Number.isSafeInteger(l.quantity) || l.quantity < 1 || l.quantity > 1000 ||
        !Number.isSafeInteger(l.unitPriceCents) || l.unitPriceCents < 0 || l.unitPriceCents > 100_000_000)) {
        e.lines = 'Each line needs a service, description, whole quantity (1–1000) and price.'
      }
    }
  }
  for (const key of ['discountBps', 'vatBps']) {
    if (partial && !(key in body)) continue
    const v = int(body[key] ?? 0)
    if (!Number.isSafeInteger(v) || v < 0 || v > 10000) e[key] = 'Enter a percentage between 0 and 100.'; else d[key] = v
  }
  if (!partial || 'terms' in body) { const t = str(body.terms); if (t.length > 5000) e.terms = 'Too long.'; else d.terms = t }
  return finish(e, d)
}
