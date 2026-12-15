import { serviceOptions } from '../shared/business.js'

const site = 'Reliable Cleaning'
const fallback = 'Professional window, high-rise, home, office and general cleaning across Cape Town. Request a free quote for your property.'
const pages = new Map([
  ['/', { title: `${site} | Professional Cleaning in Cape Town`, description: fallback }],
  ['/about', { title: `About Us | ${site}`, description: 'RELIABLE CLEANING provides professional cleaning for homes, offices and commercial properties in Cape Town.' }],
  ['/services', { title: `Cleaning Services | ${site}`, description: 'Window, office, home and general cleaning services for residential and commercial properties across Cape Town.' }],
  ['/contact', { title: `Contact Us | ${site}`, description: 'Request a free cleaning quote in Cape Town, from one-off home cleaning to regular office or high-rise window cleaning.' }],
  ...serviceOptions.map(({ value, label }) => [`/services/${value}-cleaning`, { title: `${label} in Cape Town | ${site}`, description: `${label} for residential and commercial properties across Cape Town. Request a free quote.` }]),
])

export function pageMeta(path) {
  const clean = path.length > 1 ? path.replace(/\/+$/, '') : path
  if (pages.has(clean)) return { status: 200, ...pages.get(clean) }
  if (clean === '/login') return { status: 200, noindex: true, title: `Staff Login | ${site}`, description: 'Staff sign-in' }
  if (clean.startsWith('/quote/')) return { status: 200, noindex: true, title: `Your Quotation | ${site}`, description: 'Your Reliable Cleaning quotation' }
  if (clean === '/workspace' || clean.startsWith('/workspace/')) {
    return { status: 200, noindex: true, title: clean === '/workspace/demo' ? `Dashboard Demo | ${site}` : `Business Workspace | ${site}`, description: 'Staff workspace' }
  }
  return { status: 404, noindex: true, title: `Page not found | ${site}`, description: fallback }
}

export const publicPaths = [...pages.keys()]
