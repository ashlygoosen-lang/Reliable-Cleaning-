import { Link } from 'react-router-dom'
import { useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { money, quoteTotals, serviceOptions } from '@shared/business.js'

type Lead = { id: number; name: string; area: string; service: string; converted: boolean }
type Quote = { id: number; customer: number; description: string; service: string; quantity: number; price: number; discount: number; vat: number; status: 'Draft' | 'Sent' | 'Accepted' }
type View = 'Overview' | 'Enquiries' | 'Customers' | 'Quotations'
const initialLeads: Lead[] = [
  { id: 105, name: 'Example Harbour Offices', area: 'Foreshore', service: 'window', converted: false },
  { id: 104, name: 'Example Green Point Residence', area: 'Green Point', service: 'home', converted: false },
  { id: 103, name: 'Example Bay Property Group', area: 'Sea Point', service: 'general', converted: false },
  { id: 102, name: 'Example Civic House', area: 'City Centre', service: 'office', converted: true },
  { id: 101, name: 'Example Southern Studios', area: 'Woodstock', service: 'window', converted: true },
]
const initialQuotes: Quote[] = [
  { id: 202, customer: 102, description: 'Weekly office clean', service: 'office', quantity: 4, price: 225000, discount: 500, vat: 0, status: 'Draft' },
  { id: 201, customer: 101, description: 'Exterior glazing clean', service: 'window', quantity: 2, price: 420000, discount: 0, vat: 0, status: 'Sent' },
]
const views: { label: View; icon: string }[] = [
  { label: 'Overview', icon: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z' },
  { label: 'Enquiries', icon: 'M4 4h16l2 9v7H2v-7l2-9Zm-2 9h6l2 3h4l2-3h6' },
  { label: 'Customers', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4m-4-12a4 4 0 0 1 0 8M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z' },
  { label: 'Quotations', icon: 'M6 2h8l5 5v15H6zM14 2v6h5M9 12h7m-7 4h7' },
]
const labelFor = (key: string) => serviceOptions.find(({ value }) => value === key)?.label ?? key
const totals = (quote: Quote) => quoteTotals([{ quantity: quote.quantity, unitPriceCents: quote.price }], quote.discount, quote.vat)
const panel = 'min-w-0 rounded-2xl border border-jade-line bg-white shadow-[0_6px_20px_#08291d08]'
const cell = 'px-4 py-3 text-sm sm:px-5'
const field = 'mt-1.5 block min-h-11 w-full min-w-0 rounded-lg border border-jade-field bg-white px-3 text-sm font-normal text-navy'
const button = 'jade-outline shrink-0'
const badge = 'inline-flex rounded-full bg-sage px-2.5 py-1 text-xs font-bold text-jade-deep'

function Glyph({ path }: { path: string }) {
  return <svg aria-hidden="true" className="size-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>
}
function Table({ columns, children }: { columns: string[]; children: ReactNode }) {
  return <div className="overflow-x-auto"><table className="w-full min-w-[510px] text-left"><thead className="border-y border-jade-line bg-paper text-muted"><tr>{columns.map((column) => <th scope="col" className={`${cell} font-semibold`} key={column}>{column}</th>)}</tr></thead><tbody className="divide-y divide-jade-line">{children}</tbody></table></div>
}
function QuoteEditor({ customer, customers, save }: { customer: number; customers: Lead[]; save: (quote: Omit<Quote, 'id' | 'status'>) => void }) {
  const [quantity, setQuantity] = useState('1')
  const [price, setPrice] = useState('0')
  const [discount, setDiscount] = useState('0')
  const [vat, setVat] = useState('0')
  const calculation = quoteTotals([{ quantity: Number(quantity), unitPriceCents: Math.round(Number(price) * 100) }], Math.round(Number(discount) * 100), Math.round(Number(vat) * 100))
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const account = Number(form.get('customer'))
    const description = String(form.get('description') ?? '').trim()
    if (!description || !customers.some(({ id }) => id === account)) return
    save({ customer: account, description, service: String(form.get('service')), quantity: Number(quantity), price: Math.round(Number(price) * 100), discount: Math.round(Number(discount) * 100), vat: Math.round(Number(vat) * 100) })
  }
  return <form onSubmit={submit} className="grid gap-4">
    <label className="text-sm font-bold">Customer<select name="customer" defaultValue={customer} className={field}>{customers.map((lead) => <option key={lead.id} value={lead.id}>{lead.name}</option>)}</select></label>
    <label className="text-sm font-bold">Service<select name="service" defaultValue={customers.find(({ id }) => id === customer)?.service} className={field}>{serviceOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</select></label>
    <label className="text-sm font-bold">Description<input name="description" required pattern=".*\S.*" maxLength={100} className={field} placeholder="e.g. Exterior window clean" /></label>
    <div className="grid grid-cols-2 gap-3">{([{ name: 'Quantity', value: quantity, change: setQuantity, min: 1, max: 1000, step: 1 }, { name: 'Unit price (R)', value: price, change: setPrice, min: 0, max: 1000000, step: .01 }, { name: 'Discount (%)', value: discount, change: setDiscount, min: 0, max: 100, step: .01 }, { name: 'VAT (%)', value: vat, change: setVat, min: 0, max: 100, step: .01 }]).map(({ name, value, change, ...limits }) => <label key={name} className="text-sm font-bold">{name}<input type="number" required {...limits} className={field} value={value} onChange={(event) => change(event.target.value)} /></label>)}</div>
    <dl className="grid grid-cols-2 gap-y-1 rounded-lg bg-sage p-3 text-sm" aria-live="polite">
      <dt>Subtotal</dt><dd className="text-right">{money(calculation.subtotal)}</dd><dt>Discount</dt><dd className="text-right">{money(calculation.discountCents)}</dd><dt>VAT</dt><dd className="text-right">{money(calculation.vatCents)}</dd><dt className="font-bold">Total</dt><dd className="text-right font-bold">{money(calculation.totalCents)}</dd>
    </dl><button className="jade-action w-full">Save demo quotation</button>
  </form>
}

export default function DemoDashboard() {
  const [view, setView] = useState<View>('Overview')
  const [leads, setLeads] = useState(initialLeads)
  const [quotes, setQuotes] = useState(initialQuotes)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All statuses')
  const [message, setMessage] = useState('')
  const [editor, setEditor] = useState<{ kind: 'lead' } | { kind: 'quote'; id: number } | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const customers = leads.filter(({ converted }) => converted)
  const pipeline = leads.length - customers.length
  const openValue = quotes.filter(({ status }) => status !== 'Accepted').reduce((sum, quote) => sum + totals(quote).totalCents, 0)
  const metrics = [
    { label: 'New enquiries', value: pipeline, view: 'Enquiries' },
    { label: 'Customer accounts', value: customers.length, view: 'Customers' },
    { label: 'Quotations', value: quotes.length, view: 'Quotations' },
    { label: 'Open quote value', value: money(openValue), view: 'Quotations' },
  ] as const
  function select(next: View) { setView(next); setQuery(''); setFilter('All statuses') }
  function open(next: NonNullable<typeof editor>) { setEditor(next); dialog.current?.showModal() }
  function convert(id: number) {
    setLeads((items) => items.map((lead) => lead.id === id ? { ...lead, converted: true } : lead))
    setMessage('Demo enquiry converted to a customer.')
  }
  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name') ?? '').trim()
    const area = String(form.get('area') ?? '').trim()
    if (!name || !area) return
    const service = String(form.get('service'))
    setLeads((items) => [{ id: items[0].id + 1, name, area, service, converted: false }, ...items])
    dialog.current?.close(); select('Enquiries'); title.current?.focus(); setMessage('Sample enquiry added.')
  }
  function save(quote: Omit<Quote, 'id' | 'status'>) {
    setQuotes((items) => [{ ...quote, id: items[0].id + 1, status: 'Draft' }, ...items])
    dialog.current?.close(); select('Quotations'); title.current?.focus(); setMessage('Demo quotation created.')
  }
  function advance(id: number, status: Quote['status']) {
    setQuotes((items) => items.map((item) => item.id === id ? { ...item, status } : item))
    setMessage(status === 'Sent' ? 'Quote marked as sent in the demo. No message was sent.' : 'Quote marked as accepted in the demo.')
  }
  const matches = (...values: string[]) => values.join(' ').toLowerCase().includes(query.trim().toLowerCase())
  const leadRows = (view === 'Customers' ? customers : leads).filter((lead) => matches(lead.name, lead.area, labelFor(lead.service)) && (filter === 'All statuses' || filter === (lead.converted ? 'Converted' : 'New')))
  const quoteRows = quotes.filter((quote) => matches(`Q-${quote.id}`, quote.description, labelFor(quote.service), customers.find(({ id }) => id === quote.customer)?.name ?? '') && (filter === 'All statuses' || filter === quote.status))
  const empty = <tr><td colSpan={4} className={`${cell} text-muted`}>No records match these filters.</td></tr>
  return <div className="min-h-screen bg-paper text-navy lg:grid lg:grid-cols-[236px_minmax(0,1fr)]">
    <aside className="flex flex-col gap-4 bg-navy px-5 py-5 text-white lg:gap-7 lg:px-5 lg:py-7">
      <Link to="/" className="flex min-h-11 w-fit items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-jade text-sm font-bold text-jade-ink">RC</span><span className="font-display text-sm font-extrabold tracking-wide">RELIABLE<br/>CLEANING</span></Link>
      <nav aria-label="Demo dashboard" className="grid grid-cols-2 gap-1 sm:flex lg:flex-col"><p className="hidden px-3 pb-1 text-sm font-bold text-jade-light lg:block">Sales workspace</p>{views.map(({ label, icon }) => <button key={label} onClick={() => select(label)} aria-current={view === label ? 'page' : undefined} className={`flex min-h-11 items-center gap-2 rounded-lg px-3 text-left text-sm font-bold transition-colors ${view === label ? 'bg-jade text-jade-ink' : 'hover:bg-white/15'}`}><Glyph path={icon}/>{label}</button>)}</nav>
      <Link to="/" className="inline-flex min-h-11 items-center px-3 text-sm font-semibold text-jade-light hover:underline lg:mt-auto">← Public website</Link>
    </aside>
    <div className="min-w-0">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-jade-line bg-white px-5 py-3 lg:px-8"><div className="flex items-center gap-3 text-sm font-semibold"><span className={badge}>DEMO</span><span>Workspace / {view}</span></div><Link className="jade-outline" to="/workspace">Live staff workspace ↗</Link></header>
      <main className="mx-auto max-w-[1400px] px-5 py-7 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-jade-line bg-sage px-4 py-2.5 text-sm"><p><strong>Sample data only.</strong> Changes reset on reload and never reach your live records.</p><button className={button} onClick={() => { setLeads(initialLeads); setQuotes(initialQuotes); select('Overview'); setMessage('Demo reset to the original sample records.') }}>Reset demo</button></div>
        <div className="mt-7 flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-bold tracking-[.14em] text-jade-deep uppercase">Cape Town · Sales &amp; CRM</p><h1 ref={title} tabIndex={-1} className="mt-1 font-display text-4xl font-extrabold tracking-tight">{view === 'Overview' ? 'Business overview' : view}</h1><p className="mt-2 text-muted">Follow a sample enquiry from first contact to accepted quotation.</p></div><button className="jade-action" onClick={() => open(view === 'Quotations' ? { kind: 'quote', id: customers[0].id } : { kind: 'lead' })}>{view === 'Quotations' ? '+ New quotation' : '+ Sample enquiry'}</button></div>
        <div role="status" className="mt-2 min-h-6 text-sm font-semibold text-jade-deep">{message}</div>
        {view === 'Overview' && <>
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 xl:grid-cols-4">{metrics.map((metric) => <button key={metric.label} onClick={() => select(metric.view)} className={`${panel} p-4 text-left transition-colors hover:bg-sage sm:p-5`}><span className="block text-sm font-semibold text-muted">{metric.label}</span><span className="mt-2 block font-display text-[clamp(1.25rem,3.5vw,1.9rem)] font-extrabold tracking-tight">{metric.value}</span><span className="mt-2 block text-sm font-bold text-jade-deep">View records →</span></button>)}</div>
          <div className="my-5 grid gap-4 xl:grid-cols-[1.15fr_1fr]">
            <section className={`${panel} p-5`} aria-labelledby="pipeline"><h2 id="pipeline" className="font-display text-xl font-extrabold">Quotation pipeline</h2><p className="mt-1 text-sm text-muted">Status counts across the sample register</p><ul className="mt-5 space-y-4">{(['Draft', 'Sent', 'Accepted'] as const).map((status) => {
              const count = quotes.filter((quote) => quote.status === status).length
              return <li key={status}><div className="mb-1 flex justify-between text-sm font-bold"><span>{status}</span><span>{count}</span></div><div aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-sage"><div className="h-full rounded-full bg-jade transition-[width] duration-500 ease-refined" style={{ width: `${count / Math.max(1, quotes.length) * 100}%` }} /></div></li>
            })}</ul></section>
            <section className="rounded-2xl bg-navy p-5 text-white"><span className="text-sm font-semibold text-jade-light">GUIDED DEMO</span><h2 className="mt-2 font-display text-xl font-extrabold">Try the sales workflow</h2><ol className="mt-2 space-y-2 text-sm leading-relaxed text-jade-mist"><li>01. Convert an enquiry to create a customer.</li><li>02. Draft a quotation and preview its ZAR total.</li><li>03. Simulate sending and accepting the quote.</li></ol><button className="jade-action mt-4" onClick={() => select('Enquiries')}>Open enquiry inbox →</button></section>
          </div>
        </>}
        <section className={`${panel} mt-4 overflow-hidden`} aria-labelledby="register">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
            <div><h2 className="font-display text-xl font-extrabold" id="register">{view === 'Overview' || view === 'Enquiries' ? 'Enquiry inbox' : `${view === 'Customers' ? 'Customer' : 'Quotation'} register`}</h2><p className="mt-1 text-sm text-muted">{view === 'Quotations' ? quoteRows.length : leadRows.length} sample records</p></div>
            <div className="flex min-w-0 flex-wrap gap-2"><input type="search" aria-label="Search sample records" placeholder="Search records" value={query} onChange={(event) => setQuery(event.target.value)} className={`${field} mt-0 w-full sm:w-44`} />{view !== 'Customers' && <select aria-label="Filter by status" value={filter} onChange={(event) => setFilter(event.target.value)} className={`${field} mt-0 w-auto`}><option>All statuses</option>{(view === 'Quotations' ? ['Draft', 'Sent', 'Accepted'] : ['New', 'Converted']).map((status) => <option key={status}>{status}</option>)}</select>}</div>
          </div>
          {view === 'Quotations' ? <Table columns={['Quote', 'Total', 'Status', 'Action']}>{quoteRows.length ? quoteRows.map((quote) => <tr key={quote.id}><td className={cell}><strong>Q-{quote.id} · {quote.description}</strong><p className="mt-1 text-muted">{customers.find(({ id }) => id === quote.customer)?.name} · {labelFor(quote.service)}</p></td><td className={`${cell} whitespace-nowrap font-bold`}>{money(totals(quote).totalCents)}</td><td className={cell}><span className={badge}>{quote.status}</span></td><td className={cell}>{quote.status === 'Accepted' ? 'Complete' : <button className={button} onClick={() => advance(quote.id, quote.status === 'Draft' ? 'Sent' : 'Accepted')}>{quote.status === 'Draft' ? 'Simulate sending' : 'Simulate acceptance'}</button>}</td></tr>) : empty}</Table>
          : <Table columns={['Contact', 'Service', 'Status', 'Action']}>{leadRows.length ? leadRows.map((lead) => <tr key={lead.id}><td className={cell}><strong>{lead.name}</strong><p className="mt-1 text-muted">{lead.area} {view === 'Customers' && `· C-${lead.id}`}</p></td><td className={cell}>{labelFor(lead.service)}</td><td className={cell}><span className={badge}>{lead.converted ? view === 'Customers' ? 'Active' : 'Converted' : 'New'}</span></td><td className={cell}>{lead.converted ? <button className={button} onClick={() => open({ kind: 'quote', id: lead.id })}>Draft quotation</button> : <button className={button} onClick={() => convert(lead.id)}>Convert to customer</button>}</td></tr>) : empty}</Table>}
        </section>
      </main>
    </div>
    <dialog ref={dialog} onClose={() => setEditor(null)} aria-labelledby="demo-dialog-title" className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl bg-white p-5 text-navy shadow-xl backdrop:bg-navy/65 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3"><h2 id="demo-dialog-title" className="font-display text-xl font-extrabold">{editor?.kind === 'quote' ? 'Draft a quotation' : 'Add a sample enquiry'}</h2><button type="button" className={button} onClick={() => dialog.current?.close()}>Close</button></div>
      {editor?.kind === 'quote' && <QuoteEditor customer={editor.id} customers={customers} save={save} />}
      {editor?.kind === 'lead' && <form className="grid gap-4" onSubmit={add}><p className="text-sm text-muted">Use fictional names and locations for this demo.</p><label className="text-sm font-bold">Customer name<input name="name" required pattern=".*\S.*" maxLength={100} className={field}/></label><label className="text-sm font-bold">Area<input name="area" required pattern=".*\S.*" maxLength={80} className={field}/></label><label className="text-sm font-bold">Requested service<select name="service" className={field}>{serviceOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</select></label><button className="jade-action">Add demo enquiry</button></form>}
    </dialog>
  </div>
}
