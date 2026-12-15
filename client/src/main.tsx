import { StrictMode, lazy, Suspense, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import PublicSite from './components/PublicSite'
import './styles.css'
import { bootMotion } from './lib/motion'

bootMotion()

const Workspace = lazy(() => import('./workspace/Workspace'))
const DemoDashboard = lazy(() => import('./workspace/DemoDashboard'))
const LoginPage = lazy(() => import('./pages/LoginPage'))
const QuotePage = lazy(() => import('./pages/QuotePage'))

const titles: Record<string, string> = {
  '/': 'Reliable Cleaning | Professional Cleaning in Cape Town', '/about': 'About Us | Reliable Cleaning',
  '/services': 'Cleaning Services | Reliable Cleaning', '/contact': 'Contact Us | Reliable Cleaning',
  '/services/window-cleaning': 'Window Cleaning in Cape Town | Reliable Cleaning', '/services/office-cleaning': 'Office Cleaning in Cape Town | Reliable Cleaning',
  '/services/home-cleaning': 'Home Cleaning in Cape Town | Reliable Cleaning', '/services/general-cleaning': 'General Cleaning in Cape Town | Reliable Cleaning',
  '/workspace/demo': 'Dashboard Demo | Reliable Cleaning', '/login': 'Staff Login | Reliable Cleaning',
}

function RouteEffects() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    const path = pathname.replace(/(.)\/+$/, '$1')
    document.title = titles[path] ?? (path.startsWith('/quote/') ? 'Your Quotation | Reliable Cleaning' : path.startsWith('/workspace') ? 'Business Workspace | Reliable Cleaning' : 'Page not found | Reliable Cleaning')
    if (!hash) window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior })
  }, [pathname, hash])
  return null
}

const loading = <div className="grid min-h-screen place-items-center bg-paper font-sans text-sm font-semibold text-navy">Loading…</div>

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <RouteEffects />
      <Suspense fallback={loading}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/quote/:token" element={<QuotePage />} />
          <Route path="/workspace/demo" element={<DemoDashboard />} />
          <Route path="/workspace/*" element={<Workspace />} />
          <Route path="*" element={<PublicSite />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  </StrictMode>,
)
