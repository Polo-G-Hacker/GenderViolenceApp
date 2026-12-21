/**
 * Tests for sign-in and roles. Run with:  npm test
 * Uses fakes (test/fakes.js): no real Firebase.
 */
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import { HttpError } from '../src/errors.js';
import { createAccountService } from '../src/services/account-service.js';
import { createOtpService } from '../src/services/otp-service.js';
import { createRoleService } from '../src/services/role-service.js';
import { createFakeAuth, createFakeDb } from './fakes.js';

const amina = {
  fullName: 'Amina Ndi',
  email: 'amina@mail.cm',
  phone: '670000000',
  city: 'Douala',
  neighbourhood: 'Akwa',
  password: 'safe2026',
  acceptedTerms: true,
};

let auth, db, accounts, roles, codes;

beforeEach(async () => {
  auth = createFakeAuth();
  db = createFakeDb();
  codes = [];
  const otp = createOtpService({
    db, secret: 's', minutesValid: 10, resendAfterSeconds: 45, maxAttempts: 5,
    sendOtpEmail: async ({ code }) => codes.push(code),
  });
  // Fake password check: compares with the password the fake auth stored.
  const verifyPassword = async (email, password) => {
    const user = [...auth.users.values()].find((u) => u.email === email);
    if (!user || user.password !== password) {
      throw new HttpError(401, 'INVALID_CREDENTIALS', 'The details you entered are not correct.');
    }
    return { uid: user.uid };
  };
  accounts = createAccountService({ auth, db, otp, verifyPassword });
  roles = createRoleService({ auth, db });
  await accounts.signUp(amina);
});

const rejectsWith = (promise, code) => assert.rejects(promise, (error) => error.code === code);
const verify = () => accounts.verifyEmail({ email: amina.email, code: codes.at(-1) });

describe('sign-in', () => {
  it('refuses an account whose email is not verified yet, and says which email', async () => {
    await assert.rejects(accounts.signIn({ identifier: amina.email, password: amina.password }), (error) => {
      assert.equal(error.code, 'EMAIL_NOT_VERIFIED');
      assert.equal(error.details.email, amina.email);
      return true;
    });
  });

  it('accepts the email or the phone number once verified, and returns a token', async () => {
    await verify();
    assert.match((await accounts.signIn({ identifier: 'AMINA@mail.cm', password: amina.password })).token, /custom-token/);
    assert.match((await accounts.signIn({ identifier: '+237 6 70 00 00 00', password: amina.password })).token, /custom-token/);
  });

  it('gives the same message for a wrong password and an unknown phone', async () => {
    await verify();
    await rejectsWith(accounts.signIn({ identifier: amina.email, password: 'wrong123' }), 'INVALID_CREDENTIALS');
    await rejectsWith(accounts.signIn({ identifier: '699999999', password: amina.password }), 'INVALID_CREDENTIALS');
  });

  it('refuses a deactivated account', async () => {
    await verify();
    const [user] = auth.users.values();
    await db.collection('users').doc(user.uid).update({ status: 'deactivated' });
    await rejectsWith(accounts.signIn({ identifier: amina.email, password: amina.password }), 'ACCOUNT_DISABLED');
  });

  it('asks for both fields', async () => {
    await rejectsWith(accounts.signIn({ identifier: 'not-an-email', password: '' }), 'VALIDATION');
  });
});

describe('roles', () => {
  it('makes an account admin: custom claim, profile and an audit log entry', async () => {
    const result = await roles.setRole({ email: amina.email, role: 'admin', changedBy: 'test' });
    assert.deepEqual([result.previousRole, result.role], ['user', 'admin']);

    const [user] = auth.users.values();
    assert.equal(user.customClaims.role, 'admin');
    assert.equal(db.store.get(`users/${user.uid}`).role, 'admin');

    const logs = [...db.store.entries()].filter(([key]) => key.startsWith('auditLogs/')).map(([, log]) => log);
    assert.equal(logs.length, 1);
    assert.equal(logs[0].action, 'role.changed');
    assert.equal(logs[0].newRole, 'admin');
  });

  it('refuses an unknown role', async () => {
    await rejectsWith(roles.setRole({ email: amina.email, role: 'superhero', changedBy: 'test' }), 'INVALID_ROLE');
  });
});
