/**
 * Tests for protected routes and the profile (GET/PATCH /me). Run with:  npm test
 * Uses fakes: the fake sign-in token for a user is "token-for-<uid>".
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app.js';
import { HttpError } from '../src/errors.js';
import { createRequireAuth } from '../src/middleware/require-auth.js';
import { createAccountService } from '../src/services/account-service.js';
import { createOtpService } from '../src/services/otp-service.js';
import { createProfileService } from '../src/services/profile-service.js';
import { createFakeAuth, createFakeDb } from './fakes.js';

const person = (name, email, phone) => ({
  fullName: name, email, phone, city: 'Douala', neighbourhood: 'Akwa', password: 'safe2026', acceptedTerms: true,
});

let server, base, aminaToken, fakeAuth;

before(async () => {
  const auth = createFakeAuth();
  fakeAuth = auth;
  const db = createFakeDb();
  const otp = createOtpService({
    db, secret: 's', minutesValid: 10, resendAfterSeconds: 45, maxAttempts: 5, sendOtpEmail: async () => {},
  });
  // Fake password check against the password the fake auth stored.
  const verifyPassword = async (email, password) => {
    const user = [...auth.users.values()].find((u) => u.email === email);
    if (!user || user.password !== password) {
      throw new HttpError(401, 'INVALID_CREDENTIALS', 'The details you entered are not correct.');
    }
    return { uid: user.uid };
  };
  const accounts = createAccountService({ auth, db, otp, verifyPassword });
  await accounts.signUp(person('Amina Ndi', 'amina@mail.cm', '670000000'));
  await accounts.signUp(person('Kana Erika', 'kana@mail.cm', '699000000'));
  aminaToken = 'token-for-uid1';

  const app = createApp({
    accounts,
    profiles: createProfileService({ auth, db, verifyPassword }),
    requireAuth: createRequireAuth(auth),
  });
  server = app.listen(0);
  base = `http://localhost:${server.address().port}`;
});

after(() => server.close());

const call = (method, path, { token, body } = {}) =>
  fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });

describe('protected routes', () => {
  it('refuses requests without a valid sign-in', async () => {
    assert.equal((await call('GET', '/me')).status, 401);
    assert.equal((await call('GET', '/me', { token: 'forged' })).status, 401);
  });
});

describe('profile', () => {
  it('returns my own profile, without the password', async () => {
    const response = await call('GET', '/me', { token: aminaToken });
    assert.equal(response.status, 200);
    const profile = await response.json();
    assert.equal(profile.fullName, 'Amina Ndi');
    assert.equal(profile.password, undefined);
    assert.match(profile.createdAt, /^\d{4}-\d{2}-\d{2}T/);
  });

  it('updates name, phone and area', async () => {
    const response = await call('PATCH', '/me', {
      token: aminaToken,
      body: { fullName: 'Amina N. Ndi', phone: '6 77 00 00 00', city: 'Yaoundé', neighbourhood: 'Bastos' },
    });
    assert.equal(response.status, 200);
    const profile = await response.json();
    assert.deepEqual(
      [profile.fullName, profile.phone, profile.city, profile.neighbourhood],
      ['Amina N. Ndi', '+237677000000', 'Yaoundé', 'Bastos'],
    );
  });

  it("refuses someone else's phone number, and ignores email and role", async () => {
    const taken = await call('PATCH', '/me', { token: aminaToken, body: { phone: '699000000' } });
    assert.equal(taken.status, 409);
    assert.equal((await taken.json()).error.fields.phone, 'This phone number already has an account.');

    const sneaky = await call('PATCH', '/me', { token: aminaToken, body: { role: 'admin', email: 'x@y.cm' } });
    assert.equal(sneaky.status, 400, 'role and email are not accepted fields');
    const profile = await (await call('GET', '/me', { token: aminaToken })).json();
    assert.equal(profile.role, 'user');
  });
});

describe('change password', () => {
  it('refuses a wrong current password, or a weak new one', async () => {
    const wrong = await call('POST', '/me/password', {
      token: aminaToken, body: { currentPassword: 'nope1234', newPassword: 'better2027' },
    });
    assert.equal(wrong.status, 400);
    assert.equal((await wrong.json()).error.fields.currentPassword, 'Your current password is not correct.');

    const weak = await call('POST', '/me/password', {
      token: aminaToken, body: { currentPassword: 'safe2026', newPassword: 'short' },
    });
    assert.equal(weak.status, 400);
  });

  it('sets the new password and ends all sessions', async () => {
    const ok = await call('POST', '/me/password', {
      token: aminaToken, body: { currentPassword: 'safe2026', newPassword: 'better2027' },
    });
    assert.equal(ok.status, 200);
    const user = fakeAuth.users.get('uid1');
    assert.equal(user.password, 'better2027');
    assert.ok(user.sessionsRevokedAt, 'sessions must be revoked');
  });
});
