/**
 * Tests for admin two-factor sign-in, sign-in devices and alerts, signing out other devices,
 * admin notification settings and "My recent actions".  Run with:  npm test
 */
import assert from 'node:assert/strict';
import { after, beforeEach, describe, it } from 'node:test';

import { createApp } from '../src/app.js';
import { HttpError } from '../src/errors.js';
import { createRequireAuth } from '../src/middleware/require-auth.js';
import { createAccountService } from '../src/services/account-service.js';
import { createAuditService } from '../src/services/audit-service.js';
import { createDeviceService } from '../src/services/device-service.js';
import { createOtpService } from '../src/services/otp-service.js';
import { createProfileService } from '../src/services/profile-service.js';
import { createRoleService } from '../src/services/role-service.js';
import { createFakeAuth, createFakeDb } from './fakes.js';

const PASSWORD = 'safe2026';
const person = (fullName, email, phone) => ({
  fullName, email, phone, city: 'Yaoundé', neighbourhood: 'Bastos', password: PASSWORD, acceptedTerms: true,
});
const PHONE_A = { id: 'device-tecno-0001', name: 'Tecno Spark 20' };
const PHONE_B = { id: 'device-samsung-002', name: 'Samsung Galaxy A14' };

let auth, db, emails, alerts, audit, call, server, clock;

beforeEach(async () => {
  server?.close();
  auth = createFakeAuth();
  db = createFakeDb();
  emails = [];
  alerts = [];
  clock = Date.parse('2026-12-24T08:00:00Z');
  const otp = createOtpService({
    db, secret: 's', minutesValid: 10, resendAfterSeconds: 100, maxAttempts: 5,
    sendOtpEmail: async (email) => emails.push(email),
    now: () => clock,
  });
  const verifyPassword = async (email, password) => {
    const user = [...auth.users.values()].find((u) => u.email === email);
    if (!user || user.password !== password) throw new HttpError(401, 'INVALID_CREDENTIALS', 'Wrong.');
    return { uid: user.uid };
  };
  const devices = createDeviceService({ db, sendSignInAlert: async (alert) => alerts.push(alert), now: () => new Date(clock) });
  const accounts = createAccountService({ auth, db, otp, verifyPassword, devices });
  audit = createAuditService({ db, now: () => new Date(clock) });

  for (const [name, email, phone] of [['Adrien Kemdem', 'adrien@mail.cm', '670000001'], ['Amina Ndi', 'amina@mail.cm', '670000002']]) {
    await accounts.signUp(person(name, email, phone));
    await accounts.verifyEmail({ email, code: emails.at(-1).code });
  }
  await createRoleService({ auth, db }).setRole({ email: 'adrien@mail.cm', role: 'admin', changedBy: 'test' });
  emails.length = 0;

  const app = createApp({
    accounts,
    audit,
    profiles: createProfileService({ auth, db, verifyPassword, devices }),
    requireAuth: createRequireAuth(auth),
  });
  server = app.listen(0);
  const base = `http://localhost:${server.address().port}`;
  call = async (method, path, body, token) => {
    const response = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, json: await response.json() };
  };
});
after(() => server?.close());

const adminSignIn = (device = PHONE_A) => call('POST', '/auth/sign-in', { identifier: 'adrien@mail.cm', password: PASSWORD, device });

describe('admin two-factor sign-in', () => {
  it('asks admins for an emailed code instead of giving a token', async () => {
    const { json } = await adminSignIn();
    assert.equal(json.twoFactorRequired, true);
    assert.equal(json.token, undefined);
    assert.ok(json.challenge.length > 20);
    assert.equal(emails.length, 1);
    assert.equal(emails[0].purpose, 'sign-in');
  });

  it('gives the token with the right code and challenge', async () => {
    const { json: step1 } = await adminSignIn();
    const { status, json } = await call('POST', '/auth/verify-sign-in', {
      email: 'adrien@mail.cm', code: emails[0].code, challenge: step1.challenge, device: PHONE_A,
    });
    assert.equal(status, 200);
    assert.match(json.token, /custom-token-for-uid1/);
  });

  it('refuses the code without the challenge, and refuses a wrong code', async () => {
    const { json: step1 } = await adminSignIn();
    const noChallenge = await call('POST', '/auth/verify-sign-in', { email: 'adrien@mail.cm', code: emails[0].code });
    assert.equal(noChallenge.json.error.code, 'SIGN_IN_EXPIRED');
    const wrong = await call('POST', '/auth/verify-sign-in', { email: 'adrien@mail.cm', code: '000000', challenge: step1.challenge });
    assert.equal(wrong.json.error.code === 'OTP_INVALID' || emails[0].code === '000000', true);
  });

  it("can't resend without the challenge, and respects the resend delay", async () => {
    const { json: step1 } = await adminSignIn();
    assert.equal((await call('POST', '/auth/resend-sign-in-code', { email: 'adrien@mail.cm' })).json.error.code, 'SIGN_IN_EXPIRED');
    const tooSoon = await call('POST', '/auth/resend-sign-in-code', { email: 'adrien@mail.cm', challenge: step1.challenge });
    assert.equal(tooSoon.json.error.code, 'OTP_TOO_SOON');
    clock += 101_000;
    const again = await call('POST', '/auth/resend-sign-in-code', { email: 'adrien@mail.cm', challenge: step1.challenge });
    assert.equal(again.status, 200);
    assert.equal(emails.length, 2);
  });

  it('signing in twice quickly keeps the first code but only the new challenge works', async () => {
    const { json: first } = await adminSignIn();
    const { json: second } = await adminSignIn();
    assert.equal(emails.length, 1, 'no second email inside the resend delay');
    const old = await call('POST', '/auth/verify-sign-in', { email: 'adrien@mail.cm', code: emails[0].code, challenge: first.challenge });
    assert.equal(old.json.error.code, 'SIGN_IN_EXPIRED');
    const ok = await call('POST', '/auth/verify-sign-in', { email: 'adrien@mail.cm', code: emails[0].code, challenge: second.challenge });
    assert.equal(ok.status, 200);
  });

  it('users still sign in with their password only', async () => {
    const { json } = await call('POST', '/auth/sign-in', { identifier: 'amina@mail.cm', password: PASSWORD });
    assert.match(json.token, /custom-token/);
  });
});

describe('sign-in devices and alerts', () => {
  const userSignIn = (device) => call('POST', '/auth/sign-in', { identifier: 'amina@mail.cm', password: PASSWORD, device });

  it('lists the phones, newest first, and emails only for a new phone after the first one', async () => {
    await userSignIn(PHONE_A);
    assert.equal(alerts.length, 0, 'first phone ever: no alert');
    await userSignIn(PHONE_A);
    assert.equal(alerts.length, 0, 'same phone again: no alert');
    clock += 60_000;
    await userSignIn(PHONE_B);
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].deviceName, 'Samsung Galaxy A14');

    const { json } = await call('GET', '/me/devices', undefined, 'token-for-uid2');
    assert.deepEqual(json.map((d) => d.deviceName), ['Samsung Galaxy A14', 'Tecno Spark 20']);
  });

  it('sends no alert when sign-in alerts are off', async () => {
    await userSignIn(PHONE_A);
    await call('PATCH', '/me/settings', { signInAlerts: false }, 'token-for-uid2');
    await userSignIn(PHONE_B);
    assert.equal(alerts.length, 0);
  });

  it('ignores a strange device but still signs in', async () => {
    const { json } = await userSignIn({ id: '<script>', name: 'x' });
    assert.match(json.token, /custom-token/);
    assert.deepEqual((await call('GET', '/me/devices', undefined, 'token-for-uid2')).json, []);
  });

  it('signs out other devices and gives this phone a new token', async () => {
    const { json } = await call('POST', '/me/sign-out-other-devices', {}, 'token-for-uid2');
    assert.match(json.token, /custom-token-for-uid2/);
    assert.ok(auth.users.get('uid2').sessionsRevokedAt);
  });
});

describe('admin notification settings', () => {
  it('admins can change them, users cannot', async () => {
    const admin = await call('PATCH', '/me/settings', { adminNotifications: { dailySummary: true, deliveryMethod: 'email' } }, 'token-for-uid1');
    assert.equal(admin.status, 200);
    assert.equal(admin.json.adminNotifications.dailySummary, true);
    assert.equal(admin.json.adminNotifications.newReports, true);

    const user = await call('PATCH', '/me/settings', { adminNotifications: { dailySummary: true } }, 'token-for-uid2');
    assert.equal(user.status, 403);
    const bad = await call('PATCH', '/me/settings', { adminNotifications: { deliveryMethod: 'pigeon' } }, 'token-for-uid1');
    assert.equal(bad.status, 400);
  });
});

describe('my recent actions', () => {
  it("shows only this admin's actions, newest first, with this month's counts", async () => {
    await audit.record({ actorUid: 'uid1', action: 'post.removed', targetId: 'p1', summary: 'Removed post #4471' });
    clock += 1000;
    await audit.record({ actorUid: 'uid1', action: 'user.deactivated', targetId: 'u9', summary: 'Deactivated user @user2381' });
    await audit.record({ actorUid: 'someone-else', action: 'post.kept', summary: 'Kept post #1' });

    const { json } = await call('GET', '/admin/me/actions', undefined, 'token-for-uid1');
    assert.deepEqual(json.actions.map((a) => a.summary), ['Deactivated user @user2381', 'Removed post #4471']);
    assert.deepEqual(json.actions.map((a) => a.category), ['users', 'posts']);
    assert.deepEqual(json.stats, { postsReviewed: 1, usersDeactivated: 1, reportsGenerated: 0 });
  });

  it('is for admins only', async () => {
    assert.equal((await call('GET', '/admin/me/actions', undefined, 'token-for-uid2')).status, 403);
    assert.equal((await call('GET', '/admin/me/actions')).status, 401);
  });
});
