import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Footer, Header, Icon, Intro, WhatsApp, gold, wrap } from '../components/PublicSite'
import { request } from '../lib/api'
import { useMotion } from '../lib/motion'

const field = 'mt-2 min-h-11 w-full min-w-0 rounded border border-jade-field bg-white px-3 py-2 text-base text-navy'

export default function LoginPage() {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const next = (() => { const n = new URLSearchParams(search).get('next') ?? ''; return n.startsWith('/workspace') ? n : '/workspace' })()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [show, setShow] = useState(false)
  useEffect(() => { request<{ staff: unknown }>('/auth/me').then((r) => { if (r.ok && r.staff) navigate(next, { replace: true }) }).catch(() => {}) }, [navigate, next])
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true); setMessage('')
    const form = new FormData(e.currentTarget)
    try {
      const r = await request('/auth/login', { body: { email: form.get('email'), password: form.get('password') } })
      if (r.ok) navigate(next, { replace: true }); else setMessage(r.message)
    } catch { setMessage('Could not reach the server. Check your connection and try again.') } finally { setBusy(false) }
  }
  useMotion(pathname)
  return <><div aria-hidden="true" className="scroll-progress" /><Header url={pathname} /><main id="main" tabIndex={-1} className="scroll-mt-[118px] text-navy outline-none">
    <Intro label="Staff login" title="Welcome back." description="Sign in to manage website enquiries, customer accounts and quotations." />
    <section className="bg-paper py-12 sm:py-16"><div className={`${wrap} grid items-start gap-7 lg:grid-cols-[minmax(0,560px)_1fr]`}>
      <div className="rounded-lg border border-jade-line bg-white p-5 sm:p-8">
        <h2 className="font-display text-2xl font-extrabold tracking-tight">Sign in to the workspace</h2>
        <p className="mt-2 mb-6 text-sm leading-relaxed text-muted">For Reliable Cleaning team members only.</p>
        <form onSubmit={submit} className="grid gap-4">
          <label className="block text-sm font-bold">Email<input name="email" type="email" required autoComplete="username" className={field} /></label>
          <label className="block text-sm font-bold">Password
            <span className="relative block"><input name="password" type={show ? 'text' : 'password'} required autoComplete="current-password" className={`${field} pr-20`} />
              <button type="button" onClick={() => setShow(!show)} className="absolute top-1/2 right-2 mt-1 -translate-y-1/2 rounded px-2 py-1 text-xs font-bold text-jade-deep hover:bg-sage">{show ? 'Hide' : 'Show'}</button></span></label>
          {message && <p role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">{message}</p>}
          <button disabled={busy} className={`${gold} w-full`}>{busy ? 'Signing in…' : <>Sign in <Icon name="arrow" size={18} /></>}</button>
        </form>
        <p className="mt-5 text-sm text-muted">Forgotten your password? Ask the account owner to reset it from the Team page.</p>
      </div>
      <aside className="rounded-lg bg-sage p-6"><h2 className="font-display text-xl font-extrabold tracking-tight">Just exploring?</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">Try the dashboard with sample records, no sign-in required.</p>
        <Link to="/workspace/demo" className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-jade-deep hover:underline">Open the dashboard demo <Icon name="arrow" size={16} /></Link>
        <hr className="my-5 border-jade-line" />
        <p className="text-sm text-muted">Looking for a quote? <Link to="/contact" className="font-bold text-jade-deep hover:underline">Request a free quote</Link></p>
      </aside>
    </div></section>
  </main><Footer /><WhatsApp /></>
}
