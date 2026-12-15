import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { company, customerCategories, enquiryStatuses, money, quoteStatuses, quoteTotals, serviceLabel, serviceOptions } from '@shared/business.js'
import { request, type FieldErrors } from '../lib/api'

/* ---------- Types ---------- */
type Staff = { id: number; email: string; name: string; role: string }
type Member = Staff & { active: boolean; createdAt: string }
type Enquiry = { id: number; fullName: string; company: string; email: string; phone: string; service: string; location: string; preferredDate: string; frequency: string; requirements: string; status: string; internalNotes: string; createdAt: string; customerId: number | null }
type Customer = { id: number; reference: string; fullName: string; company: string; email: string; phone: string; category: string; companyRegistration: string; billingAddress: string; properties: { address: string }[]; notes: string; createdAt: string; quoteCount?: number }
type Line = { service: string; description: string; quantity: number; unitPriceCents: number }
type Quotation = { id: number; reference: string; customerId: number; customerName: string; customerCompany: string; customerEmail: string; status: string; expiresAt: string; lines: Line[]; discountBps: number; vatBps: number; subtotal: number; discountCents: number; vatCents: number; totalCents: number; terms: string; createdAt: string; publicToken: string; viewedAt: string; respondedAt: string; responseName: string; responseNote: string }
type Stats = { newEnquiries: number; totalEnquiries: number; customers: number; quotations: number; openQuoteValue: number; acceptedValue: number; pipeline: { status: string; n: number; value: number }[]; byService: { service: string; n: number }[] }

/* ---------- Shared styles (from the design) ---------- */
const panel = 'min-w-0 rounded-2xl border border-jade-line bg-white shadow-[0_6px_20px_#08291d08]'
const cell = 'px-4 py-3 text-sm sm:px-5'
const field = 'mt-1.5 block min-h-11 w-full min-w-0 rounded-lg border border-jade-field bg-white px-3 text-sm font-normal text-navy'
const badgeTone: Record<string, string> = {
  new: 'bg-jade text-jade-ink', contacted: 'bg-sage text-jade-deep', closed: 'bg-zinc-100 text-zinc-600', converted: 'bg-navy text-white',
  draft: 'bg-sage text-jade-deep', sent: 'bg-amber-100 text-amber-900', viewed: 'bg-sky-100 text-sky-900', accepted: 'bg-jade text-jade-ink',
  rejected: 'bg-red-100 text-red-800', expired: 'bg-zinc-100 text-zinc-600',
}
const Badge = ({ status }: { status: string }) => <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold capitalize ${badgeTone[status] ?? 'bg-sage text-jade-deep'}`}>{status}</span>
const date = (value: string) => value ? new Intl.DateTimeFormat('en-ZA', { dateStyle: 'medium', timeZone: 'Africa/Johannesburg' }).format(new Date(value)) : '—'
const icons = {
  overview: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  enquiries: 'M4 4h16l2 9v7H2v-7l2-9Zm-2 9h6l2 3h4l2-3h6',
  customers: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4m-4-12a4 4 0 0 1 0 8M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  quotations: 'M6 2h8l5 5v15H6zM14 2v6h5M9 12h7m-7 4h7',
  team: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1M19 8v6m3-3h-6',
}
function Glyph({ path }: { path: string }) {
  return <svg aria-hidden="true" className="size-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>
}
function Table({ columns, children }: { columns: string[]; children: ReactNode }) {
  return <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left"><thead className="border-y border-jade-line bg-paper text-muted"><tr>{columns.map((c) => <th scope="col" className={`${cell} font-semibold`} key={c}>{c}</th>)}</tr></thead><tbody className="divide-y divide-jade-line">{children}</tbody></table></div>
}
function Empty({ cols, children }: { cols: number; children: ReactNode }) {
  return <tr><td colSpan={cols} className={`${cell} py-8 text-center text-muted`}>{children}</td></tr>
}
function Err({ errors, name }: { errors: FieldErrors; name: string }) {
  return errors[name] ? <span className="mt-1 block text-xs font-semibold text-red-800">{errors[name]}</span> : null
}

/** Native <dialog> modal used for every editor. */
function Modal({ open, onClose, title, wide = false, children }: { open: boolean; onClose: () => void; title: string; wide?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close() }, [open])
  return <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) onClose() }} aria-label={title}
    className={`fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] ${wide ? 'max-w-3xl' : 'max-w-lg'} overflow-y-auto rounded-2xl bg-white p-5 text-navy shadow-xl backdrop:bg-navy/65 sm:p-6`}>
    {open && <><div className="mb-4 flex items-center justify-between gap-3"><h2 className="font-display text-xl font-extrabold">{title}</h2><button type="button" className="jade-outline shrink-0" onClick={onClose}>Close</button></div>{children}</>}
  </dialog>
}

/* ---------- Data hook ---------- */
function useData<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!path) return
    let live = true
    request<T>(path).then((r) => { if (!live) return; if (r.ok) { setData(r as T); setError('') } else setError(r.message) }).catch(() => live && setError('Could not reach the server.'))
    return () => { live = false }
  }, [path, tick])
  return { data, error, reload: useCallback(() => setTick((t) => t + 1), []) }
}

/* ---------- Quotation editor ---------- */
const blankLine = (service = 'window'): { service: string; description: string; quantity: string; price: string } => ({ service, description: '', quantity: '1', price: '' })
function QuoteForm({ customers, initial, presetCustomer, onSaved }: { customers: Customer[]; initial?: Quotation; presetCustomer?: number; onSaved: (q: Quotation, message: string) => void }) {
  const [customerId, setCustomerId] = useState(String(initial?.customerId ?? presetCustomer ?? customers[0]?.id ?? ''))
  const [lines, setLines] = useState(initial ? initial.lines.map((l) => ({ service: l.service, description: l.description, quantity: String(l.quantity), price: (l.unitPriceCents / 100).toFixed(2) })) : [blankLine()])
  const [discount, setDiscount] = useState(initial ? String(initial.discountBps / 100) : '0')
  const [vat, setVat] = useState(initial ? String(initial.vatBps / 100) : '0')
  const [expiresAt, setExpiresAt] = useState(initial?.expiresAt ?? new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10))
  const [terms, setTerms] = useState(initial?.terms ?? 'Quotation valid until the expiry date shown. Prices in South African Rand.')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [busy, setBusy] = useState(false)
  const parsed = lines.map((l) => ({ service: l.service, description: l.description.trim(), quantity: Math.round(Number(l.quantity) || 0), unitPriceCents: Math.round((Number(l.price) || 0) * 100) }))
  const totals = quoteTotals(parsed, Math.round(Number(discount) * 100) || 0, Math.round(Number(vat) * 100) || 0)
  const set = (i: number, key: keyof ReturnType<typeof blankLine>, value: string) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, [key]: value } : l)))
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true)
    const body = { customerId: Number(customerId), lines: parsed, discountBps: Math.round(Number(discount) * 100), vatBps: Math.round(Number(vat) * 100), expiresAt, terms }
    const r = await request<{ quotation: Quotation; message?: string }>(initial ? `/staff/quotations/${initial.id}` : '/staff/quotations', { method: initial ? 'PATCH' : 'POST', body }).catch((): { ok: false; message: string; errors?: FieldErrors } => ({ ok: false, message: 'Could not reach the server.' }))
    setBusy(false)
    if (r.ok) onSaved(r.quotation, initial ? 'Quotation updated.' : `Quotation ${r.quotation.reference} created.`)
    else setErrors({ form: r.message, ...(r.errors ?? {}) })
  }
  if (!customers.length) return <p className="text-sm text-muted">Create a customer first — convert an enquiry or add a customer.</p>
  return <form onSubmit={submit} className="grid gap-4">
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm font-bold">Customer<select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className={field}>{customers.map((c) => <option key={c.id} value={c.id}>{c.fullName}{c.company ? ` · ${c.company}` : ''}</option>)}</select><Err errors={errors} name="customerId" /></label>
      <label className="text-sm font-bold">Valid until<input type="date" required value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className={field} /><Err errors={errors} name="expiresAt" /></label>
    </div>
    <fieldset className="grid gap-3"><legend className="mb-2 text-sm font-bold">Line items</legend>
      {lines.map((line, i) => <div key={i} className="grid gap-2 rounded-xl border border-jade-line bg-paper p-3 sm:grid-cols-[1fr_1.4fr_.55fr_.8fr_auto] sm:items-end">
        <label className="text-xs font-bold">Service<select value={line.service} onChange={(e) => set(i, 'service', e.target.value)} className={field}>{serviceOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="text-xs font-bold">Description<input required maxLength={500} value={line.description} onChange={(e) => set(i, 'description', e.target.value)} placeholder="e.g. Exterior window clean" className={field} /></label>
        <label className="text-xs font-bold">Qty<input type="number" required min={1} max={1000} step={1} value={line.quantity} onChange={(e) => set(i, 'quantity', e.target.value)} className={field} /></label>
        <label className="text-xs font-bold">Unit price (R)<input type="number" required min={0} max={1000000} step={0.01} value={line.price} onChange={(e) => set(i, 'price', e.target.value)} className={field} /></label>
        <button type="button" disabled={lines.length === 1} aria-label={`Remove line ${i + 1}`} onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} className="min-h-11 rounded-lg px-3 text-sm font-bold text-red-800 hover:bg-red-50 disabled:opacity-30">Remove</button>
      </div>)}
      <Err errors={errors} name="lines" />
      <button type="button" disabled={lines.length >= 50} onClick={() => setLines((ls) => [...ls, blankLine(ls[ls.length - 1]?.service)])} className="jade-outline w-fit">+ Add line</button>
    </fieldset>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm font-bold">Discount (%)<input type="number" min={0} max={100} step={0.01} required value={discount} onChange={(e) => setDiscount(e.target.value)} className={field} /><Err errors={errors} name="discountBps" /></label>
      <label className="text-sm font-bold">VAT (%) <span className="font-normal text-muted">— 15% if VAT-registered</span><input type="number" min={0} max={100} step={0.01} required value={vat} onChange={(e) => setVat(e.target.value)} className={field} /><Err errors={errors} name="vatBps" /></label>
    </div>
    <label className="text-sm font-bold">Terms<textarea value={terms} maxLength={5000} onChange={(e) => setTerms(e.target.value)} className={`${field} min-h-20 py-2`} /></label>
    <dl className="grid grid-cols-2 gap-y-1 rounded-lg bg-sage p-3 text-sm" aria-live="polite">
      <dt>Subtotal</dt><dd className="text-right">{money(totals.subtotal)}</dd><dt>Discount</dt><dd className="text-right">−{money(totals.discountCents)}</dd><dt>VAT</dt><dd className="text-right">{money(totals.vatCents)}</dd><dt className="font-bold">Total</dt><dd className="text-right font-bold">{money(totals.totalCents)}</dd>
    </dl>
    {errors.form && <p role="alert" className="text-sm font-semibold text-red-800">{errors.form}</p>}
    <button disabled={busy} className="jade-action w-full">{busy ? 'Saving…' : initial ? 'Save changes' : 'Save quotation'}</button>
  </form>
}

/* ---------- Customer editor ---------- */
function CustomerForm({ initial, onSaved }: { initial?: Customer; onSaved: (c: Customer) => void }) {
  const [errors, setErrors] = useState<FieldErrors>({})
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true)
    const f = new FormData(e.currentTarget)
    const body = Object.fromEntries(['fullName', 'company', 'email', 'phone', 'category', 'companyRegistration', 'billingAddress', 'notes'].map((k) => [k, String(f.get(k) ?? '')]))
    const r = await request<{ customer: Customer }>(initial ? `/staff/customers/${initial.id}` : '/staff/customers', { method: initial ? 'PATCH' : 'POST', body: { ...body, properties: String(f.get('properties') ?? '').split('\n') } }).catch((): { ok: false; message: string; errors?: FieldErrors } => ({ ok: false, message: 'Could not reach the server.' }))
    setBusy(false)
    if (r.ok) onSaved(r.customer); else setErrors({ form: r.message, ...(r.errors ?? {}) })
  }
  const text = (name: keyof Customer, label: string, type = 'text', required = false) => <label className="text-sm font-bold">{label}{required && ' *'}<input name={name} type={type} required={required} defaultValue={String(initial?.[name] ?? '')} className={field} /><Err errors={errors} name={name} /></label>
  return <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
    {text('fullName', 'Full name', 'text', true)}{text('company', 'Company')}{text('email', 'Email', 'email', true)}{text('phone', 'Phone', 'tel')}
    <label className="text-sm font-bold">Category *<select name="category" defaultValue={initial?.category ?? 'Residential'} className={field}>{customerCategories.map((c) => <option key={c}>{c}</option>)}</select></label>
    {text('companyRegistration', 'Company registration')}
    <label className="text-sm font-bold sm:col-span-2">Property addresses <span className="font-normal text-muted">(one per line)</span><textarea name="properties" defaultValue={initial?.properties.map((p) => p.address).join('\n')} className={`${field} min-h-20 py-2`} /><Err errors={errors} name="properties" /></label>
    <label className="text-sm font-bold sm:col-span-2">Billing address<textarea name="billingAddress" defaultValue={initial?.billingAddress} className={`${field} min-h-16 py-2`} /></label>
    <label className="text-sm font-bold sm:col-span-2">Notes<textarea name="notes" defaultValue={initial?.notes} className={`${field} min-h-16 py-2`} /></label>
    {errors.form && <p role="alert" className="text-sm font-semibold text-red-800 sm:col-span-2">{errors.form}</p>}
    <button disabled={busy} className="jade-action sm:col-span-2">{busy ? 'Saving…' : initial ? 'Save customer' : 'Create customer'}</button>
  </form>
}

/* ---------- Views ---------- */
type Ctx = { flash: (m: string) => void; draftQuote: (customerId?: number) => void; version: number }

function Overview({ ctx }: { ctx: Ctx }) {
  const { data } = useData<Stats>(`/staff/stats?v=${ctx.version}`)
  const { data: enq } = useData<{ enquiries: Enquiry[] }>(`/staff/enquiries?v=${ctx.version}`)
  const { data: quotes } = useData<{ quotations: Quotation[] }>(`/staff/quotations?v=${ctx.version}`)
  const metrics = [
    ['New enquiries', data?.newEnquiries, '/workspace/enquiries'], ['Customer accounts', data?.customers, '/workspace/customers'],
    ['Quotations', data?.quotations, '/workspace/quotations'], ['Open quote value', data ? money(data.openQuoteValue) : undefined, '/workspace/quotations'],
  ] as const
  const maxService = Math.max(1, ...(data?.byService.map((s) => s.n) ?? [1]))
  return <>
    <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 xl:grid-cols-4">{metrics.map(([label, value, to]) => <Link key={label} to={to} className={`${panel} p-4 transition-colors hover:bg-sage sm:p-5`}><span className="block text-sm font-semibold text-muted">{label}</span><span className="mt-2 block font-display text-[clamp(1.25rem,3.5vw,1.9rem)] font-extrabold tracking-tight">{value ?? '—'}</span><span className="mt-2 block text-sm font-bold text-jade-deep">View records →</span></Link>)}</div>
    <div className="my-5 grid gap-4 xl:grid-cols-2">
      <section className={`${panel} p-5`}><h2 className="font-display text-xl font-extrabold">Quotation pipeline</h2><p className="mt-1 text-sm text-muted">Accepted to date: <strong className="text-navy">{money(data?.acceptedValue ?? 0)}</strong></p>
        <ul className="mt-5 space-y-4">{quoteStatuses.slice(0, 5).map((status) => { const row = data?.pipeline.find((p) => p.status === status); const n = row?.n ?? 0
          return <li key={status}><div className="mb-1 flex justify-between text-sm font-bold"><span className="capitalize">{status}</span><span>{n} · {money(row?.value ?? 0)}</span></div><div aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-sage"><div className="h-full rounded-full bg-jade transition-[width] duration-500 ease-refined" style={{ width: `${(n / Math.max(1, data?.quotations ?? 1)) * 100}%` }} /></div></li> })}</ul></section>
      <section className={`${panel} p-5`}><h2 className="font-display text-xl font-extrabold">Enquiries by service</h2><p className="mt-1 text-sm text-muted">{data?.totalEnquiries ?? 0} website enquiries in total</p>
        <ul className="mt-5 space-y-4">{serviceOptions.map(({ value, label }) => { const n = data?.byService.find((s) => s.service === value)?.n ?? 0
          return <li key={value}><div className="mb-1 flex justify-between text-sm font-bold"><span>{label}</span><span>{n}</span></div><div aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-sage"><div className="h-full rounded-full bg-jade-deep transition-[width] duration-500 ease-refined" style={{ width: `${(n / maxService) * 100}%` }} /></div></li> })}</ul></section>
    </div>
    <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
      <section className={`${panel} overflow-hidden`}><div className="flex items-center justify-between p-5"><h2 className="font-display text-xl font-extrabold">Latest enquiries</h2><Link className="text-sm font-bold text-jade-deep hover:underline" to="/workspace/enquiries">Open inbox →</Link></div>
        <Table columns={['Contact', 'Service', 'Received', 'Status']}>{enq?.enquiries.length ? enq.enquiries.slice(0, 6).map((e) => <tr key={e.id}><td className={cell}><strong>{e.fullName}</strong><p className="mt-1 text-muted">{e.company || e.location}</p></td><td className={cell}>{serviceLabel(e.service)}</td><td className={`${cell} whitespace-nowrap`}>{date(e.createdAt)}</td><td className={cell}><Badge status={e.customerId ? 'converted' : e.status} /></td></tr>) : <Empty cols={4}>No enquiries yet. New website requests will appear here.</Empty>}</Table></section>
      <section className={`${panel} p-5`}><div className="flex items-center justify-between"><h2 className="font-display text-xl font-extrabold">Recent quotations</h2><Link className="text-sm font-bold text-jade-deep hover:underline" to="/workspace/quotations">View all →</Link></div>
        {quotes?.quotations.length ? <ul className="mt-2 divide-y divide-jade-line">{quotes.quotations.slice(0, 6).map((q) => <li key={q.id}><Link to={`/workspace/quotations/${q.id}`} className="flex min-h-12 flex-wrap items-center justify-between gap-2 py-2 text-sm hover:underline"><span><strong>{q.reference}</strong><span className="block text-muted">{q.customerName}</span></span><span className="text-right"><Badge status={q.status} /><span className="mt-1 block font-bold">{money(q.totalCents)}</span></span></Link></li>)}</ul> : <p className="mt-3 text-sm text-muted">No quotations yet. Create a customer before drafting a quotation.</p>}
        <button className="jade-action mt-4" onClick={() => ctx.draftQuote()}>+ New quotation</button></section>
    </div>
  </>
}

function Enquiries({ ctx }: { ctx: Ctx }) {
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [debounced, setDebounced] = useState('')
  useEffect(() => { const t = setTimeout(() => setDebounced(q), 250); return () => clearTimeout(t) }, [q])
  const qs = new URLSearchParams({ q: debounced, status }).toString()
  const { data, error, reload } = useData<{ enquiries: Enquiry[] }>(`/staff/enquiries?${qs}&v=${ctx.version}`)
  const [open, setOpen] = useState<Enquiry | null>(null)
  const [busy, setBusy] = useState(false)
  async function convert(e: Enquiry) {
    setBusy(true)
    const r = await request<{ message: string }>(`/staff/enquiries/${e.id}/convert`, { method: 'POST' })
    setBusy(false); ctx.flash(r.ok ? `${e.fullName} is now a customer.` : r.message); setOpen(null); reload()
  }
  async function save(e: Enquiry, body: Partial<Enquiry>) {
    setBusy(true)
    const r = await request<{ enquiry: Enquiry }>(`/staff/enquiries/${e.id}`, { method: 'PATCH', body })
    setBusy(false); if (r.ok) { setOpen(r.enquiry); ctx.flash('Enquiry updated.'); reload() } else ctx.flash(r.message)
  }
  return <section className={`${panel} overflow-hidden`}>
    <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
      <div><h2 className="font-display text-xl font-extrabold">Enquiry inbox</h2><p className="mt-1 text-sm text-muted">{data?.enquiries.length ?? 0} matching enquiries</p></div>
      <div className="flex min-w-0 flex-wrap gap-2"><input type="search" aria-label="Search enquiries by name, company, email or location" placeholder="Search enquiries" value={q} onChange={(e) => setQ(e.target.value)} className={`${field} mt-0 w-full sm:w-52`} />
        <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className={`${field} mt-0 w-auto`}><option value="">All statuses</option>{[...enquiryStatuses, 'converted'].map((s) => <option key={s} value={s} className="capitalize">{s[0].toUpperCase() + s.slice(1)}</option>)}</select>
        <a href={`/api/staff/enquiries.csv?${qs}`} className="jade-outline">Export CSV</a></div>
    </div>
    {error && <p className="px-5 pb-3 text-sm font-semibold text-red-800">{error}</p>}
    <Table columns={['Contact', 'Service', 'Location', 'Received', 'Status', '']}>{data?.enquiries.length ? data.enquiries.map((e) => <tr key={e.id} className="hover:bg-paper">
      <td className={cell}><button className="text-left font-bold underline-offset-4 hover:underline" onClick={() => setOpen(e)}>{e.fullName}</button><p className="mt-1 break-all text-muted">{e.company || e.email}</p></td>
      <td className={cell}>{serviceLabel(e.service)}</td><td className={cell}>{e.location}</td><td className={`${cell} whitespace-nowrap`}>{date(e.createdAt)}</td>
      <td className={cell}><Badge status={e.customerId ? 'converted' : e.status} /></td>
      <td className={cell}><button className="jade-outline" onClick={() => setOpen(e)}>Open</button></td></tr>)
      : <Empty cols={6}>{debounced || status ? 'No enquiries match these filters.' : 'No enquiries yet. New website requests will appear here.'}</Empty>}</Table>
    <Modal open={!!open} onClose={() => setOpen(null)} title={open ? `Enquiry · ${open.fullName}` : 'Enquiry'} wide>
      {open && <div className="grid gap-5">
        <dl className="grid gap-3 sm:grid-cols-2">{([['Email', <a className="underline" href={`mailto:${open.email}`}>{open.email}</a>], ['Phone', open.phone ? <a className="underline" href={`tel:${open.phone}`}>{open.phone}</a> : 'Not provided'], ['Company', open.company || 'Not provided'], ['Service', serviceLabel(open.service)], ['Property location', open.location], ['Preferred date', open.preferredDate ? date(open.preferredDate) : 'Not provided'], ['Frequency', open.frequency || 'Not provided'], ['Received', date(open.createdAt)]] as [string, ReactNode][]).map(([k, v]) => <div key={k} className="rounded bg-paper p-3 text-sm"><dt className="font-bold">{k}</dt><dd className="mt-1 wrap-anywhere text-muted">{v}</dd></div>)}
          <div className="rounded bg-paper p-3 text-sm sm:col-span-2"><dt className="font-bold">Additional requirements</dt><dd className="mt-1 whitespace-pre-wrap text-muted">{open.requirements || 'None'}</dd></div></dl>
        <form className="grid gap-3 sm:grid-cols-[200px_1fr]" onSubmit={(ev) => { ev.preventDefault(); const f = new FormData(ev.currentTarget); save(open, { status: String(f.get('status')), internalNotes: String(f.get('notes')) }) }}>
          <label className="text-sm font-bold">Status<select name="status" defaultValue={open.status} className={field}>{enquiryStatuses.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}</select></label>
          <label className="text-sm font-bold">Internal notes<textarea name="notes" defaultValue={open.internalNotes} maxLength={5000} className={`${field} min-h-11 py-2`} placeholder="Call notes, site visit, access…" /></label>
          <button disabled={busy} className="jade-outline w-fit">Save status &amp; notes</button>
        </form>
        <div className="flex flex-wrap gap-3 border-t border-jade-line pt-4">{open.customerId ? <><Link className="jade-outline" to={`/workspace/customers?open=${open.customerId}`}>View customer</Link><button className="jade-action" onClick={() => { setOpen(null); ctx.draftQuote(open.customerId!) }}>Draft quotation</button></>
          : open.status === 'closed' ? <p className="text-sm text-muted">This enquiry is closed. Reopen it to convert.</p> : <button disabled={busy} className="jade-action" onClick={() => convert(open)}>{busy ? 'Converting…' : 'Convert to customer'}</button>}</div>
      </div>}
    </Modal>
  </section>
}

function Customers({ ctx }: { ctx: Ctx }) {
  const [q, setQ] = useState('')
  const { data, reload } = useData<{ customers: Customer[] }>(`/staff/customers?q=${encodeURIComponent(q)}&v=${ctx.version}`)
  const [mode, setMode] = useState<null | 'new' | number>(() => { const id = Number(new URLSearchParams(location.search).get('open')); return id || null })
  const detail = useData<{ customer: Customer; quotations: Quotation[] }>(typeof mode === 'number' ? `/staff/customers/${mode}?v=${ctx.version}` : null)
  return <section className={`${panel} overflow-hidden`}>
    <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
      <div><h2 className="font-display text-xl font-extrabold">Customer register</h2><p className="mt-1 text-sm text-muted">{data?.customers.length ?? 0} customer accounts</p></div>
      <div className="flex flex-wrap gap-2"><input type="search" aria-label="Search customers" placeholder="Search customers" value={q} onChange={(e) => setQ(e.target.value)} className={`${field} mt-0 w-full sm:w-52`} /><button className="jade-action" onClick={() => setMode('new')}>+ New customer</button></div>
    </div>
    <Table columns={['Customer', 'Category', 'Contact', 'Quotes', '']}>{data?.customers.length ? data.customers.map((c) => <tr key={c.id} className="hover:bg-paper">
      <td className={cell}><button className="text-left font-bold hover:underline" onClick={() => setMode(c.id)}>{c.fullName}</button><p className="mt-1 text-muted">{c.reference}{c.company ? ` · ${c.company}` : ''}</p></td>
      <td className={cell}>{c.category}</td><td className={cell}><span className="break-all">{c.email}</span><p className="text-muted">{c.phone}</p></td><td className={cell}>{c.quoteCount ?? 0}</td>
      <td className={cell}><button className="jade-outline" onClick={() => ctx.draftQuote(c.id)}>Draft quotation</button></td></tr>) : <Empty cols={5}>{q ? 'No customers match your search.' : 'No customers yet. Convert an enquiry or add one.'}</Empty>}</Table>
    <Modal open={mode === 'new'} onClose={() => setMode(null)} title="New customer" wide><CustomerForm onSaved={(c) => { setMode(null); ctx.flash(`${c.fullName} added (${c.reference}).`); reload() }} /></Modal>
    <Modal open={typeof mode === 'number'} onClose={() => setMode(null)} title={detail.data ? `${detail.data.customer.fullName} · ${detail.data.customer.reference}` : 'Customer'} wide>
      {detail.data && <div className="grid gap-5"><CustomerForm key={detail.data.customer.id + detail.data.customer.reference} initial={detail.data.customer} onSaved={() => { ctx.flash('Customer saved.'); reload(); detail.reload() }} />
        <div className="border-t border-jade-line pt-4"><div className="flex items-center justify-between"><h3 className="font-display text-lg font-extrabold">Quotations</h3><button className="jade-outline" onClick={() => { const id = mode as number; setMode(null); ctx.draftQuote(id) }}>+ Draft quotation</button></div>
          {detail.data.quotations.length ? <ul className="mt-2 divide-y divide-jade-line">{detail.data.quotations.map((qq) => <li key={qq.id}><Link to={`/workspace/quotations/${qq.id}`} className="flex min-h-12 items-center justify-between gap-2 py-2 text-sm hover:underline"><strong>{qq.reference}</strong><span className="flex items-center gap-3"><Badge status={qq.status} />{money(qq.totalCents)}</span></Link></li>)}</ul> : <p className="mt-2 text-sm text-muted">No quotations yet.</p>}</div></div>}
    </Modal>
  </section>
}

function Quotations({ ctx }: { ctx: Ctx }) {
  const [status, setStatus] = useState('')
  const { data, reload } = useData<{ quotations: Quotation[] }>(`/staff/quotations?status=${status}&v=${ctx.version}`)
  async function setQuoteStatus(q: Quotation, next: string) {
    const r = await request(`/staff/quotations/${q.id}`, { method: 'PATCH', body: { status: next } })
    ctx.flash(r.ok ? `${q.reference} marked as ${next}.` : r.message); reload()
  }
  return <section className={`${panel} overflow-hidden`}>
    <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
      <div><h2 className="font-display text-xl font-extrabold">Quotation register</h2><p className="mt-1 text-sm text-muted">{data?.quotations.length ?? 0} quotations</p></div>
      <div className="flex flex-wrap gap-2"><select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className={`${field} mt-0 w-auto`}><option value="">All statuses</option>{quoteStatuses.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}</select><button className="jade-action" onClick={() => ctx.draftQuote()}>+ New quotation</button></div>
    </div>
    <Table columns={['Quote', 'Total', 'Valid until', 'Status', '']}>{data?.quotations.length ? data.quotations.map((q) => <tr key={q.id} className="hover:bg-paper">
      <td className={cell}><Link to={`/workspace/quotations/${q.id}`} className="font-bold hover:underline">{q.reference}</Link><p className="mt-1 text-muted">{q.customerName} · {q.lines.length} line{q.lines.length === 1 ? '' : 's'}</p></td>
      <td className={`${cell} whitespace-nowrap font-bold`}>{money(q.totalCents)}</td><td className={`${cell} whitespace-nowrap`}>{date(q.expiresAt)}</td>
      <td className={cell}><select aria-label={`Status of ${q.reference}`} value={q.status} onChange={(e) => setQuoteStatus(q, e.target.value)} className="min-h-9 rounded-full border border-jade-line bg-sage px-2 text-xs font-bold capitalize text-jade-deep">{quoteStatuses.map((s) => <option key={s} value={s}>{s}</option>)}</select></td>
      <td className={cell}><Link className="jade-outline" to={`/workspace/quotations/${q.id}`}>View &amp; print</Link></td></tr>) : <Empty cols={5}>No quotations yet. Create a customer before drafting a quotation.</Empty>}</Table>
  </section>
}

function QuoteDocument({ ctx, customers }: { ctx: Ctx; customers: Customer[] }) {
  const { id } = useParams()
  const { data, error, reload } = useData<{ quotation: Quotation }>(`/staff/quotations/${id}?v=${ctx.version}`)
  const [editing, setEditing] = useState(false)
  const q = data?.quotation
  if (error) return <p className="text-sm font-semibold text-red-800">{error}</p>
  if (!q) return <p className="text-sm text-muted">Loading quotation…</p>
  return <>
    <div className="mb-4 flex flex-wrap gap-3 print:hidden"><Link to="/workspace/quotations" className="jade-outline">← All quotations</Link>{!['accepted', 'rejected'].includes(q.status) && <button className="jade-outline" onClick={() => setEditing(true)}>Edit quotation</button>}<button className="jade-outline" onClick={() => window.print()}>Print / save as PDF</button></div>
    <ClientPanel q={q} onChange={(m) => { ctx.flash(m); reload() }} />
    <article className="mx-auto max-w-3xl rounded-2xl border border-jade-line bg-white p-6 sm:p-10 print:max-w-none print:rounded-none print:border-0 print:p-0">
      <header className="flex flex-wrap items-start justify-between gap-6 border-b border-jade-line pb-6">
        <div className="flex items-center gap-3"><span className="grid size-12 place-items-center rounded-xl bg-navy font-display text-sm font-extrabold text-jade-light">RC</span><div className="font-display leading-tight"><p className="text-lg font-extrabold tracking-[.05em]">RELIABLE CLEANING</p><p className="text-xs font-bold tracking-wide text-jade-deep uppercase">Your space, our responsibility.</p></div></div>
        <div className="text-right text-sm"><p className="font-display text-2xl font-extrabold">Quotation</p><p className="font-bold">{q.reference}</p><p className="text-muted">Issued {date(q.createdAt)}</p><p className="text-muted">Valid until {date(q.expiresAt)}</p></div>
      </header>
      <div className="grid gap-6 py-6 sm:grid-cols-2 text-sm"><div><p className="text-xs font-bold tracking-widest text-jade-deep uppercase">Prepared for</p><p className="mt-1 font-bold">{q.customerName}</p>{q.customerCompany && <p>{q.customerCompany}</p>}<p className="text-muted">{q.customerEmail}</p></div>
        <div className="sm:text-right"><p className="text-xs font-bold tracking-widest text-jade-deep uppercase">From</p><p className="mt-1 font-bold">{company.registered}</p><p className="text-muted">Reg. No. {company.registration}</p><p className="text-muted">Cape Town, Western Cape</p></div></div>
      <table className="w-full text-left text-sm"><thead className="border-y border-jade-line bg-paper"><tr><th className="px-3 py-2">Description</th><th className="px-3 py-2 text-right">Qty</th><th className="px-3 py-2 text-right">Unit price</th><th className="px-3 py-2 text-right">Amount</th></tr></thead>
        <tbody className="divide-y divide-jade-line">{q.lines.map((l, i) => <tr key={i}><td className="px-3 py-2.5"><strong>{l.description}</strong><p className="text-muted">{serviceLabel(l.service)}</p></td><td className="px-3 py-2.5 text-right">{l.quantity}</td><td className="px-3 py-2.5 text-right whitespace-nowrap">{money(l.unitPriceCents)}</td><td className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">{money(l.quantity * l.unitPriceCents)}</td></tr>)}</tbody></table>
      <dl className="ml-auto mt-4 grid max-w-xs grid-cols-2 gap-y-1 text-sm"><dt>Subtotal</dt><dd className="text-right">{money(q.subtotal)}</dd>{q.discountBps > 0 && <><dt>Discount ({q.discountBps / 100}%)</dt><dd className="text-right">−{money(q.discountCents)}</dd></>}{q.vatBps > 0 && <><dt>VAT ({q.vatBps / 100}%)</dt><dd className="text-right">{money(q.vatCents)}</dd></>}<dt className="border-t border-jade-line pt-2 font-display text-base font-extrabold">Total</dt><dd className="border-t border-jade-line pt-2 text-right font-display text-base font-extrabold">{money(q.totalCents)}</dd></dl>
      {q.terms && <p className="mt-8 rounded-lg bg-paper p-4 text-sm whitespace-pre-wrap text-muted">{q.terms}</p>}
      <p className="mt-6 text-center text-xs text-muted print:mt-10">RELIABLE CLEANING is the trading name of {company.registered} · Reg. No. {company.registration}</p>
    </article>
    <Modal open={editing} onClose={() => setEditing(false)} title={`Edit ${q.reference}`} wide><QuoteForm customers={customers} initial={q} onSaved={(_, m) => { setEditing(false); ctx.flash(m); reload() }} /></Modal>
  </>
}


/* ---------- Client link panel ---------- */
function ClientPanel({ q, onChange }: { q: Quotation; onChange: (message: string) => void }) {
  const link = `${window.location.origin}/quote/${q.publicToken}`
  const [copied, setCopied] = useState(false)
  async function markSent() {
    if (q.status !== 'draft') return true
    const r = await request(`/staff/quotations/${q.id}`, { method: 'PATCH', body: { status: 'sent' } })
    if (!r.ok) { onChange(r.message); return false }
    return true
  }
  async function copy() {
    if (!(await markSent())) return
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2500) } catch { window.prompt('Copy this link:', link) }
    onChange(q.status === 'draft' ? 'Marked as sent. Client link copied.' : 'Client link copied.')
  }
  async function email() {
    if (!(await markSent())) return
    const body = `Dear ${q.customerName},\n\nThank you for your enquiry. Please find your Reliable Cleaning quotation ${q.reference} (${money(q.totalCents)}) here:\n${link}\n\nYou can review, accept or decline it online. The quotation is valid until ${date(q.expiresAt)}.\n\nKind regards,\nReliable Cleaning`
    window.location.href = `mailto:${q.customerEmail}?subject=${encodeURIComponent(`Your quotation ${q.reference} – Reliable Cleaning`)}&body=${encodeURIComponent(body)}`
    if (q.status === 'draft') onChange('Marked as sent. Your email app has opened with the client link.')
  }
  const answered = ['accepted', 'rejected'].includes(q.status)
  return <section className={`${panel} mx-auto mb-5 max-w-3xl p-5 print:hidden`}>
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-display text-lg font-extrabold">Client link</h2>
      <p className="mt-1 text-sm text-muted">{q.status === 'draft' ? 'Draft: send the link to let the client view, accept or decline online.' : answered ? `${q.status === 'accepted' ? 'Accepted' : 'Declined'} by ${q.responseName} on ${date(q.respondedAt)}.` : q.viewedAt ? `Opened by the client on ${date(q.viewedAt)}. Awaiting a response.` : 'Sent. Waiting for the client to open it.'}</p>
      {q.responseNote && <p className="mt-2 rounded-lg bg-paper p-3 text-sm"><strong>Client note:</strong> {q.responseNote}</p>}</div><Badge status={q.status} /></div>
    <div className="mt-4 flex flex-wrap gap-2"><input readOnly value={link} aria-label="Client quotation link" onFocus={(e) => e.currentTarget.select()} className={`${field} mt-0 min-w-0 flex-1 bg-paper text-xs`} />
      <button className="jade-outline" onClick={copy}>{copied ? 'Copied ✓' : 'Copy link'}</button><button className="jade-action" onClick={email}>Email to client</button><a className="jade-outline" href={link} target="_blank" rel="noreferrer">Preview</a></div>
  </section>
}

/* ---------- Team & account ---------- */
function Team({ ctx, me }: { ctx: Ctx; me: Staff }) {
  const { data, reload } = useData<{ team: Member[] }>(`/staff/team?v=${ctx.version}`)
  const [adding, setAdding] = useState(false)
  const [resetFor, setResetFor] = useState<Member | null>(null)
  const [errors, setErrors] = useState<FieldErrors>({})
  const owner = me.role === 'owner'
  async function changePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget; const f = new FormData(form)
    if (f.get('newPassword') !== f.get('confirm')) { setErrors({ confirm: 'Passwords do not match.' }); return }
    const r = await request<{ message: string }>('/staff/account/password', { body: { currentPassword: f.get('currentPassword'), newPassword: f.get('newPassword') } })
    if (r.ok) { form.reset(); setErrors({}); ctx.flash(r.message) } else setErrors(r.errors ?? { form: r.message })
  }
  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget)
    const r = await request('/staff/team', { body: Object.fromEntries(f) })
    if (r.ok) { setAdding(false); setErrors({}); ctx.flash(`${f.get('name')} can now sign in.`); reload() } else setErrors({ form: r.message, ...(r.errors ?? {}) })
  }
  async function update(m: Member, body: object, message: string) {
    const r = await request(`/staff/team/${m.id}`, { method: 'PATCH', body })
    ctx.flash(r.ok ? message : r.message); if (r.ok) { setResetFor(null); reload() }
  }
  return <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
    <section className={`${panel} overflow-hidden`}><div className="flex flex-wrap items-center justify-between gap-3 p-5"><div><h2 className="font-display text-xl font-extrabold">Team members</h2><p className="mt-1 text-sm text-muted">Everyone who can sign in to the workspace</p></div>{owner && <button className="jade-action" onClick={() => { setErrors({}); setAdding(true) }}>+ Add team member</button>}</div>
      <Table columns={['Name', 'Role', 'Status', '']}>{data?.team.map((m) => <tr key={m.id}><td className={cell}><strong>{m.name}</strong>{m.id === me.id && <span className="ml-2 text-xs font-bold text-jade-deep">(you)</span>}<p className="mt-1 break-all text-muted">{m.email}</p></td>
        <td className={`${cell} capitalize`}>{m.role}</td><td className={cell}><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${m.active ? 'bg-sage text-jade-deep' : 'bg-zinc-100 text-zinc-600'}`}>{m.active ? 'Active' : 'Disabled'}</span></td>
        <td className={cell}>{owner && m.id !== me.id && <div className="flex flex-wrap gap-2"><button className="jade-outline" onClick={() => { setErrors({}); setResetFor(m) }}>Reset password</button><button className="jade-outline" onClick={() => update(m, { active: !m.active }, m.active ? `${m.name} can no longer sign in.` : `${m.name} can sign in again.`)}>{m.active ? 'Disable' : 'Enable'}</button></div>}</td></tr>)}</Table></section>
    <section className={`${panel} p-5`}><h2 className="font-display text-xl font-extrabold">Change your password</h2><p className="mt-1 text-sm text-muted">Signed in as {me.email}</p>
      <form onSubmit={changePassword} className="mt-4 grid gap-3">
        <label className="text-sm font-bold">Current password<input name="currentPassword" type="password" required autoComplete="current-password" className={field} /><Err errors={errors} name="currentPassword" /></label>
        <label className="text-sm font-bold">New password <span className="font-normal text-muted">(10+ characters)</span><input name="newPassword" type="password" required minLength={10} autoComplete="new-password" className={field} /><Err errors={errors} name="newPassword" /></label>
        <label className="text-sm font-bold">Confirm new password<input name="confirm" type="password" required minLength={10} autoComplete="new-password" className={field} /><Err errors={errors} name="confirm" /></label>
        {errors.form && !adding && !resetFor && <p role="alert" className="text-sm font-semibold text-red-800">{errors.form}</p>}
        <button className="jade-action w-fit">Update password</button></form></section>
    <Modal open={adding} onClose={() => setAdding(false)} title="Add a team member">
      <form onSubmit={add} className="grid gap-3"><label className="text-sm font-bold">Full name<input name="name" required className={field} /><Err errors={errors} name="name" /></label>
        <label className="text-sm font-bold">Email<input name="email" type="email" required className={field} /><Err errors={errors} name="email" /></label>
        <label className="text-sm font-bold">Temporary password <span className="font-normal text-muted">(10+ characters, share it privately)</span><input name="password" type="text" required minLength={10} autoComplete="off" className={field} /><Err errors={errors} name="password" /></label>
        <label className="text-sm font-bold">Role<select name="role" className={field}><option value="staff">Staff: enquiries, customers, quotations</option><option value="owner">Owner: also manages the team</option></select></label>
        {errors.form && <p role="alert" className="text-sm font-semibold text-red-800">{errors.form}</p>}<button className="jade-action">Add team member</button></form></Modal>
    <Modal open={!!resetFor} onClose={() => setResetFor(null)} title={`Reset password · ${resetFor?.name ?? ''}`}>
      <form onSubmit={(e) => { e.preventDefault(); const p = String(new FormData(e.currentTarget).get('password')); if (p.length < 10) { setErrors({ password: 'Use at least 10 characters.' }); return } update(resetFor!, { password: p }, `Password reset for ${resetFor!.name}. Share it with them privately.`) }} className="grid gap-3">
        <label className="text-sm font-bold">New temporary password<input name="password" type="text" required minLength={10} autoComplete="off" className={field} /><Err errors={errors} name="password" /></label>
        <p className="text-sm text-muted">They'll be signed out everywhere and can change it from this page after signing in.</p><button className="jade-action">Reset password</button></form></Modal>
  </div>
}

/* ---------- Shell ---------- */
export default function Workspace() {
  const [staff, setStaff] = useState<Staff | null | undefined>(undefined)
  const [message, setMessage] = useState('')
  const [version, setVersion] = useState(0)
  const [quoteFor, setQuoteFor] = useState<number | undefined | null>(null)
  const navigate = useNavigate()
  const location = useLocation()
  useEffect(() => { request<{ staff: Staff | null }>('/auth/me').then((r) => setStaff(r.ok ? r.staff : null)).catch(() => setStaff(null)) }, [])
  useEffect(() => { const out = () => setStaff(null); window.addEventListener('rc:signed-out', out); return () => window.removeEventListener('rc:signed-out', out) }, [])
  useEffect(() => { if (!message) return; const t = setTimeout(() => setMessage(''), 5000); return () => clearTimeout(t) }, [message])
  const customers = useData<{ customers: Customer[] }>(staff ? `/staff/customers?v=${version}` : null)
  const ctx = useMemo<Ctx>(() => ({ flash: (m) => { setMessage(m); setVersion((v) => v + 1) }, draftQuote: (id) => setQuoteFor(id), version }), [version])
  if (staff === undefined) return <div className="grid min-h-screen place-items-center bg-paper text-sm font-semibold text-navy">Loading workspace…</div>
  if (!staff) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />
  const nav = [['Overview', '/workspace', icons.overview], ['Enquiries', '/workspace/enquiries', icons.enquiries], ['Customers', '/workspace/customers', icons.customers], ['Quotations', '/workspace/quotations', icons.quotations], ['Team', '/workspace/team', icons.team]] as const
  async function signOut() { await request('/auth/logout', { method: 'POST' }); navigate('/login', { replace: true }) }
  const heading = (title: string, sub: string, action?: ReactNode) => <div className="mb-6 flex flex-wrap items-end justify-between gap-4 print:hidden"><div><p className="text-sm font-bold tracking-[.14em] text-jade-deep uppercase">Cape Town · Sales &amp; CRM</p><h1 className="mt-1 font-display text-4xl font-extrabold tracking-tight">{title}</h1><p className="mt-2 text-muted">{sub}</p></div>{action}</div>
  return <div className="min-h-screen bg-paper text-navy lg:grid lg:grid-cols-[236px_minmax(0,1fr)] print:block print:bg-white">
    <aside className="flex flex-col gap-4 bg-navy px-5 py-5 text-white lg:sticky lg:top-0 lg:h-screen lg:gap-7 lg:py-7 print:hidden">
      <Link to="/workspace" className="flex min-h-11 w-fit items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-jade text-sm font-bold text-jade-ink">RC</span><span className="font-display text-sm font-extrabold tracking-wide">RELIABLE<br />CLEANING</span></Link>
      <nav aria-label="Workspace" className="grid grid-cols-2 gap-1 sm:flex lg:flex-col"><p className="hidden px-3 pb-1 text-sm font-bold text-jade-light lg:block">Client management</p>{nav.map(([label, to, icon]) => <NavLink key={to} to={to} end={to === '/workspace'} className={({ isActive }) => `flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-bold transition-colors ${isActive ? 'bg-jade text-jade-ink' : 'hover:bg-white/15'}`}><Glyph path={icon} />{label}</NavLink>)}</nav>
      <div className="flex flex-wrap gap-x-3 lg:mt-auto lg:flex-col"><Link to="/" className="inline-flex min-h-11 items-center px-3 text-sm font-semibold text-jade-light hover:underline">← Public website</Link><Link to="/workspace/demo" className="inline-flex min-h-11 items-center px-3 text-sm font-semibold text-jade-mist hover:underline">Dashboard demo</Link></div>
    </aside>
    <div className="min-w-0">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-jade-line bg-white px-5 py-3 lg:px-8 print:hidden"><span className="text-sm font-semibold">Workspace</span>
        <div className="flex items-center gap-3"><span className="hidden items-center gap-2 text-sm font-bold sm:inline-flex"><span className="grid size-8 place-items-center rounded-full bg-sage text-xs uppercase">{(staff.name || staff.email).slice(0, 2)}</span>{staff.email}</span><button className="jade-outline" onClick={signOut}>Sign out</button></div></header>
      <main className="mx-auto max-w-[1400px] px-5 py-7 lg:px-8 print:max-w-none print:p-0">
        <div role="status" className={`fixed right-5 bottom-5 z-50 max-w-sm rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white shadow-xl transition-[opacity,translate] duration-300 ${message ? 'opacity-100' : 'pointer-events-none translate-y-2 opacity-0'} print:hidden`}>{message}</div>
        <Routes>
          <Route index element={<>{heading('Business overview', 'Manage website enquiries, customer accounts and quotations.')}<Overview ctx={ctx} /></>} />
          <Route path="enquiries" element={<>{heading('Enquiries', 'Every quote request submitted on the website.')}<Enquiries ctx={ctx} /></>} />
          <Route path="customers" element={<>{heading('Customers', 'Customer accounts, properties and their quotations.')}<Customers ctx={ctx} /></>} />
          <Route path="quotations" element={<>{heading('Quotations', 'Draft, send and track quotations in ZAR.')}<Quotations ctx={ctx} /></>} />
          <Route path="team" element={<>{heading('Team & account', staff.role === 'owner' ? 'Add team members, reset passwords and manage access.' : 'Change your password and see who is on the team.')}<Team ctx={ctx} me={staff} /></>} />
          <Route path="quotations/:id" element={<QuoteDocument ctx={ctx} customers={customers.data?.customers ?? []} />} />
          <Route path="*" element={<p className="text-muted">Page not found. <Link className="underline" to="/workspace">Back to overview</Link></p>} />
        </Routes>
      </main>
    </div>
    <Modal open={quoteFor !== null} onClose={() => setQuoteFor(null)} title="Draft a quotation" wide>
      <QuoteForm customers={customers.data?.customers ?? []} presetCustomer={quoteFor ?? undefined} onSaved={(q, m) => { setQuoteFor(null); ctx.flash(m); navigate(`/workspace/quotations/${q.id}`) }} />
    </Modal>
  </div>
}

