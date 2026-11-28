# FORSSATI Security Checklist

- [x] **No Exposed Secrets**: `GEMINI_API_KEY`, `SESSION_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `EMAIL_PROVIDER_API_KEY`, and `WHATSAPP_API_TOKEN` stay strictly server-side in `process.env`. Only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are exposed to client code.
- [x] **Server-Side Supabase Guard**: `src/lib/supabase/server.ts` and `server/supabase.ts` guard against browser execution so service-role credentials can never leak to client bundles.
- [x] **Comprehensive PostgreSQL RLS**: Every table in `supabase/migrations/0001_initial_schema.sql` has Row Level Security enabled and explicit least-privilege policies in `supabase/migrations/0002_rls_policies.sql`.
- [x] **Role & Company Verification Guards**: `handle_new_user()` restricts self-registration to `candidate`, `employer`, or `training_provider`; `guard_company_verification()` prevents company owners from self-verifying via REST updates.
- [x] **Password Hashing**: `crypto.scryptSync` with per-user 16-byte random salt and `crypto.timingSafeEqual`.
- [x] **Private CV Access Control**: Resumes are validated via magic bytes + MIME + 5 MB limit, stored in private storage (`private-resumes` bucket / non-static server folder), and accessible only to the owner, applied employers, or staff.
- [x] **XSS & URL Safety**: React safe bindings + `isSafeHttpUrl` blocking `javascript:` and `data:` schemes.
- [x] **Rate Limiting, Audit Logs & CSV Safety**: Auth, write, and AI routes use sliding-window rate limits, persistent audit/security logs, and CSV formula neutralization.
