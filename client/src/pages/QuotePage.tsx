import { useParams, useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { company, money, serviceLabel } from '@shared/business.js'
import { Footer, Header, Icon, Eyebrow, WhatsApp, gold, navy, wrap } from '../components/PublicSite'
import { request } from '../lib/api'
import { useMotion } from '../lib/motion'

type Line = { service: string; description: string; quantity: number; unitPriceCents: number }
type PublicQuote = { reference: string; status: string; expiresAt: string; createdAt: string; customerName: string; customerCompany: string; lines: Line[]; discountBps: number; vatBps: number; subtotal: number; discountCents: number; vatCents: number; totalCents: number; terms: string; respondedAt: string; responseName: string }
const date = (v: string) => (v ? new Intl.DateTimeFormat('en-ZA', { dateStyle: 'long', timeZone: 'Africa/Johannesburg' }).format(new Date(v)) : '')
const field = 'mt-2 min-h-11 w-full min-w-0 rounded border border-jade-field bg-white px-3 py-2 text-base text-navy'

export default function QuotePage() {
  const { token } = useParams()
  const { pathname } = useLocation()
  const [quote, setQuote] = useState<PublicQuote | null>(null)
  const [error, setError] = useState('')
  const [decision, setDecision] = useState<'accept' | 'decline' | null>(null)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  useEffect(() => { request<{ quotation: PublicQuote }>(`/quotes/${token}`).then((r) => (r.ok ? setQuote(r.quotation) : setError(r.message))).catch(() => setError('Could not load this quotation. Please try again.')) }, [token])
  async function respond(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setBusy(true); setFormError('')
    const r = await request<{ quotation: PublicQuote }>(`/quotes/${token}/respond`, { body: { decision, name: f.get('name'), note: f.get('note') } }).catch(() => ({ ok: false as const, message: 'Could not reach the server.' }))
    setBusy(false)
    if (r.ok) { setQuote(r.quotation); setDecision(null) } else setFormError(r.message)
  }
  useMotion(pathname)
  return <><div aria-hidden="true" className="scroll-progress" /><Header url={pathname} /><main id="main" tabIndex={-1} className="scroll-mt-[118px] bg-paper text-navy outline-none">
    <section className="bg-navy py-12 text-white sm:py-16 print:hidden"><div className={`${wrap} animate-arrive`}><Eyebrow light>Your quotation</Eyebrow>
      <h1 className="mt-3 font-display text-[clamp(2.2rem,5vw,3.8rem)] leading-[1.06] font-extrabold tracking-[-.048em]">{quote ? `Quotation ${quote.reference}` : error ? 'Quotation unavailable' : 'Loading your quotation…'}</h1>
      {quote && <p className="mt-3 text-lg text-jade-mist">Prepared for {quote.customerName}{quote.customerCompany ? `, ${quote.customerCompany}` : ''}</p>}</div></section>
    <section className="py-10 sm:py-14"><div className={`${wrap} grid items-start gap-7 lg:grid-cols-[1fr_340px]`}>
      {error ? <div className="rounded-lg border border-jade-line bg-white p-6 sm:p-8 lg:col-span-2"><p className="text-muted">{error}</p></div> : quote && <>
        <article className="min-w-0 rounded-lg border border-jade-line bg-white p-5 sm:p-8 print:border-0 print:p-0">
          <div className="flex flex-wrap justify-between gap-4 border-b border-jade-line pb-5 text-sm"><div><p className="font-display text-lg font-extrabold tracking-[.05em]">RELIABLE CLEANING</p><p className="text-muted">{company.registered}</p><p className="text-muted">Reg. No. {company.registration} · Cape Town</p></div>
            <div className="text-right"><p className="font-bold">{quote.reference}</p><p className="text-muted">Issued {date(quote.createdAt)}</p><p className="text-muted">Valid until {date(quote.expiresAt)}</p></div></div>
          <div className="overflow-x-auto"><table className="mt-4 w-full min-w-[480px] text-left text-sm"><thead className="border-y border-jade-line bg-paper"><tr><th className="px-3 py-2">Description</th><th className="px-3 py-2 text-right">Qty</th><th className="px-3 py-2 text-right">Unit price</th><th className="px-3 py-2 text-right">Amount</th></tr></thead>
            <tbody className="divide-y divide-jade-line">{quote.lines.map((l, i) => <tr key={i}><td className="px-3 py-3"><strong>{l.description}</strong><p className="text-muted">{serviceLabel(l.service)}</p></td><td className="px-3 py-3 text-right">{l.quantity}</td><td className="px-3 py-3 text-right whitespace-nowrap">{money(l.unitPriceCents)}</td><td className="px-3 py-3 text-right font-semibold whitespace-nowrap">{money(l.quantity * l.unitPriceCents)}</td></tr>)}</tbody></table></div>
          <dl className="mt-4 ml-auto grid max-w-xs grid-cols-2 gap-y-1 text-sm"><dt>Subtotal</dt><dd className="text-right">{money(quote.subtotal)}</dd>{quote.discountBps > 0 && <><dt>Discount ({quote.discountBps / 100}%)</dt><dd className="text-right">−{money(quote.discountCents)}</dd></>}{quote.vatBps > 0 && <><dt>VAT ({quote.vatBps / 100}%)</dt><dd className="text-right">{money(quote.vatCents)}</dd></>}<dt className="border-t border-jade-line pt-2 font-display text-lg font-extrabold">Total</dt><dd className="border-t border-jade-line pt-2 text-right font-display text-lg font-extrabold">{money(quote.totalCents)}</dd></dl>
          {quote.terms && <p className="mt-6 rounded-md bg-paper p-4 text-sm whitespace-pre-wrap text-muted">{quote.terms}</p>}
        </article>
        <aside className="rounded-lg bg-sage p-6 print:hidden">
          {quote.status === 'accepted' ? <><span className="grid size-11 place-items-center rounded-full bg-jade text-jade-ink"><Icon name="check" size={22} /></span><h2 className="mt-3 font-display text-2xl font-extrabold">Quotation accepted</h2><p className="mt-2 text-sm text-muted">Accepted by {quote.responseName} on {date(quote.respondedAt)}. Our team will contact you to confirm the schedule.</p></>
            : quote.status === 'rejected' ? <><h2 className="font-display text-2xl font-extrabold">Quotation declined</h2><p className="mt-2 text-sm text-muted">Thank you for letting us know. If anything changes, we'd be happy to prepare a new quote.</p></>
            : quote.status === 'expired' ? <><h2 className="font-display text-2xl font-extrabold">This quotation has expired</h2><p className="mt-2 mb-4 text-sm text-muted">Prices are valid until the date shown. Ask us for an updated quotation.</p></>
            : decision ? <form onSubmit={respond} className="grid gap-4"><h2 className="font-display text-2xl font-extrabold">{decision === 'accept' ? 'Accept quotation' : 'Decline quotation'}</h2>
                <label className="block text-sm font-bold">Your full name *<input name="name" required maxLength={120} autoComplete="name" className={field} /></label>
                <label className="block text-sm font-bold">{decision === 'accept' ? 'Notes for our team (optional)' : 'Reason (optional)'}<textarea name="note" maxLength={1000} className={`${field} min-h-24`} placeholder={decision === 'accept' ? 'Preferred start date, access details…' : ''} /></label>
                {formError && <p role="alert" className="text-sm font-semibold text-red-800">{formError}</p>}
                <div className="flex flex-wrap gap-3"><button disabled={busy} className={decision === 'accept' ? gold : navy}>{busy ? 'Sending…' : decision === 'accept' ? 'Confirm acceptance' : 'Confirm decline'}</button><button type="button" onClick={() => setDecision(null)} className="inline-flex min-h-12 items-center px-3 text-sm font-bold underline">Back</button></div></form>
            : <><h2 className="font-display text-2xl font-extrabold">Ready to go ahead?</h2><p className="mt-2 text-sm text-muted">Total {money(quote.totalCents)}, valid until {date(quote.expiresAt)}.</p>
                <div className="mt-5 grid gap-3"><button className={gold} onClick={() => setDecision('accept')}>Accept quotation <Icon name="check" size={18} /></button><button className={`${navy}`} onClick={() => setDecision('decline')}>Decline</button><button className="inline-flex min-h-11 items-center justify-center gap-2 text-sm font-bold text-jade-deep hover:underline" onClick={() => window.print()}>Print or save as PDF</button></div></>}
        </aside></>}
    </div></section>
  </main><Footer /><WhatsApp /></>
}
