import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { Eyebrow, Icon, h2, wrap } from './PublicSite'

// To add a photo: put a portrait (4:5, e.g. 800x1000) in client/public/images/team/ and set `photo` to its file name.
// Until then the card shows the person's initials.
type Member = { name: string; initials: string; role: string; icon: ReactNode; focus: string[]; bio: string[]; photo?: string }
const team: Member[] = [
  { name: 'Mr Mkhulili Mato', initials: 'MM', role: 'General Manager', focus: ['Strategic direction', 'Daily operations', 'Operational standards'],
    icon: <><circle cx="12" cy="12" r="9" /><path d="m15.8 8.2-2.3 5.3-5.3 2.3 2.3-5.3 5.3-2.3Z" /></>,
    bio: ['Provides overall leadership and strategic direction to the company.', 'Oversees daily operations, coordinates departmental activities, implements management strategies, and ensures that the company achieves its business objectives and maintains high operational standards.'] },
  { name: 'Ms Nolusindiso Njobeni', initials: 'NN', role: 'Financial Manager', focus: ['Budgeting and planning', 'Expenditure control', 'Financial reporting'],
    icon: <path d="M4 20h16M6.5 16v-4m5.5 4V8m5.5 8V4" />,
    bio: ['Responsible for the company’s financial management, budgeting, financial planning, expenditure control, financial reporting, and accountability.', 'Ensures sound financial practices and supports sustainable business growth.'] },
  { name: 'Ms Nolukolo Njemula', initials: 'NN', role: 'Human Resources Manager', focus: ['Recruitment', 'Employee relations', 'Staff development'],
    icon: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.8a3.5 3.5 0 0 1 0 6.4m2.2 3.4c2 .8 3.3 2.7 3.3 5.4" /></>,
    bio: ['Oversees human resource management, recruitment, employee relations, staff development, workplace policies, and performance management.', 'Promotes a professional, inclusive, and productive working environment.'] },
  { name: 'Mr Vincent Kafula', initials: 'VK', role: 'Communications & Executive Assistant', focus: ['Corporate communications', 'Public relations', 'Executive support'],
    icon: <path d="M4 10v4h3l9 4.5v-13L7 10H4Zm3 4 1.5 5.5H11L9.8 15.4M19 9.5a4 4 0 0 1 0 5" />,
    bio: ['Responsible for managing the company’s internal and external communications, corporate correspondence, public relations, stakeholder engagement, and brand representation.', 'Provides executive administrative support to senior management, coordinates meetings and official engagements, prepares management communications and reports, and assists with the implementation of strategic decisions.', 'Ensures effective communication, efficient executive coordination, and professional corporate representation.'] },
]
const values = ['Integrity', 'Transparency', 'Accountability', 'Innovation', 'Teamwork']
// Every card grows to a full portrait as soon as the first photo is added, so image sizes stay consistent.
const hasPhotos = team.some((person) => person.photo)
const delay = (i: number) => ({ '--i': i }) as CSSProperties

function Portrait({ person }: { person: Member }) {
  return person.photo
    ? <img src={`/images/team/${person.photo}`} alt={`${person.name}, ${person.role}`} width={800} height={1000} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover object-top transition-transform duration-[1.2s] ease-expo motion-safe:group-hover:scale-[1.04]" />
    : <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(120%_90%_at_85%_0%,#00845a,#005f3f_38%,#08291d_82%)]">
        <span className="absolute top-3 right-5 font-display text-[92px] leading-none font-extrabold tracking-[-.06em] text-white/15 transition-transform duration-[1.2s] ease-expo select-none motion-safe:group-hover:-translate-x-2">{person.initials}</span>
      </div>
}

function Profile({ person, onClose }: { person: Member; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { const el = dialog.current; if (el && !el.open) el.showModal() }, [])
  return <dialog ref={dialog} onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) dialog.current?.close() }} aria-labelledby="profile-name" className="fixed inset-0 m-auto max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] max-w-xl overflow-y-auto rounded-2xl bg-white p-0 text-navy shadow-2xl backdrop:bg-navy/70 open:animate-panel-in">
    <div className="flex items-start justify-between gap-4 bg-navy p-6 text-white sm:px-8">
      <div><h3 id="profile-name" className="font-display text-2xl leading-tight font-extrabold tracking-tight sm:text-[28px]">{person.name}</h3><p className="mt-1.5 font-bold text-jade-light">{person.role}</p></div>
      <button type="button" aria-label="Close profile" onClick={() => dialog.current?.close()} className="grid size-11 shrink-0 place-items-center rounded-lg border border-white/30 transition-colors hover:bg-white hover:text-navy"><Icon name="close" /></button>
    </div>
    <div className="space-y-4 p-6 leading-relaxed text-muted sm:px-8 sm:py-7">{person.bio.map((text) => <p key={text}>{text}</p>)}</div>
  </dialog>
}

export function Team() {
  const [open, setOpen] = useState<Member | null>(null)
  return <>
    <section id="team" aria-labelledby="team-heading" className="scroll-mt-32 bg-white py-14 sm:py-20"><div className={wrap}>
      <div data-reveal className="mb-9 grid gap-5 sm:mb-12 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
        <div><Eyebrow>Our Management Team</Eyebrow><h2 id="team-heading" className={`${h2} mt-3 text-balance`}>Meet our leadership team.</h2></div>
        <div><p className="text-lg leading-relaxed font-medium text-navy">Our company is led by a dedicated management team committed to operational excellence, financial accountability, employee development, and effective corporate communication.</p>
          <p className="mt-3 leading-relaxed text-muted">Each member of the management team plays an important role in ensuring the company’s strategic objectives are achieved through strong leadership, professionalism, teamwork, and responsible decision-making.</p></div>
      </div>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{team.map((person, i) => <li key={person.name} data-reveal style={delay(i)} className="grid min-w-0">
        <article className="group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-jade-line bg-white shadow-[0_6px_24px_#08291d0d] transition-[box-shadow,translate] duration-500 ease-expo hover:shadow-[0_24px_48px_-14px_#08291d40] motion-safe:hover:-translate-y-1">
          <div className={`relative isolate flex flex-col justify-between overflow-hidden bg-navy p-5 text-white ${hasPhotos ? 'aspect-square sm:aspect-[4/5]' : 'min-h-60 lg:min-h-68'}`}>
            <div className="absolute inset-0 -z-10"><Portrait person={person} /><div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(0deg,#061e16f5_4%,#061e16b8_30%,transparent_62%)]" /></div>
            <span aria-hidden="true" className="grid size-11 place-items-center rounded-lg bg-white text-jade-deep"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{person.icon}</svg></span>
            <div className="lg:min-h-[72px]"><h3 className="font-display text-[22px] leading-[1.15] font-extrabold tracking-tight">{person.name}</h3><p className="mt-1.5 text-sm leading-snug font-bold text-jade-light">{person.role}</p></div>
          </div>
          <ul aria-label="Areas of responsibility" className="flex-1 space-y-2.5 px-5 pt-5 pb-3 text-sm font-semibold">{person.focus.map((item) => <li key={item} className="flex items-start gap-2.5"><span className="mt-0.5 text-jade-deep"><Icon name="check" size={16} /></span>{item}</li>)}</ul>
          <button type="button" aria-haspopup="dialog" aria-label={`Read profile: ${person.name}`} onClick={() => setOpen(person)} className="mx-5 mb-2 flex min-h-12 items-center justify-between border-t border-jade-line text-left text-sm font-bold text-jade-deep after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-4 focus-visible:after:outline-jade-deep">Read profile<span className="transition-transform duration-500 ease-expo motion-safe:group-hover:translate-x-1"><Icon name="arrow" size={17} /></span></button>
        </article></li>)}</ul>
    </div></section>
    {open && <Profile key={open.name} person={open} onClose={() => setOpen(null)} />}
    <section aria-labelledby="philosophy-heading" className="bg-navy py-14 text-white sm:py-20"><div className={wrap}>
      <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
        <div data-reveal><Eyebrow light>Our Management Philosophy</Eyebrow><h2 id="philosophy-heading" className={`${h2} mt-3 text-balance`}>Effective leadership is the foundation of a successful organisation.</h2></div>
        <div data-reveal style={delay(1)} className="leading-relaxed text-jade-mist lg:pt-8"><p>Our management team is guided by the principles of integrity, transparency, accountability, innovation, and teamwork.</p><p className="mt-4">Through collaboration and a shared commitment to excellence, we strive to build a sustainable organisation, deliver quality services, create opportunities, and establish lasting relationships with our clients, employees, partners, and stakeholders.</p></div>
      </div>
      <ul data-reveal style={delay(2)} className="mt-10 grid border-t border-white/25 sm:mt-14 sm:grid-cols-5">{values.map((value) => <li key={value} className="border-b border-white/15 py-3.5 font-display text-lg font-extrabold tracking-tight text-jade-light sm:border-0 sm:pt-5 sm:pb-0 sm:text-base lg:text-xl">{value}</li>)}</ul>
    </div></section>
  </>
}
