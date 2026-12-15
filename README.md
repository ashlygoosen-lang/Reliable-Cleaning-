# Reliable Cleaning – website + staff CRM

React (Vite, Tailwind v4) frontend and Express backend rebuilt from the Figma Make export.
The design (colours, fonts, spacing, animations, copy) and image file names are unchanged.

## Run locally
```bash
npm install
cp .env.example .env        # set ADMIN_EMAIL / ADMIN_PASSWORD
npm run build && node --env-file=.env --no-warnings server/index.js   # http://localhost:3000
# or live reload: npm run dev  (site on :5173, API on :3000)
```
Requires Node 22.13+ (uses the built-in `node:sqlite`, no native modules).

## Pages
Public: `/`, `/about`, `/services`, `/services/{window|office|home|general}-cleaning`, `/contact`
Staff: `/workspace` (sign in → overview, enquiries, customers, quotations, printable quote), `/workspace/demo` (sample data, no sign-in)

## API
- `POST /api/enquiries` – public quote form (validated, rate-limited, spam honeypot, optional email alert)
- `POST /api/auth/login|logout`, `GET /api/auth/me`
- `/api/staff/*` (signed-in only): `stats`, `enquiries` (+ `.csv` export, PATCH status/notes, `POST :id/convert`), `customers`, `quotations` (totals always calculated on the server)

## Deploy on Railway (one service)
1. Push to GitHub, create a Railway service from the repo (uses `railway.json`).
2. Add a **Volume** mounted at `/data`; set `DATABASE_PATH=/data/reliable-cleaning.db`.
3. Set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SESSION_SECRET` (and optionally the Resend variables).

## Photos
The export's `.webp` files were Git LFS pointers, not images. Put the real photos in
`client/public/images/` with the same names (`high-rise`, `window`, `office`, `home`, `general` `.webp`).
Commit them as normal files (not LFS) so Railway receives them. `npm run build` warns while any are still pointers.
