# FORSSATI — فرصتي

Moroccan Opportunities Platform connecting job seekers, students, skilled workers, freelancers, employers, and verified training providers across Morocco.

## Core Principles
- Job seekers never pay to access job opportunities or submit applications.
- Employer verification (ICE & RC) and job moderation protect users from fraudulent listings.
- Multilingual support: Arabic (default RTL), French (LTR), and English (LTR).

## Architecture
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Vite (`envPrefix: ['VITE_', 'NEXT_PUBLIC_']`), `vite-plugin-pwa`, `@supabase/ssr`.
- **Supabase SSR & Client Modules**:
  - `src/lib/supabase/client.ts`: Browser client (`createBrowserClient`) using `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
  - `src/lib/supabase/server.ts` & `src/lib/supabase/middleware.ts`: Next.js App Router SSR cookie client & session refresh helper (`@supabase/ssr`).
  - `server/supabase.ts`: Server-side Express SSR client, admin client (`SUPABASE_SERVICE_ROLE_KEY` server-side only), and live connectivity probe (`/api/health/supabase`).
- **Backend Runtime**: Express (`server.ts`) with SQLite (`better-sqlite3`) local fallback when Supabase keys are unconfigured, optional Email & WhatsApp adapters (`server/notifications.ts`), `scrypt` password hashing, HMAC-signed bearer sessions, `multer` magic-byte file upload validation, and `@google/genai` server-side adapter (`gemini-4-hydrogen` + structured deterministic fallback).

## Environment Variables
See `.env.example`:
- `NEXT_PUBLIC_SUPABASE_URL=https://mnxmcxylosxtjkxiqihp.supabase.co`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=` (public client-safe publishable key)
- `SUPABASE_SERVICE_ROLE_KEY=` (server-only secret; never exposed to client)
- `EMAIL_PROVIDER_API_KEY`, `EMAIL_FROM_ADDRESS`, `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` (optional; skipped gracefully if unset)

## Local Development & Verification
```bash
npm install
npm test          # Run domain + Supabase migration & SSR unit tests
npm run lint      # TypeScript type-check
npm run lint:eslint # ESLint check
npm run build     # Production Vite build
npm run dev       # Start Express + Vite dev server on port 3000
```

## Supabase Database Migrations & Security Checks
1. Apply versioned migrations in order in Supabase SQL Editor or via Supabase CLI (`supabase db push`):
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_rls_policies.sql`
   - `supabase/migrations/0003_storage_and_functions.sql`
2. Seed Moroccan reference geography and clearly labeled `[Demo]` showcase data:
   - `supabase/seed.sql`
3. Run PostgreSQL RLS security verification checks:
   - `supabase/tests/rls_security_tests.sql`
4. Verify live connection via `GET /api/health/supabase`.

## GitHub Pages (static demo)
GitHub Pages has no backend, so `.github/workflows/deploy-pages.yml` builds the app with
`VITE_BASE=/forsati/` and `VITE_STATIC_DEMO=true`. In this mode `src/lib/demoApi.ts` answers every
`/api/*` call from `public/demo-data.json` (writes are accepted but not saved).
- Regenerate the snapshot: start `npm run dev`, then `node scripts/make-demo-snapshot.mjs`.
- Demo logins: `employer@demo.forssati.ma` or `academy@demo.forssati.ma` / `Demo@Forssati2026`; registering any candidate works.
- In the repo settings, set **Pages → Source: GitHub Actions**.
