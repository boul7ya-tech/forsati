// Generates public/demo-data.json from a running local server (npm run dev).
// Used by the static GitHub Pages "demo mode" (no backend available there).
import fs from 'node:fs';

const BASE = process.env.SNAPSHOT_BASE || 'http://localhost:3000';
const DEMO_PASSWORD = 'Demo@Forssati2026';

async function get(path, token) {
  const res = await fetch(BASE + path, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) return null;
  return res.json();
}
async function login(email) {
  const res = await fetch(BASE + '/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: DEMO_PASSWORD }),
  });
  return res.ok ? res.json() : null;
}

const out = { generatedAt: new Date().toISOString(), password: DEMO_PASSWORD, sessions: {}, dashboards: {} };
out.meta = await get('/api/meta');
out.jobs = (await get('/api/jobs?pageSize=50'))?.items ?? [];
out.jobDetails = {};
for (const j of out.jobs) out.jobDetails[j.id] = await get(`/api/jobs/${j.id}`);
out.companies = (await get('/api/companies'))?.items ?? [];
out.companyDetails = {};
for (const c of out.companies) out.companyDetails[c.id] = await get(`/api/companies/${c.id}`);
out.training = (await get('/api/training'))?.items ?? [];
out.trainingDetails = {};
for (const t of out.training) out.trainingDetails[t.id] = await get(`/api/training/${t.id}`);
out.gigs = (await get('/api/gigs'))?.items ?? [];

const accounts = {
  employer: ['employer@demo.forssati.ma', '/api/employer/dashboard'],
  training_provider: ['academy@demo.forssati.ma', '/api/provider/dashboard'],
};
for (const [role, [email, dash]] of Object.entries(accounts)) {
  const s = await login(email);
  if (!s) continue;
  out.sessions[email] = s.user;
  out.dashboards[role] = await get(dash, s.token);
}
// Candidate: register a throwaway user to capture an empty-but-valid dashboard shape
const reg = await fetch(BASE + '/api/auth/register', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: `snap${Date.now()}@example.ma`, password: 'Snapshot1234!Pass', fullName: 'Demo Candidate', role: 'candidate' }),
}).then((r) => (r.ok ? r.json() : null));
if (reg) {
  out.candidateUser = reg.user;
  out.dashboards.candidate = await get('/api/candidate/dashboard', reg.token);
}
fs.writeFileSync('public/demo-data.json', JSON.stringify(out));
console.log('jobs', out.jobs.length, 'companies', out.companies.length, 'training', out.training.length, 'gigs', out.gigs.length, 'dashboards', Object.keys(out.dashboards));
