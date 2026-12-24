/**
 * Tests for privacy settings, blocked users, sign out everywhere, data export and account deletion.
 * Run with:  npm test   (fakes only: fake sign-in token for a user is "token-for-<uid>")
 */
import assert from 'node:assert/strict';
import { after, beforeEach, describe, it } from 'node:test';

import { createApp } from '../src/app.js';
import { HttpError } from '../src/errors.js';
import { createRequireAuth } from '../src/middleware/require-auth.js';
import { createAccountService } from '../src/services/account-service.js';
import { createBlockService } from '../src/services/block-service.js';
import { createOtpService } from '../src/services/otp-service.js';
import { createProfileService } from '../src/services/profile-service.js';
import { DEFAULT_SETTINGS } from '../src/settings.js';
import { createFakeAuth, createFakeDb } from './fakes.js';

const person = (name, email, phone) => ({
  fullName: name, email, phone, city: 'Douala', neighbourhood: 'Bonamoussadi', password: 'safe2026', acceptedTerms: true,
});

let auth, db, call, server;

beforeEach(async () => {
  server?.close();
  auth = createFakeAuth();
  db = createFakeDb();
  const otp = createOtpService({
    db, secret: 's', minutesValid: 10, resendAfterSeconds: 45, maxAttempts: 5, sendOtpEmail: async () => {},
  });
  const verifyPassword = async (email, password) => {
    const user = [...auth.users.values()].find((u) => u.email === email);
    if (!user || user.password !== password) throw new HttpError(401, 'INVALID_CREDENTIALS', 'Wrong.');
    return { uid: user.uid };
  };
  const accounts = createAccountService({ auth, db, otp, verifyPassword });
  await accounts.signUp(person('Amina Ndi', 'amina@mail.cm', '670000000')); // uid1
  await accounts.signUp(person('Paul Etoa Mballa', 'paul@mail.cm', '699000000')); // uid2

  const blocks = createBlockService({ db });
  const app = createApp({
    accounts,
    blocks,
    profiles: createProfileService({ auth, db, verifyPassword, blocks }),
    requireAuth: createRequireAuth(auth),
  });
  server = app.listen(0);
  const base = `http://localhost:${server.address().port}`;
  call = async (method, path, body, token = 'token-for-uid1') => {
    const response = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, json: await response.json() };
  };
});

after(() => server?.close());

describe('settings', () => {
  it('starts with the defaults and saves a change without losing the rest', async () => {
    const before = await call('GET', '/me');
    assert.deepEqual(before.json.settings, DEFAULT_SETTINGS);

    const saved = await call('PATCH', '/me/settings', {
      whoCanMessage: 'nobody',
      notifications: { safetyTips: true, quietHours: { from: '23:00' } },
    });
    assert.equal(saved.status, 200);
    assert.equal(saved.json.whoCanMessage, 'nobody');
    assert.equal(saved.json.notifications.safetyTips, true);
    assert.equal(saved.json.notifications.comments, true, 'other choices stay as they were');
    assert.deepEqual(saved.json.notifications.quietHours, { enabled: true, from: '23:00', to: '06:00' });
  });

  it('refuses unknown settings and wrong values', async () => {
    assert.equal((await call('PATCH', '/me/settings', { role: 'admin' })).status, 400);
    assert.equal((await call('PATCH', '/me/settings', { whoCanMessage: 'friends' })).status, 400);
    assert.equal((await call('PATCH', '/me/settings', { notifications: { quietHours: { from: '25:00' } } })).status, 400);
  });
});

describe('blocked users', () => {
  it('blocks, lists with a short name, and unblocks', async () => {
    assert.equal((await call('POST', '/me/blocks', { uid: 'uid2' })).status, 201);

    const list = await call('GET', '/me/blocks');
    assert.equal(list.json.length, 1);
    assert.equal(list.json[0].displayName, 'Paul E.');
    assert.match(list.json[0].blockedAt, /^\d{4}-/);

    await call('DELETE', '/me/blocks/uid2');
    assert.deepEqual((await call('GET', '/me/blocks')).json, []);
  });

  it("refuses blocking yourself or someone who doesn't exist", async () => {
    assert.equal((await call('POST', '/me/blocks', { uid: 'uid1' })).status, 400);
    assert.equal((await call('POST', '/me/blocks', { uid: 'nobody' })).status, 404);
  });
});

describe('your data', () => {
  it('exports the account, settings and blocked users, without the password', async () => {
    await call('POST', '/me/blocks', { uid: 'uid2' });
    const exported = await call('GET', '/me/export');
    assert.equal(exported.json.account.email, 'amina@mail.cm');
    assert.equal(exported.json.account.password, undefined);
    assert.deepEqual(exported.json.settings, DEFAULT_SETTINGS);
    assert.equal(exported.json.blockedUsers.length, 1);
  });

  it('signs out everywhere', async () => {
    assert.equal((await call('POST', '/me/sign-out-everywhere')).status, 200);
    assert.ok(auth.users.get('uid1').sessionsRevokedAt);
  });
});

describe('delete account', () => {
  it('asks for the right password', async () => {
    const empty = await call('POST', '/me/delete-account', {});
    assert.equal(empty.json.error.fields.password, 'Enter your password to confirm.');
    const wrong = await call('POST', '/me/delete-account', { password: 'nope1234' });
    assert.equal(wrong.json.error.fields.password, 'Your password is not correct.');
    assert.ok(auth.users.has('uid1'), 'nothing deleted');
  });

  it('deletes the sign-in account, profile, codes and blocks, and leaves only an anonymous log', async () => {
    await call('POST', '/me/blocks', { uid: 'uid2' });
    await call('POST', '/me/blocks', { uid: 'uid1' }, 'token-for-uid2');

    const result = await call('POST', '/me/delete-account', { password: 'safe2026' });
    assert.equal(result.status, 200);

    assert.equal(auth.users.has('uid1'), false);
    assert.equal(db.store.has('users/uid1'), false);
    assert.equal(db.store.has('otpCodes/uid1'), false);
    const remainingBlocks = [...db.store.keys()].filter((key) => key.startsWith('blocks/'));
    assert.deepEqual(remainingBlocks, []);

    const logs = [...db.store.entries()].filter(([key]) => key.startsWith('auditLogs/')).map(([, v]) => v);
    assert.equal(logs.length, 1);
    assert.equal(logs[0].action, 'account.deleted');
    assert.equal(JSON.stringify(logs[0]).includes('amina'), false, 'no personal data in the log');

    assert.ok(auth.users.has('uid2'), 'other accounts are untouched');
  });
});
