import express from 'express'
import helmet from 'helmet'
import compression from 'compression'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { ensureAdmin } from './db.js'
import { api } from './routes.js'
import { sameOrigin } from './security.js'
import { pageMeta, publicPaths } from './seo.js'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const dist = join(root, 'client', 'dist')
const app = express()
app.disable('x-powered-by')
app.set('trust proxy', 1) // Railway / reverse proxy

app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
      'img-src': ["'self'", 'data:', 'blob:'],
      'connect-src': ["'self'"],
      'upgrade-insecure-requests': process.env.NODE_ENV === 'production' ? [] : null,
    },
  },
  crossOriginEmbedderPolicy: false,
}))
app.use(compression())
app.use('/api', express.json({ limit: '64kb' }), sameOrigin, (_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next() }, api)

const origin = (req) => process.env.PUBLIC_URL?.replace(/\/$/, '') || `${req.protocol}://${req.get('host')}`
app.get('/robots.txt', (req, res) => res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /workspace\nDisallow: /login\nDisallow: /quote/\nDisallow: /api/\nSitemap: ${origin(req)}/sitemap.xml\n`))
app.get('/sitemap.xml', (req, res) => res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${publicPaths.map((p) => `<url><loc>${origin(req)}${p}</loc><changefreq>monthly</changefreq><priority>${p === '/' ? '1.0' : '0.8'}</priority></url>`).join('')}</urlset>`))

if (existsSync(dist)) {
  const template = readFileSync(join(dist, 'index.html'), 'utf8')
  app.use('/assets', express.static(join(dist, 'assets'), { immutable: true, maxAge: '1y', index: false }))
  app.use(express.static(dist, { index: false, maxAge: '7d' }))
  app.get(/^\/(?!api\/).*/, (req, res) => {
    const meta = pageMeta(req.path)
    res.status(meta.status).setHeader('Cache-Control', 'no-cache')
    res.type('html').send(template
      .replace(/<title>.*?<\/title>/, `<title>${meta.title}</title>`)
      .replace(/(<meta name="description" content=")[^"]*/, `$1${meta.description}`)
      .replace('<!--robots-->', meta.noindex ? '<meta name="robots" content="noindex, nofollow">' : ''))
  })
} else {
  app.get('/', (_req, res) => res.send('API running. Build the client with "npm run build".'))
}

ensureAdmin()
const port = Number(process.env.PORT) || 3000
app.listen(port, '0.0.0.0', () => console.log(`Reliable Cleaning running on http://localhost:${port}`))
