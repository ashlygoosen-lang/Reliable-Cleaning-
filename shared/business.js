// Shared between the Express API and the React client.
export const serviceOptions = [
  { value: 'window', label: 'Window Cleaning' },
  { value: 'office', label: 'Office Cleaning' },
  { value: 'home', label: 'Home Cleaning' },
  { value: 'general', label: 'General Cleaning' },
]
export const frequencies = ['One-off', 'Daily', 'Weekly', 'Fortnightly', 'Monthly', 'To be discussed']
export const enquiryStatuses = ['new', 'contacted', 'closed']
export const quoteStatuses = ['draft', 'sent', 'viewed', 'accepted', 'rejected', 'expired']
export const customerCategories = ['Residential', 'Corporate', 'Commercial property owner', 'Property management company', 'Office client', 'Residential complex']

export const serviceLabel = (value) => serviceOptions.find((s) => s.value === value)?.label ?? value

export const money = (cents) => new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR' }).format((cents || 0) / 100)

/** discount and vat are basis points (100 = 1%). All money in cents. */
export function quoteTotals(lines, discount, vat) {
  const subtotal = lines.reduce((sum, line) => sum + line.quantity * line.unitPriceCents, 0)
  const discountCents = Math.round((subtotal * discount) / 10000)
  const vatCents = Math.round(((subtotal - discountCents) * vat) / 10000)
  return { subtotal, discountCents, vatCents, totalCents: subtotal - discountCents + vatCents }
}

export const todayInCapeTown = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Johannesburg', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())

export const company = {
  brand: 'Reliable Cleaning',
  registered: 'QUNTA EXTREMELY RELIABLE CLEANING SERVICES (PTY) LTD',
  registration: '2026/798879/07',
}
