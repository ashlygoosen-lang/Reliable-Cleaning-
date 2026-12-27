import { Link, useLocation } from 'react-router-dom'
import { useMotion } from '../lib/motion'
import { Team } from './Team'
import { sendEnquiry, type FieldErrors } from '../lib/api'
import { company } from '@shared/business.js'
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, FormEvent, ReactNode } from 'react'

const services = [
  { id: 'window', title: 'Window Cleaning', icon: 'window', description: 'Crystal-clear windows for homes, offices and high-rise buildings.', lead: 'From residential windows to modern glass towers, we clean windows across Cape Town for a clearer view and a better first impression.', scope: ['Residential windows', 'Commercial windows', 'Office building windows', 'High-rise and tall-building window cleaning'], alt: 'Window cleaner in a yellow helmet on a glass high-rise' },
  { id: 'office', title: 'Office Cleaning', icon: 'office', description: 'Spotless, welcoming workplaces that make the right impression.', lead: 'Keep your workplace ready for staff and visitors with cleaning tailored to your office and its day-to-day needs.', scope: ['Corporate offices', 'Reception areas', 'Workstations', 'Kitchens and bathrooms', 'Floors and general office cleaning'], alt: 'Professional cleaner wiping a desk in a bright office' },
  { id: 'home', title: 'Home Cleaning', icon: 'home', description: 'Thoughtful cleaning for a fresh, comfortable place to come home to.', lead: 'Enjoy a fresh, comfortable home with cleaning focused on the rooms you use most and the details that matter to you.', scope: ['Residential properties', 'Kitchens and bathrooms', 'Bedrooms and living areas', 'General household cleaning'], alt: 'Cleaner wiping a countertop in a light-filled home kitchen' },
  { id: 'general', title: 'General Cleaning', icon: 'spark', description: 'Flexible cleaning for commercial properties, homes and shared spaces.', lead: 'Keep your property clean and presentable with a service scoped to the way residents, staff and visitors use the space.', scope: ['Commercial premises', 'Residential properties', 'Common areas', 'General property cleaning'], alt: 'Cleaner using floor care equipment in a glazed commercial lobby' },
] as const
type Service = typeof services[number]
const strokes = {
  pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6"/>,
  chevron: <path d="m6 9 6 6 6-6"/>,
  shield: <><path d="M12 22s8-3.6 8-10V5l-8-3-8 3v7c0 6.4 8 10 8 10Z"/><path d="m8.5 12 2.5 2.5 4.5-5"/></>,
  office: <path d="M3 21h18M5 21V4h11v17m0-12h3v12M8.5 8h4m-4 4h4m-4 4h4"/>,
  home: <path d="m3 11 9-8 9 8M5 10v11h14V10m-9 11v-7h4v7"/>,
  spark: <path d="M11 2c0 6-2 8-8 8 6 0 8 2 8 8 0-6 2-8 8-8-6 0-8-2-8-8Zm8 13v6m-3-3h6M4 16v5m-2.5-2.5h5"/>,
  window: <><rect x="3.5" y="3.5" width="17" height="17" rx="1"/><path d="M12 4v16M4 12h16m-4.5-5 2-2"/></>,
  whatsapp: <><path d="M20.6 16.8A9.1 9.1 0 1 0 4 17l-1 4 4.2-1a9.1 9.1 0 0 0 13.4-3.2Z"/><path d="M8 7.5c-.8.3-1.1 1.2-.8 2.2.8 2.9 3.4 5.4 6.3 6.2 1 .3 2-.2 2.3-1l.2-.7-2.9-1.3-.9 1c-1.5-.6-2.5-1.6-3.1-3l.8-1-1-2.5Z"/></>,
  menu: <path d="M3 6h18M3 12h18M3 18h18"/>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  check: <path d="m5 12 5 5L20 7"/>,
  phone: <path d="m8 3 2 5-2 2c1.1 2.6 3.4 4.9 6 6l2-2 5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2Z"/>,
  lock: <><rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></>,
}
export function Icon({ name, size = 20 }: { name: keyof typeof strokes; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={size < 18 ? 1.85 : 1.6} strokeLinecap="round" strokeLinejoin="round" className="shrink-0">{strokes[name]}</svg>
}
export const wrap = 'mx-auto w-full max-w-[1312px] px-6 sm:px-9 lg:px-12'
export const button = 'inline-flex min-h-12 items-center justify-center gap-3 rounded-lg px-5 py-2.5 text-center text-sm font-bold transition-[background-color,color,translate,box-shadow] duration-300 ease-refined motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0 sm:px-6'
export const gold = `${button} sheen bg-jade text-jade-ink hover:bg-jade-hover`
export const navy = `${button} bg-navy text-white hover:bg-jade-deep`
const outline = `${button} border border-white/65 text-white hover:bg-white hover:text-navy`
export const h2 = 'font-display text-[33px] leading-[1.13] font-extrabold tracking-[-.045em] sm:text-[43px]'
const servicePath = (service: Service) => `/services/${service.id}-cleaning`
const quotePath = (service?: Service) => service ? `/contact?service=${service.id}` : '/contact'
const nav = [['/', 'Home'], ['/about', 'About Us'], ['/services', 'Services'], ['/contact', 'Contact Us']]

function Quote({ service, dark = false, className = '' }: { service?: Service; dark?: boolean; className?: string }) {
  return <Link to={quotePath(service)} className={`${dark ? navy : gold} ${className} group/quote`}>Request a Free Quote <span className="transition-transform duration-300 ease-refined motion-safe:group-hover/quote:translate-x-1"><Icon name="arrow" size={18} /></span></Link>
}
function Brand({ light = false }: { light?: boolean }) {
  return <Link to="/" aria-label="Reliable Cleaning home" className={`inline-flex min-h-14 shrink-0 items-center gap-2.5 ${light ? 'text-white' : 'text-navy'}`}>
    <svg aria-hidden="true" className="h-[49px] w-[43px]" viewBox="0 0 52 58" fill="none">
      <path d="M26 3c7 4.5 14 6.5 22 8v16c0 12-8 21.5-22 28C12 48.5 4 39 4 27V11c8-1.5 15-3.5 22-8Z" stroke={light ? "var(--color-jade-light)" : "currentColor"} strokeWidth="2.7" strokeLinejoin="round"/>
      <path d="M13 34h26M16 34V23l7-3m0 14V16l7-4v22m0-14 6 3v11" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M19.5 26v4M26.5 18v3m0 3v6m6.5-4v4m-13 9 5 5 8-7" stroke={light ? "var(--color-jade-light)" : "currentColor"} strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
    <span className="flex flex-col font-display leading-none"><span className="text-[21px] font-extrabold tracking-[.055em]">RELIABLE</span><span className={`mt-1 text-[12px] font-extrabold tracking-[.35em] ${light ? 'text-jade-light' : 'text-navy'}`}>CLEANING</span></span>
  </Link>
}
export function Header({ url: path }: { url: string }) {
  const [menu, setMenu] = useState(false)
  const [dropdown, setDropdown] = useState(false)
  const group = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const mobile = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const close = (event: PointerEvent) => { if (!group.current?.contains(event.target as Node)) setDropdown(false) }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [])
  useEffect(() => { setMenu(false); setDropdown(false) }, [path])
  return <header className="site-header sticky top-0 z-40 bg-white/95 shadow-[0_1px_0_#08291d14] backdrop-blur-xl">
    <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:p-3">Skip to content</a>
    <div className="bg-navy text-white"><div className={`${wrap} flex min-h-9 items-center justify-between gap-2 text-sm`}>
      <span className="inline-flex items-center gap-2"><span className="text-jade-light"><Icon name="pin" size={15} /></span>Cape Town, Western Cape</span>
      <span className="flex items-center gap-4"><span className="hidden sm:inline">Residential <span className="px-1 text-jade-light">·</span> Commercial</span><Link to="/login" className="inline-flex min-h-9 items-center gap-1.5 font-semibold text-jade-light hover:text-white hover:underline"><Icon name="lock" size={14} />Staff login</Link></span>
    </div></div>
    <div className={`${wrap} flex min-h-[72px] items-center justify-between gap-4 lg:min-h-[82px]`}>
      <Brand />
      <nav aria-label="Main navigation" className="hidden items-center gap-8 lg:flex">
        {nav.map(([href, label]) => {
          const active = path === href || (href === '/services' && path.startsWith('/services/'))
          const link = <Link to={href} onClick={() => setDropdown(false)} aria-current={path === href ? 'page' : undefined} data-active={active} className={`nav-link relative inline-flex min-h-11 items-center text-sm font-bold transition-colors duration-300 hover:text-jade-deep ${active ? '' : 'text-muted'}`}>{label}</Link>
          return href === '/services' ? <div key={href} ref={group} className="relative flex items-center" onKeyDown={(e) => { if (e.key === 'Escape') { setDropdown(false); trigger.current?.focus() } }}>
            {link}<button ref={trigger} type="button" className="grid size-11 place-items-center [&[aria-expanded=true]>svg]:rotate-180 [&>svg]:transition-transform" aria-label="Service pages" aria-expanded={dropdown} aria-controls="service-links" onClick={() => setDropdown(!dropdown)}><Icon name="chevron" size={15}/></button>
            <div id="service-links" hidden={!dropdown} className="absolute top-full left-0 w-56 animate-panel-in rounded-xl border border-sage bg-white p-2 shadow-lg">{services.map((service) => <Link key={service.id} to={servicePath(service)} onClick={() => setDropdown(false)} aria-current={path === servicePath(service) ? 'page' : undefined} className="flex min-h-11 items-center rounded-lg px-3 text-sm font-bold transition-colors hover:bg-sage">{service.title}</Link>)}</div>
          </div> : <span key={href}>{link}</span>
        })}
      </nav>
      <div className="hidden lg:block"><Quote /></div>
      <button ref={mobile} type="button" className="grid size-11 place-items-center rounded border border-sage lg:hidden" onClick={() => setMenu(!menu)} onKeyDown={(e) => { if (e.key === 'Escape') setMenu(false) }} aria-label={menu ? 'Close navigation' : 'Open navigation'} aria-expanded={menu} aria-controls="mobile-nav"><Icon name={menu ? 'close' : 'menu'} size={23} /></button>
    </div>
    <nav hidden={!menu} id="mobile-nav" aria-label="Mobile navigation" className="absolute inset-x-0 top-full max-h-[calc(100dvh-108px)] animate-panel-in overflow-y-auto border-t border-sage bg-white shadow-lg lg:hidden" onKeyDown={(e) => { if (e.key === 'Escape') { setMenu(false); mobile.current?.focus() } }}>
      <div className={`${wrap} py-3`}>{nav.map(([href, label]) => <div key={href}>
        <Link to={href} onClick={() => setMenu(false)} aria-current={path === href ? 'page' : undefined} className="flex min-h-11 items-center border-b border-sage font-bold">{label}</Link>
        {href === '/services' && services.map((service) => <Link key={service.id} to={servicePath(service)} onClick={() => setMenu(false)} aria-current={path === servicePath(service) ? 'page' : undefined} className="flex min-h-11 items-center pl-4 text-sm text-muted">{service.title}</Link>)}
      </div>)}
      <Link to="/login" onClick={() => setMenu(false)} className="flex min-h-11 items-center gap-2 border-b border-sage font-bold"><Icon name="lock" size={16} />Staff login</Link><Link to="/contact" onClick={() => setMenu(false)} className={`${gold} my-3 w-full`}>Request a Free Quote <Icon name="arrow" size={18} /></Link></div>
    </nav>
  </header>
}
function Photo({ src, alt, className = '', eager = false }: { src: string; alt: string; className?: string; eager?: boolean }) {
  const [failed, setFailed] = useState(false)
  return failed ? <div className={`${className} grid place-items-center bg-jade-deep px-4 text-center text-sm text-white`} role="img" aria-label={alt}><span className="rounded bg-navy px-3 py-2">Photo unavailable</span></div>
    : <img decoding="async" width={src === 'high-rise' ? 1536 : 768} height={src === 'high-rise' ? 864 : 512} src={`/images/${src}.webp`} alt={alt} className={`${className} object-cover`} onError={() => setFailed(true)} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} />
}
export function Eyebrow({ children, light = false }: { children: ReactNode; light?: boolean }) {
  return <div className={`inline-flex max-w-full items-center gap-3 text-sm font-bold tracking-[.15em] uppercase ${light ? 'text-jade-light' : 'text-jade-deep'}`}><span aria-hidden="true" className="eyebrow-rule h-px w-6 shrink-0 bg-jade" />{children}</div>
}
function Hero() {
  return <section aria-labelledby="home-heading" className="relative isolate flex items-center overflow-hidden bg-navy text-white lg:min-h-[640px]">
    <div data-parallax="0.12" className="absolute inset-x-0 -top-[6%] -bottom-[6%] -z-20"><Photo src="high-rise" alt="Two professionals cleaning the glass exterior of a high-rise above Cape Town" eager className="h-full w-full animate-hero-image object-[74%_center] lg:object-[center_22%]" /><div aria-hidden="true" className="glass-glint" /></div>
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(90deg,#061e16f7_0%,#08291de8_24%,#0b2d20a6_53%,#0b2d2012_84%),linear-gradient(0deg,#061e16c4,transparent_46%)] max-md:bg-[linear-gradient(90deg,#061e16f7,#08291dd9_75%,#08291d78),linear-gradient(0deg,#061e16a8,transparent_42%)]" />
    <div className={`${wrap} pt-16 pb-8 sm:pt-20 lg:pt-23 lg:pb-9`}>
      <div className="animate-arrive"><Eyebrow light>Your space, our responsibility.</Eyebrow></div>
      <h1 id="home-heading" className="mt-5 font-display text-[clamp(2.4rem,6.3vw,5.65rem)] leading-[1.03] font-extrabold tracking-[-.065em]">
        <span className="block overflow-hidden pb-[.09em]"><span className="block animate-headline-in">A cleaner space.</span></span>
        <span className="block overflow-hidden pb-[.11em]"><span className="block animate-headline-in text-jade-light [animation-delay:100ms]">A better experience.</span></span>
      </h1>
      <p className="mt-5 max-w-[480px] animate-arrive text-base leading-relaxed text-white [animation-delay:160ms] sm:text-[19px]">Professional cleaning solutions for homes, offices and commercial buildings across Cape Town.</p>
      <p className="mt-3 max-w-[495px] animate-arrive text-sm leading-relaxed text-jade-mist [animation-delay:230ms] sm:text-base">From crystal-clear windows to spotless workplaces and beautifully clean homes, RELIABLE CLEANING is committed to reliable service and quality results.</p>
      <div className="mt-7 flex animate-arrive flex-col gap-3 [animation-delay:300ms] min-[480px]:flex-row"><Quote /><Link to="/services" className={outline}>Explore Our Services</Link></div>
      <div className="mt-10 flex animate-arrive items-center justify-between gap-4 border-t border-white/30 pt-4 [animation-delay:370ms] sm:mt-13">
        <span className="hidden items-center gap-2 text-sm font-semibold text-white sm:inline-flex"><span className="text-jade-light"><Icon name="pin" size={17} /></span> Cape Town, South Africa</span>
        <Link to="/services/window-cleaning" className="group inline-flex min-h-11 items-center gap-3 rounded-lg border border-white/35 bg-navy/90 px-3 text-sm font-bold transition-colors hover:bg-navy"><span className="text-jade-light"><Icon name="window" size={17} /></span>High-rise window cleaning<span className="transition-transform duration-300 ease-refined motion-safe:group-hover:translate-x-1"><Icon name="arrow" size={15} /></span></Link>
      </div>
    </div>
  </section>
}
const benefits = [
  ['shield', 'Professional Service', 'For homes and businesses'],
  ['office', 'High-Rise Window Cleaning', 'For modern glass buildings'],
  ['pin', 'Cape Town Based', 'Serving Cape Town and surrounds'],
] as const
function Benefits() {
  return <section aria-label="Service highlights" className="border-b border-jade-line bg-sage"><div className={`${wrap} grid divide-y divide-jade-line sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:py-4`}>
    {benefits.map(([icon, title, detail], index) => <div key={title} data-reveal style={{ '--i': index } as CSSProperties} className="flex items-center gap-4 py-3.5 sm:justify-center sm:px-3 sm:py-1">
      <span className="grid size-11 shrink-0 place-items-center rounded-full border border-jade-line bg-white/70"><Icon name={icon} size={22} /></span><div><p className="font-display text-sm font-extrabold lg:text-base">{title}</p><p className="mt-0.5 text-sm text-muted">{detail}</p></div>
    </div>)}
  </div></section>
}
function ServiceCard({ service, number }: { service: Service; number: number }) {
  return <article data-tilt className="group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-jade-line bg-white shadow-[0_6px_24px_#08291d09] hover:shadow-[0_22px_44px_-12px_#08291d33] focus-within:shadow-[0_22px_44px_-12px_#08291d33]">
    <Link to={servicePath(service)} aria-label={`Explore ${service.title}`} className="relative block h-[177px] overflow-hidden focus-visible:-outline-offset-4 sm:h-[188px]">
      <Photo src={service.id} alt={service.alt} className="h-full w-full transition-transform duration-[1.2s] ease-expo motion-safe:group-hover:scale-[1.07] motion-safe:group-focus-within:scale-[1.07]" />
      {service.id === 'window' && <span className="absolute top-3 left-3 rounded-sm bg-jade px-2.5 py-1 text-xs font-bold tracking-wide text-jade-ink uppercase">High-rise cleaning</span>}
    </Link>
    <div className="flex flex-1 flex-col px-5 pt-5 pb-3"><div className="mb-3 flex items-center justify-between"><span className="grid size-10 place-items-center rounded-lg bg-sage"><Icon name={service.icon} size={21} /></span><span aria-hidden="true" className="text-sm font-bold tracking-widest text-jade-deep">{String(number).padStart(2, '0')}</span></div>
      <h3 className="font-display text-[21px] font-extrabold tracking-tight">{service.title}</h3><p className="mt-1.5 mb-2 text-sm leading-relaxed text-muted">{service.description}</p>
      <Link to={servicePath(service)} aria-label={`Learn more about ${service.title}`} className="mt-auto inline-flex min-h-11 w-fit items-center gap-2 text-sm font-bold text-jade-deep hover:underline">Learn more <span className="transition-transform duration-500 ease-expo motion-safe:group-hover:translate-x-1.5"><Icon name="arrow" size={16} /></span></Link>
    </div>
  </article>
}
function ServiceGrid({ home = false }: { home?: boolean }) {
  return <section aria-labelledby="services-heading" className="bg-white py-13 sm:py-16"><div className={wrap}>
    {home ? <div data-reveal className="mb-8 grid gap-3 sm:mb-10 md:grid-cols-[1.45fr_1fr] md:items-end md:gap-10"><div><Eyebrow>Our Services</Eyebrow><h2 id="services-heading" className={`${h2} mt-3 max-w-xl text-balance`}>Professional cleaning<br className="hidden lg:block" /> for every space.</h2></div><p className="max-w-sm text-base leading-relaxed text-muted md:pb-1">From family homes to high-rise buildings, find the right cleaning service for your property.</p></div>
      : <h2 id="services-heading" className={`${h2} mb-7`}>Find your cleaning service.</h2>}
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{services.map((service, index) => <div data-reveal style={{ '--i': index } as CSSProperties} className="grid" key={service.id}><ServiceCard service={service} number={index + 1} /></div>)}</div>
  </div></section>
}
function QuoteBand({ service }: { service?: Service }) {
  return <section className="bg-sage py-12 sm:py-14"><div className={`${wrap} flex flex-col items-start justify-between gap-6 md:flex-row md:items-center`}>
    <div data-reveal><Eyebrow>Let’s talk cleaning</Eyebrow><h2 className={`${h2} mt-3`}>Ready for a cleaner space?</h2><p className="mt-3 max-w-lg leading-relaxed text-muted">Tell us what needs cleaning, where it’s located and how often you need us.</p></div><div data-reveal style={{ '--i': 2 } as CSSProperties}><Quote service={service} dark /></div>
  </div></section>
}
function HomePage() {
  return <><Hero /><Benefits /><ServiceGrid home /><section className="bg-navy py-13 text-white sm:py-20"><div className={`${wrap} grid items-center gap-8 md:grid-cols-2 lg:gap-16`}>
    <div data-reveal="mask" className="overflow-hidden rounded-2xl ring-1 ring-white/25"><Photo src="window" alt={services[0].alt} className="aspect-[16/10] w-full" /></div>
    <div data-reveal style={{ '--i': 2 } as CSSProperties}><Eyebrow light>Beyond ground level</Eyebrow><h2 className={`${h2} mt-3 text-balance`}>High-rise window cleaning in Cape Town.</h2><p className="mt-4 max-w-lg leading-relaxed text-jade-mist">From office blocks to tall commercial buildings, we help keep glass façades clear and presentable. Tell us about your building so we can discuss your window cleaning needs.</p><Link to={servicePath(services[0])} className={`${outline} mt-6`}>Explore Window Cleaning <Icon name="arrow" size={18} /></Link></div>
  </div></section><QuoteBand /></>
}
export function Intro({ label, title, description }: { label: string; title: string; description: string }) {
  return <section className="bg-navy py-12 text-white sm:py-17"><div className={`${wrap} animate-arrive`}><Eyebrow light>{label}</Eyebrow><h1 className="mt-3 max-w-4xl font-display text-[clamp(2.4rem,6vw,4.35rem)] leading-[1.06] font-extrabold tracking-[-.048em]">{title}</h1><p className="mt-4 max-w-2xl text-base leading-relaxed text-jade-mist sm:text-lg">{description}</p></div></section>
}
const { registered, registration } = company
function AboutPage() {
  return <><Intro label="About Us" title="Your space, our responsibility." description="RELIABLE CLEANING provides professional cleaning for homes, offices and commercial properties in Cape Town." />
    <section className="py-13 sm:py-17"><div className={`${wrap} grid items-center gap-8 md:grid-cols-2 lg:gap-16`}>
      <div data-reveal><Eyebrow>Who we are</Eyebrow><h2 className={`${h2} mt-3`}>Cleaning for the way you use your space.</h2><p className="mt-4 leading-relaxed text-muted">A family home, a busy office and a glass high-rise all need a different approach. We start by understanding your property, the areas that need attention and the schedule that works for you.</p><p className="mt-3 leading-relaxed text-muted">RELIABLE CLEANING is the trading name of {registered}, registration number {registration}.</p><Link to="/services" className={`${navy} mt-6`}>Explore Our Services <Icon name="arrow" size={18} /></Link></div>
      <div data-reveal="mask" style={{ '--i': 1 } as CSSProperties} className="overflow-hidden rounded-lg"><Photo src="office" alt={services[1].alt} className="aspect-[16/10] w-full" /></div>
    </div></section><Benefits /><Team /><QuoteBand /></>
}
function ServicePage({ service }: { service: Service }) {
  return <><section className="bg-navy text-white"><div className={`${wrap} grid items-center gap-7 py-10 sm:py-14 md:grid-cols-2 lg:gap-12`}>
    <div className="animate-arrive"><div><Link to="/services" className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-jade-light hover:underline"><span className="rotate-180"><Icon name="arrow" size={16} /></span>All services</Link></div>
      <Eyebrow light>{service.id === 'window' ? 'Residential, commercial & high-rise' : 'Cleaning services in Cape Town'}</Eyebrow><h1 className="mt-3 font-display text-[clamp(2.4rem,5.5vw,4.35rem)] leading-[1.05] font-extrabold tracking-[-.048em]">{service.title}</h1><p className="mt-4 max-w-lg leading-relaxed text-jade-mist sm:text-lg">{service.lead}</p><Quote service={service} className="mt-6" />
    </div><div data-reveal="mask" style={{ '--i': 2 } as CSSProperties} className="overflow-hidden rounded-lg"><Photo src={service.id === 'window' ? 'high-rise' : service.id} alt={service.id === 'window' ? 'Rope-access cleaning team on a high-rise in Cape Town' : service.alt} eager className="aspect-[16/10] w-full" /></div>
  </div></section><section className="py-13 sm:py-16"><div className={wrap}><Eyebrow>Service scope</Eyebrow><h2 className={`${h2} mt-3`}>What we clean</h2><ul className="mt-6 grid max-w-4xl gap-3 sm:grid-cols-2">{service.scope.map((item, index) => <li key={item} data-reveal style={{ '--i': index } as CSSProperties} className="flex min-h-15 items-center gap-3 rounded-md bg-paper p-4 font-semibold"><span className="text-jade-deep"><Icon name="check" /></span>{item}</li>)}</ul></div></section><QuoteBand service={service} /></>
}
const contacts = [['pin', 'Location', 'Cape Town, Western Cape, South Africa', ''], ['phone', 'Telephone', '068 888 5173', 'tel:+27688885173'], ['mail', 'Email', 'To be provided', ''], ['whatsapp', 'WhatsApp', 'To be provided', '']] as const
const ContactValue = ({ value, href }: { value: string; href: string }) => href ? <a href={href} className="font-semibold underline-offset-4 hover:underline">{value}</a> : <>{value}</>
const fields = [
  { id: 'fullName', label: 'Full name', type: 'text', auto: 'name', required: true },
  { id: 'company', label: 'Company name', type: 'text', auto: 'organization' },
  { id: 'email', label: 'Email', type: 'email', auto: 'email', required: true },
  { id: 'phone', label: 'Phone', type: 'tel', auto: 'tel' },
  { id: 'service', label: 'Cleaning service required', type: 'select', required: true, options: services.map((service) => [service.id, service.title]) },
  { id: 'location', label: 'Property location', type: 'text', required: true },
  { id: 'date', label: 'Preferred date', type: 'date' },
  { id: 'frequency', label: 'Cleaning frequency', type: 'select', options: ['One-off', 'Daily', 'Weekly', 'Fortnightly', 'Monthly', 'To be discussed'].map((value) => [value, value]) },
  { id: 'requirements', label: 'Additional requirements', type: 'textarea' },
]
const fieldStyle = 'mt-2 min-h-11 w-full min-w-0 rounded border border-jade-field bg-white px-3 py-2 text-base text-navy placeholder:text-muted'
function ContactPage() {
  const { search } = useLocation()
  const [values, setValues] = useState<Record<string, string>>({})
  useEffect(() => { const query = new URLSearchParams(search).get('service'); setValues((previous) => ({ ...previous, service: services.find((service) => service.id === query)?.id ?? previous.service ?? '' })) }, [search])
  const [result, setResult] = useState<{ ok: boolean; message: string; reference?: string }>()
  const [errors, setErrors] = useState<FieldErrors>({})
  const [sending, setSending] = useState(false)
  const honeypot = useRef<HTMLInputElement>(null)
  async function send() {
    if (sending) return
    setSending(true)
    try {
      const response = await sendEnquiry({ ...values, website: honeypot.current?.value ?? '' })
      setResult(response)
      if (!response.ok && response.errors && Object.keys(response.errors).length) { setErrors(response.errors); editing.current = true; setReview(false) }
    } catch { setResult({ ok: false, message: 'Unable to send the enquiry. Please check your connection and try again.' }) } finally { setSending(false) }
  }
  const [review, setReview] = useState(false)
  const summary = useRef<HTMLHeadingElement>(null)
  const first = useRef<HTMLInputElement>(null)
  const done = useRef<HTMLHeadingElement>(null)
  const editing = useRef(false)
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  useEffect(() => { if (review) summary.current?.focus(); else if (editing.current) { const firstError = Object.keys(errors)[0]; (firstError ? document.getElementById(`field-${firstError}`) : first.current)?.focus() } }, [review, errors])
  useEffect(() => { if (result?.ok) done.current?.focus() }, [result])
  function submit(e: FormEvent<HTMLFormElement>) { e.preventDefault(); setErrors({}); setResult(undefined); setReview(true) }
  return <><Intro label="Contact Us" title="Request a free quote." description="Tell us about your property and the cleaning you need, from one-off home cleaning to regular office or high-rise window cleaning." />
    <section className="bg-paper py-12 sm:py-16"><div className={`${wrap} grid items-start gap-7 lg:grid-cols-[1fr_340px]`}>
      <div className="min-w-0 rounded-lg border border-jade-line bg-white p-5 sm:p-8">
        {result?.ok ? <><span className="mb-4 grid size-12 place-items-center rounded-full bg-sage text-jade-deep"><Icon name="check" size={24} /></span><h2 ref={done} tabIndex={-1} className={`${h2} outline-none`}>Enquiry received</h2><p role="status" className="my-4 text-muted">{result.message}</p>{result.reference && <p className="mb-5 text-sm">Your reference: <strong className="font-bold text-navy">{result.reference}</strong></p>}<Link to="/" className={navy}>Return home</Link></> : review ? <><h2 ref={summary} tabIndex={-1} className={`${h2} outline-none`}>Review your enquiry</h2><p className="mt-3 text-muted">Check your details before sending.</p><dl className="my-6 grid gap-4 sm:grid-cols-2">{fields.map(({ id, label, options }) => <div key={id} className="min-w-0 rounded bg-paper p-3 text-sm"><dt className="font-bold">{label}</dt><dd className="mt-1 whitespace-pre-wrap wrap-anywhere text-muted">{options?.find(([value]) => value === values[id])?.[1] || values[id] || 'Not provided'}</dd></div>)}</dl>
          <p role="status" className="mb-3 text-red-800">{result?.message}</p><div className="flex flex-wrap gap-3"><button disabled={sending} type="button" className={gold} onClick={send}>{sending ? 'Sending…' : 'Send Enquiry'}</button><button disabled={sending} className={navy} type="button" onClick={() => { editing.current = true; setResult(undefined); setReview(false) }}>Edit enquiry</button><Link to="/" className={`${button} border border-jade-field`}>Return home</Link></div></>
          : <><h2 className={h2}>Tell us what you need.</h2><p id="form-note" className="mt-3 mb-6 text-sm leading-relaxed text-muted">We’ll use these details to review your request and follow up about cleaning services. Fields marked * are required.</p>
          {result && !result.ok && <p role="alert" className="-mt-2 mb-5 rounded border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">{result.message}</p>}
          <form aria-describedby="form-note" onSubmit={submit}><div className="grid gap-4 sm:grid-cols-2">
            {fields.map(({ id, label, type, auto, required, options }) => {
              const error = errors[id]
              const field = { id: `field-${id}`, name: id, value: values[id] ?? '', 'aria-invalid': error ? true : undefined, 'aria-describedby': error ? `error-${id}` : undefined, onChange: (e: { target: { value: string } }) => { const value = e.target.value; setValues((prev) => ({ ...prev, [id]: value })); if (errors[id]) setErrors(({ [id]: _removed, ...rest }) => rest) } }
              const style = `${fieldStyle} ${error ? 'border-red-700' : ''}`
              return <label key={id} className={`block min-w-0 text-sm font-bold ${type === 'textarea' ? 'sm:col-span-2' : ''}`}>{label}{required && ' *'}
                {type === 'select' ? <select {...field} className={style} required={required}><option value="">Select an option</option>{options?.map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select>
                  : type === 'textarea' ? <textarea {...field} maxLength={2500} className={`${style} min-h-28 resize-y`} placeholder="Tell us about the space, access or any areas that need attention." />
                  : <input {...field} ref={id === 'fullName' ? first : undefined} className={style} type={type} required={required} autoComplete={auto} maxLength={type === 'date' ? undefined : id === 'location' ? 250 : 160} min={type === 'date' ? today : undefined} />}
                {error && <span id={`error-${id}`} className="mt-1.5 block text-sm font-semibold text-red-800">{error}</span>}
              </label>
            })}
          </div>
          <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden"><label>Website<input ref={honeypot} name="website" tabIndex={-1} autoComplete="off" /></label></div>
          <button type="submit" className={`${navy} mt-5`}>Review Enquiry <Icon name="arrow" size={18} /></button></form></>}
      </div>
      <aside className="rounded-lg bg-sage p-6"><h2 className="font-display text-2xl font-extrabold tracking-tight">Contact information</h2><dl className="mt-4 divide-y divide-jade-line">{contacts.map(([icon, label, value, href]) => <div key={label} className="flex items-start gap-3 py-3"><span className="mt-0.5 text-jade-deep"><Icon name={icon} size={19} /></span><div><dt className="text-sm font-bold">{label}</dt><dd className="mt-0.5 text-sm text-muted"><ContactValue value={value} href={href} /></dd></div></div>)}</dl></aside>
    </div></section></>
}
export function Footer() {
  const lists = [['Company', nav], ['Services', services.map((service) => [servicePath(service), service.title])]] as const
  return <footer className="bg-jade pt-11 pb-5 text-jade-ink"><div className={wrap}>
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-[1.5fr_.7fr_1fr_1.2fr]">
      <div data-reveal><Brand /><p className="mt-3 text-sm font-bold tracking-wide text-jade-ink uppercase">Your space, our responsibility.</p><div className="mt-2 flex flex-wrap gap-x-4"><Link to="/workspace" className="inline-flex min-h-11 items-center text-sm text-jade-ink hover:underline">Staff workspace</Link><Link to="/workspace/demo" className="inline-flex min-h-11 items-center text-sm font-bold text-jade-ink hover:underline">Dashboard demo <span aria-hidden="true" className="ml-1">↗</span></Link></div><p className="mt-3 max-w-xs text-sm leading-relaxed text-jade-ink">Professional cleaning for homes, offices and commercial properties in Cape Town.</p></div>
      {lists.map(([title, links], index) => <div key={title} data-reveal style={{ '--i': index + 1 } as CSSProperties}><h2 className="font-display text-base font-extrabold">{title}</h2><ul className="mt-2">{links.map(([href, label]) => <li key={href}><Link to={href} className="inline-flex min-h-11 items-center text-sm text-jade-ink hover:text-jade-ink hover:underline">{label}</Link></li>)}</ul></div>)}
      <div data-reveal style={{ '--i': 3 } as CSSProperties}><h2 className="font-display text-base font-extrabold">Contact</h2><ul className="mt-4 space-y-3">{contacts.map(([icon, label, value, href]) => <li key={label} className="flex items-start gap-2 text-sm text-jade-ink"><span className="text-jade-ink"><Icon name={icon} size={17} /></span>{label === 'Location' ? value : <span>{label}: <ContactValue value={value} href={href} /></span>}</li>)}</ul></div>
    </div><div className="mt-7 flex flex-col gap-2 border-t border-jade-ink/40 pt-5 pr-13 text-sm text-jade-ink xl:flex-row xl:justify-between"><p>© {new Date().getFullYear()} Reliable Cleaning.</p><p>{registered} <span className="hidden sm:inline">·</span> <span className="block sm:inline">Reg. No. {registration}</span></p></div>
  </div></footer>
}
export function WhatsApp() {
  const dialog = useRef<HTMLDialogElement>(null)
  return <><button type="button" aria-label="WhatsApp contact availability" title="WhatsApp contact availability" onClick={() => dialog.current?.showModal()} className="ping-soft fixed right-4 bottom-4 z-30 grid size-13 place-items-center rounded-full border border-white/70 bg-jade text-jade-ink shadow-lg hover:bg-jade-hover sm:right-6 sm:bottom-6"><Icon name="whatsapp" size={25} /></button>
    <dialog ref={dialog} aria-labelledby="whatsapp-title" onClick={(e) => { if (e.target === e.currentTarget) dialog.current?.close() }} className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-lg bg-white text-navy shadow-2xl backdrop:bg-navy/65">
      <div className="p-6"><div className="flex items-center justify-between gap-3"><h2 id="whatsapp-title" className="font-display text-2xl font-extrabold">WhatsApp</h2><button autoFocus type="button" aria-label="Close WhatsApp information" className="grid size-11 place-items-center rounded border border-sage" onClick={() => dialog.current?.close()}><Icon name="close" /></button></div>
        <p className="mt-3 mb-6 leading-relaxed text-muted">A WhatsApp number is still to be provided. In the meantime, you can explore the quote enquiry form.</p><Link to="/contact" className={navy} onClick={() => dialog.current?.close()}>Open Enquiry Form <Icon name="arrow" size={18} /></Link>
      </div>
    </dialog></>
}
export default function PublicSite() {
  const path = useLocation().pathname.replace(/(.)\/+$/, '$1')
  const service = services.find((item) => servicePath(item) === path)
  useMotion(path)
  return <><div aria-hidden="true" className="scroll-progress" /><Header url={path} /><main key={path} id="main" tabIndex={-1} className="page-in scroll-mt-[118px] outline-none text-navy">
      {path === '/' ? <HomePage /> : path === '/about' ? <AboutPage /> : path === '/services' ? <><Intro label="Our Services" title="Professional cleaning for every space." description="Explore window, office, home and general cleaning services for residential and commercial properties across Cape Town." /><ServiceGrid /><QuoteBand /></> : path === '/contact' ? <ContactPage /> : service ? <ServicePage service={service} /> : <><Intro label="404" title="Page not found." description="The page you’re looking for may have moved." /><div className={`${wrap} py-10`}><Link to="/" className={navy}>Return Home <Icon name="arrow" size={18} /></Link></div></>}
    </main><Footer /><WhatsApp /></>
}
