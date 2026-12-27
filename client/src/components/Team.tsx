import type { CSSProperties } from 'react'
import { Eyebrow, h2, wrap } from './PublicSite'

// To add a photo: put a portrait (4:5, e.g. 800x1000) in client/public/images/team/ and set `photo` to its file name.
// Until then the card shows the person's initials.
type Member = { name: string; initials: string; role: string; bio: string; photo?: string }
const team: Member[] = [
  { name: 'Mr Mkhulili Mato', initials: 'MM', role: 'General Manager', bio: 'Provides overall leadership and strategic direction to the company. Oversees daily operations, coordinates departmental activities, implements management strategies, and ensures that the company achieves its business objectives and maintains high operational standards.' },
  { name: 'Ms Nolusindiso Njobeni', initials: 'NN', role: 'Financial Manager', bio: 'Responsible for the company’s financial management, budgeting, financial planning, expenditure control, financial reporting, and accountability. Ensures sound financial practices and supports sustainable business growth.' },
  { name: 'Ms Nolukolo Njemula', initials: 'NN', role: 'Human Resources Manager', bio: 'Oversees human resource management, recruitment, employee relations, staff development, workplace policies, and performance management. Promotes a professional, inclusive, and productive working environment.' },
  { name: 'Mr Vincent Kafula', initials: 'VK', role: 'Communications & Executive Assistant', bio: 'Responsible for managing the company’s internal and external communications, corporate correspondence, public relations, stakeholder engagement, and brand representation. Provides executive administrative support to senior management, coordinates meetings and official engagements, prepares management communications and reports, and assists with the implementation of strategic decisions. Ensures effective communication, efficient executive coordination, and professional corporate representation.' },
]
const values = ['Integrity', 'Transparency', 'Accountability', 'Innovation', 'Teamwork']
const delay = (i: number) => ({ '--i': i }) as CSSProperties

export function Team() {
  return <>
    <section id="team" aria-labelledby="team-heading" className="scroll-mt-32 border-t border-jade-line bg-white py-13 sm:py-17"><div className={wrap}>
      <div data-reveal className="mb-8 grid gap-4 sm:mb-10 md:grid-cols-2 md:items-end md:gap-12">
        <div><Eyebrow>Our Management Team</Eyebrow><h2 id="team-heading" className={`${h2} mt-3`}>Meet our leadership team.</h2></div>
        <p className="leading-relaxed text-muted">Our company is led by a dedicated management team committed to operational excellence, financial accountability, employee development, and effective corporate communication. Each member of the management team plays an important role in ensuring the company’s strategic objectives are achieved through strong leadership, professionalism, teamwork, and responsible decision-making.</p>
      </div>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{team.map((person, i) => <li key={person.name} data-reveal style={delay(i)} className="grid min-w-0">
        <article className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-jade-line bg-white shadow-[0_6px_24px_#08291d09] transition-shadow duration-500 hover:shadow-[0_22px_44px_-12px_#08291d33]">
          <div className="aspect-[4/5] overflow-hidden bg-navy max-sm:aspect-[4/3]">
            {person.photo
              ? <img src={`/images/team/${person.photo}`} alt={`${person.name}, ${person.role}`} width={800} height={1000} loading="lazy" decoding="async" className="h-full w-full object-cover object-top transition-transform duration-[1.2s] ease-expo motion-safe:group-hover:scale-[1.04]" />
              : <div aria-hidden="true" className="grid h-full w-full place-items-center bg-[radial-gradient(circle_at_50%_35%,#005f3f,#08291d_75%)]"><span className="grid size-28 place-items-center rounded-full border border-jade-light/50 font-display text-4xl font-extrabold tracking-tight text-jade-light transition-transform duration-700 ease-expo motion-safe:group-hover:scale-105">{person.initials}</span></div>}
          </div>
          <div className="flex flex-1 flex-col p-5"><h3 className="font-display text-[19px] leading-tight font-extrabold tracking-tight">{person.name}</h3><p className="mt-1.5 text-sm font-bold text-jade-deep lg:min-h-10">{person.role}</p><p className="mt-3 border-t border-jade-line pt-3 text-sm leading-relaxed text-muted">{person.bio}</p></div>
        </article></li>)}</ul>
    </div></section>
    <section aria-labelledby="philosophy-heading" className="bg-navy py-13 text-white sm:py-17"><div className={`${wrap} grid gap-6 md:grid-cols-2 lg:gap-16`}>
      <div data-reveal><Eyebrow light>Our Management Philosophy</Eyebrow><h2 id="philosophy-heading" className={`${h2} mt-3 text-balance`}>Effective leadership is the foundation of a successful organisation.</h2></div>
      <div data-reveal style={delay(1)}><p className="leading-relaxed text-jade-mist">Our management team is guided by the principles of integrity, transparency, accountability, innovation, and teamwork.</p><p className="mt-4 leading-relaxed text-jade-mist">Through collaboration and a shared commitment to excellence, we strive to build a sustainable organisation, deliver quality services, create opportunities, and establish lasting relationships with our clients, employees, partners, and stakeholders.</p>
        <ul className="mt-6 flex flex-wrap gap-2.5">{values.map((value) => <li key={value} className="rounded-full border border-jade-light/45 px-4 py-2 text-sm font-bold text-jade-light">{value}</li>)}</ul></div>
    </div></section>
  </>
}
