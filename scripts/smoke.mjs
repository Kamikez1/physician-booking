#!/usr/bin/env node
/**
 * Black-box check of a running instance (local or deployed):
 *   npm run smoke                       -> http://localhost:3000
 *   BASE_URL=https://app.onrender.com npm run smoke
 * Creates ONE throwaway account (smoke+<timestamp>@example.com); delete it in the Neon SQL editor if you care:
 *   DELETE FROM "user" WHERE email LIKE 'smoke+%@example.com';
 */
const base = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) failed++;
};
const cookieJar = [];
async function call(path, { method = 'GET', body, auth = false } = {}) {
  const res = await fetch(base + path, {
    method,
    redirect: 'manual',
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      Origin: base, // Better Auth rejects cross-origin POSTs
      ...(auth && cookieJar.length ? { Cookie: cookieJar.join('; ') } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  for (const c of res.headers.getSetCookie?.() ?? []) cookieJar.push(c.split(';')[0]);
  const raw = res.headers.getSetCookie?.() ?? [];
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* html */ }
  return { res, json, text, rawCookies: raw };
}

const health = await call('/api/health');
check('GET /api/health is 200 {ok:true}', health.res.status === 200 && health.json?.ok === true, `status ${health.res.status}`);

const home = await call('/');
check('GET / serves the app shell', home.res.status === 200 && home.text.includes('<div id="root">'));

const deep = await call('/login');
check('GET /login (client route) serves the app shell', deep.res.status === 200 && deep.text.includes('<div id="root">'));

const missing = await call('/assets/definitely-missing.js');
check('missing asset is a 404, not the app shell', missing.res.status === 404, `status ${missing.res.status}`);

const unknown = await call('/api/nope');
check('unknown /api route is a JSON 404', unknown.res.status === 404 && !!unknown.json?.error);

const email = `smoke+${Date.now()}@example.com`;
const signUp = await call('/api/auth/sign-up/email', { method: 'POST', body: { name: 'Smoke Test', email, password: 'smoke-test-pw-123' } });
check('sign-up succeeds', signUp.res.status === 200, `status ${signUp.res.status}`);
if (base.startsWith('https://'))
  check('session cookie is Secure + HttpOnly', signUp.rawCookies.some((c) => /secure/i.test(c) && /httponly/i.test(c)));

const session = await call('/api/auth/get-session', { auth: true });
check('session is readable with the cookie', session.json?.user?.email === email);

const guarded = await call('/api/bookings');
check('protected endpoint is 401 without a session', guarded.res.status === 401, `status ${guarded.res.status}`);
const allowed = await call('/api/bookings', { auth: true });
check('protected endpoint is 200 with a session', allowed.res.status === 200, `status ${allowed.res.status}`);

const list = await call('/api/resources');
check('public list endpoint returns a non-empty array', Array.isArray(list.json) && list.json.length > 0, `status ${list.res.status}`);

console.log(failed ? `\n${failed} check(s) failed.` : '\nAll checks passed.');
process.exit(failed ? 1 : 0);
