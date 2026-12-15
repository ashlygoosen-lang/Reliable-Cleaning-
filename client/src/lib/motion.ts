// Motion engine for the public site.
// - [data-reveal] elements animate in when they scroll into view (all browsers).
// - [data-parallax="0.15"] elements drift with scroll.
// - [data-tilt] cards follow the pointer with a soft 3D tilt and spotlight (fine pointers only).
// - The header gains depth once the page scrolls; a slim progress bar tracks reading position.
// Everything switches off for people who prefer reduced motion.
import { useEffect } from 'react'

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Call once at startup, before the first render, so hidden "before" states never flash. */
export function bootMotion() {
  if (!reduced()) document.documentElement.classList.add('motion')
}

let observer: IntersectionObserver | null = null
function revealObserver() {
  if (observer) return observer
  observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      entry.target.classList.add('is-in')
      observer!.unobserve(entry.target)
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 })
  return observer
}

function scan() {
  const elements = document.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-in)')
  if (reduced() || !('IntersectionObserver' in window)) { elements.forEach((el) => el.classList.add('is-in')); return }
  const io = revealObserver()
  elements.forEach((el) => io.observe(el))
}

let scrollBound = false
function bindScroll() {
  if (scrollBound) return
  scrollBound = true
  let ticking = false
  const update = () => {
    ticking = false
    const y = window.scrollY
    const max = document.documentElement.scrollHeight - window.innerHeight
    document.documentElement.style.setProperty('--scroll-progress', String(max > 0 ? Math.min(1, y / max) : 0))
    document.documentElement.toggleAttribute('data-scrolled', y > 8)
    if (reduced()) return
    document.querySelectorAll<HTMLElement>('[data-parallax]').forEach((el) => {
      const rect = el.getBoundingClientRect()
      if (rect.bottom < 0 || rect.top > window.innerHeight) return
      const speed = Number(el.dataset.parallax) || 0.15
      el.style.setProperty('--parallax', `${(rect.top * -speed).toFixed(1)}px`)
    })
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update) } }
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll, { passive: true })
  update()
}

let tiltBound = false
function bindTilt() {
  if (tiltBound || reduced() || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
  tiltBound = true
  document.addEventListener('pointermove', (event) => {
    const card = (event.target as HTMLElement).closest?.<HTMLElement>('[data-tilt]')
    document.querySelectorAll<HTMLElement>('[data-tilt][data-tilting]').forEach((el) => { if (el !== card) { el.removeAttribute('data-tilting'); el.style.removeProperty('--rx'); el.style.removeProperty('--ry') } })
    if (!card) return
    const r = card.getBoundingClientRect()
    const x = (event.clientX - r.left) / r.width
    const y = (event.clientY - r.top) / r.height
    card.setAttribute('data-tilting', '')
    card.style.setProperty('--rx', `${((0.5 - y) * 3.5).toFixed(2)}deg`)
    card.style.setProperty('--ry', `${((x - 0.5) * 4.5).toFixed(2)}deg`)
    card.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`)
    card.style.setProperty('--my', `${(y * 100).toFixed(1)}%`)
  }, { passive: true })
  document.addEventListener('pointerleave', () => document.querySelectorAll<HTMLElement>('[data-tilting]').forEach((el) => el.removeAttribute('data-tilting')))
}

/** Re-scan for new reveal targets whenever the route (or a keyed view) changes. */
export function useMotion(key: string) {
  useEffect(() => {
    bindScroll()
    bindTilt()
    const frame = requestAnimationFrame(scan)
    // Catch late-mounting content (lazy pages, state changes) without polling.
    const mutations = new MutationObserver(() => scan())
    mutations.observe(document.getElementById('root') ?? document.body, { childList: true, subtree: true })
    return () => { cancelAnimationFrame(frame); mutations.disconnect() }
  }, [key])
}
