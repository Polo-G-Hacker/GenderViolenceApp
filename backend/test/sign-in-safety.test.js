/**
 * Tests for the lock after repeated wrong passwords and for the limits on the sign-in routes.
 * Run with:  npm test
 */
import assert from 'node:assert/strict';
import { after, beforeEach, describe, it } from 'node:test';

import { createApp } from '../src/app.js';
import { HttpError } from '../src/errors.js';
import { createRateLimit } from '../src/middleware/rate-limit.js';
import { createAccountService } from '../src/services/account-service.js';
import { createAuditService } from '../src/services/audit-service.js';
import { createOtpService } from '../src/services/otp-service.js';
import { createSignInGuard, LOCK_MINUTES, MAX_FAILURES } from '../src/services/sign-in-guard.js';
import { createFakeAuth, createFakeDb } from './fakes.js';

const PASSWORD = 'safe2026';
let auth, db, clock, call, server;

async function start(authLimits) {
  server?.close();
  auth = createFakeAuth();
  db = createFakeDb();
  clock = Date.parse('2026-12-29T09:00:00Z');
  const emails = [];
  const otp = createOtpService({
    db, secret: 's', minutesValid: 10, resendAfterSeconds: 100, maxAttempts: 5,
    sendOtpEmail: async (email) => emails.push(email), now: () => clock,
  });
  const verifyPassword = async (email, password) => {
    const user = [...auth.users.values()].find((u) => u.email === email);
    if (!user || user.password !== password) throw new HttpError(401, 'INVALID_CREDENTIALS', 'Wrong.');
    return { uid: user.uid };
  };
  const guard = createSignInGuard({ db, audit: createAuditService({ db, now: () => new Date(clock) }), now: () => clock });
  const accounts = createAccountService({ auth, db, otp, verifyPassword, guard });
  await accounts.signUp({ fullName: 'Amina Ndi', email: 'amina@mail.cm', phone: '670000001', city: 'Douala',
    neighbourhood: 'Akwa', password: PASSWORD, acceptedTerms: true });
  await accounts.verifyEmail({ email: 'amina@mail.cm', code: emails.at(-1).code });

  server = createApp({ accounts, authLimits }).listen(0);
  const base = `http://localhost:${server.address().port}`;
  call = async (path, body) => {
    const response = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return { status: response.status, json: await response.json(), retryAfter: response.headers.get('retry-after') };
  };
}
after(() => server?.close());
const signIn = (password) => call('/auth/sign-in', { identifier: 'amina@mail.cm', password });
const auditEntries = () => [...db.store.entries()].filter(([key]) => key.startsWith('auditLogs/')).map(([, value]) => value);

describe('lock after wrong passwords', () => {
  beforeEach(() => start());

  it(`locks the account after ${MAX_FAILURES} wrong passwords, even with the right one`, async () => {
    for (let i = 0; i < MAX_FAILURES; i++) assert.equal((await signIn('wrong-pass1')).json.error.code, 'INVALID_CREDENTIALS');
    const locked = await signIn(PASSWORD);
    assert.equal(locked.status, 429);
    assert.equal(locked.json.error.code, 'ACCOUNT_LOCKED');
    assert.match(locked.json.error.message, /Try again in 15 minutes/);
  });

  it('records the lock in the audit log', async () => {
    for (let i = 0; i < MAX_FAILURES; i++) await signIn('wrong-pass1');
    const entries = auditEntries();
    assert.equal(entries.length, 1);
    assert.equal(entries[0].action, 'account.locked');
    assert.equal(entries[0].targetId, 'uid1');
  });

  it(`opens again after ${LOCK_MINUTES} minutes`, async () => {
    for (let i = 0; i < MAX_FAILURES; i++) await signIn('wrong-pass1');
    clock += LOCK_MINUTES * 60_000 + 1000;
    assert.match((await signIn(PASSWORD)).json.token, /custom-token/);
  });

  it('starts counting again after a right password', async () => {
    for (let i = 0; i < MAX_FAILURES - 1; i++) await signIn('wrong-pass1');
    assert.match((await signIn(PASSWORD)).json.token, /custom-token/);
    for (let i = 0; i < MAX_FAILURES - 1; i++) await signIn('wrong-pass1');
    assert.match((await signIn(PASSWORD)).json.token, /custom-token/, 'still open: the counter was reset');
  });

  it('gives the same answer for an unknown email as for a wrong password', async () => {
    const unknown = await call('/auth/sign-in', { identifier: 'nobody@mail.cm', password: 'whatever1' });
    assert.equal(unknown.status, 401);
    assert.equal(unknown.json.error.code, 'INVALID_CREDENTIALS');
  });
});

describe('limits on the sign-in routes', () => {
  it('refuses the request after the limit, with Retry-After', async () => {
    let time = 0;
    await start({ signIn: createRateLimit({ name: 'sign-in', max: 3, windowMinutes: 15, now: () => time }) });
    for (let i = 0; i < 3; i++) assert.notEqual((await signIn(PASSWORD)).status, 429);
    const refused = await signIn(PASSWORD);
    assert.equal(refused.status, 429);
    assert.equal(refused.json.error.code, 'TOO_MANY_REQUESTS');
    assert.equal(refused.retryAfter, String(15 * 60));

    time += 15 * 60_000;
    assert.notEqual((await signIn(PASSWORD)).status, 429, 'allowed again after the window');
  });

  it('only limits the routes it is put on', async () => {
    await start({ signUp: createRateLimit({ name: 'sign-up', max: 1, windowMinutes: 60 }) });
    for (let i = 0; i < 5; i++) assert.notEqual((await signIn(PASSWORD)).status, 429);
  });
});
