import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getSupabasePublicConfig } from './env';
import { createSupabaseServerClient } from './server';
import {
  getNotificationIntegrationsStatus,
  sendOptionalEmailNotification,
  sendOptionalWhatsAppNotification,
} from '../../../server/notifications';
import {
  supabase,
  getSupabaseClient,
  createServerSupabaseClient,
  requireServerSupabaseClient,
} from '../supabase';

test('getSupabasePublicConfig defaults to configured project URL and respects NEXT_PUBLIC_SUPABASE_* vars', () => {
  const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  try {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://mnxmcxylosxtjkxiqihp.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test_key_123';
    const cfg = getSupabasePublicConfig();
    assert.equal(cfg.url, 'https://mnxmcxylosxtjkxiqihp.supabase.co');
    assert.equal(cfg.publishableKey, 'sb_publishable_test_key_123');
    assert.equal(cfg.configured, true);

    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const unconfigured = getSupabasePublicConfig();
    assert.equal(unconfigured.configured, false);
  } finally {
    if (prevUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;

    if (prevKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = prevKey;
  }
});

test('createSupabaseServerClient initializes cleanly when NEXT_PUBLIC_SUPABASE_* vars are set', () => {
  const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  try {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://mnxmcxylosxtjkxiqihp.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test_key_123';
    const client = createSupabaseServerClient({
      getAll: () => [],
      set: () => {},
    });
    assert.ok(client !== null);
  } finally {
    if (prevUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;

    if (prevKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = prevKey;
  }
});

test('optional email and WhatsApp adapters skip gracefully when unconfigured', async () => {
  const prevEmail = process.env.EMAIL_PROVIDER_API_KEY;
  const prevFrom = process.env.EMAIL_FROM_ADDRESS;
  const prevWa = process.env.WHATSAPP_API_TOKEN;
  const prevWaId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  try {
    delete process.env.EMAIL_PROVIDER_API_KEY;
    delete process.env.EMAIL_FROM_ADDRESS;
    delete process.env.WHATSAPP_API_TOKEN;
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;

    const status = getNotificationIntegrationsStatus();
    assert.equal(status.email.configured, false);
    assert.equal(status.whatsapp.configured, false);

    const emailRes = await sendOptionalEmailNotification({
      to: 'user@example.com',
      subject: 'Test',
      text: 'Hello',
    });
    assert.equal(emailRes.skipped, true);
    assert.equal(emailRes.sent, false);

    const waRes = await sendOptionalWhatsAppNotification({
      toPhoneE164: '+212600000000',
      bodyText: 'Hello',
    });
    assert.equal(waRes.skipped, true);
    assert.equal(waRes.sent, false);
  } finally {
    if (prevEmail !== undefined) process.env.EMAIL_PROVIDER_API_KEY = prevEmail;
    if (prevFrom !== undefined) process.env.EMAIL_FROM_ADDRESS = prevFrom;
    if (prevWa !== undefined) process.env.WHATSAPP_API_TOKEN = prevWa;
    if (prevWaId !== undefined) process.env.WHATSAPP_PHONE_NUMBER_ID = prevWaId;
  }
});

test('SQL migrations cover every table with RLS enabled, explicit policies, and safe demo seed labeling', () => {
  const root = process.cwd();
  const initSql = fs.readFileSync(path.join(root, 'supabase/migrations/00000000000000_init_schema.sql'), 'utf8');
  const schemaSql = fs.readFileSync(path.join(root, 'supabase/migrations/0001_initial_schema.sql'), 'utf8');
  const rlsSql = fs.readFileSync(path.join(root, 'supabase/migrations/0002_rls_policies.sql'), 'utf8');
  const fnSql = fs.readFileSync(path.join(root, 'supabase/migrations/0003_storage_and_functions.sql'), 'utf8');
  const seedSql = fs.readFileSync(path.join(root, 'supabase/seed.sql'), 'utf8');

  const initTables = [...initSql.matchAll(/CREATE TABLE IF NOT EXISTS public\.([a-z0-9_]+)/g)].map((m) => m[1]);
  assert.ok(initTables.includes('profiles'), '00000000000000_init_schema.sql must define profiles');
  assert.ok(initTables.includes('roles'), '00000000000000_init_schema.sql must define roles');
  assert.ok(initTables.includes('user_roles'), '00000000000000_init_schema.sql must define user_roles');
  assert.ok(initTables.includes('jobs'), '00000000000000_init_schema.sql must define jobs');

  for (const tbl of initTables) {
    assert.ok(
      initSql.includes(`ALTER TABLE public.${tbl} ENABLE ROW LEVEL SECURITY;`),
      `Missing ENABLE ROW LEVEL SECURITY in 00000000000000_init_schema.sql on public.${tbl}`
    );
    const initPolicyRegex = new RegExp(`CREATE POLICY\\s+"[^"]+"\\s+ON\\s+public\\.${tbl}\\b`);
    assert.ok(
      initPolicyRegex.test(initSql),
      `Missing CREATE POLICY in 00000000000000_init_schema.sql on public.${tbl}`
    );
  }

  const tables = [...schemaSql.matchAll(/CREATE TABLE IF NOT EXISTS public\.([a-z0-9_]+)/g)].map((m) => m[1]);
  assert.ok(tables.length >= 35, `Expected >= 35 tables, got ${tables.length}`);

  for (const tbl of tables) {
    assert.ok(
      rlsSql.includes(`ALTER TABLE public.${tbl} ENABLE ROW LEVEL SECURITY;`),
      `Missing ENABLE ROW LEVEL SECURITY on public.${tbl}`
    );
    const policyRegex = new RegExp(`CREATE POLICY\\s+"[^"]+"\\s+ON\\s+public\\.${tbl}\\b`);
    assert.ok(policyRegex.test(rlsSql), `Missing CREATE POLICY on public.${tbl}`);
  }

  assert.ok(fnSql.includes('guard_company_verification'), 'Missing company verification guard trigger');
  assert.ok(fnSql.includes('handle_new_user'), 'Missing auth.users signup trigger');
  assert.ok(fnSql.includes("'private-resumes'"), 'Missing private-resumes storage bucket');

  assert.ok(seedSql.includes('[Demo]') || seedSql.includes('[DEMO]'), 'Demo seed records must be clearly marked');
  assert.ok(seedSql.includes('is_demo'), 'Demo seed records must set is_demo = true');
});

test('src/lib/supabase.ts initializes public and server clients safely across configured and unconfigured states', () => {
  const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  try {
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    assert.equal(supabase, null);
    assert.equal(getSupabaseClient(), null);
    assert.equal(createServerSupabaseClient(), null);
    assert.throws(() => requireServerSupabaseClient(), /Supabase is not configured/);

    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://mnxmcxylosxtjkxiqihp.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test_key_123';

    const publicClient = getSupabaseClient();
    assert.ok(publicClient !== null);
    assert.equal(getSupabaseClient(), publicClient);

    const statelessServerClient = createServerSupabaseClient({
      accessToken: 'Bearer user_jwt_token_abc',
    });
    assert.ok(statelessServerClient !== null);

    const cookieServerClient = createServerSupabaseClient({
      cookieStore: {
        getAll: () => [],
        set: () => {},
      },
    });
    assert.ok(cookieServerClient !== null);

    const requiredClient = requireServerSupabaseClient();
    assert.ok(requiredClient !== null);
  } finally {
    if (prevUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;

    if (prevKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = prevKey;
  }
});
