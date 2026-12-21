/**
 * Tests for sign-up and OTP verification. Run with:  npm test
 * Uses fakes (test/fakes.js): no real Firebase, no real emails.
 */
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import { createApp } from '../src/app.js';
import { createAccountService } from '../src/services/account-service.js';
import { createOtpService } from '../src/services/otp-service.js';
import { createFakeAuth, createFakeDb } from './fakes.js';

const validSignUp = {
  fullName: 'Amina Ndi',
  email: 'Amina.Ndi@mail.cm',
  phone: '6 70 00 00 00',
  city: 'Douala',
  neighbourhood: 'Bonamoussadi',
  password: 'safe2026',
  acceptedTerms: true,
};

let auth, db, sentEmails, clock, emailShouldFail, accounts;

beforeEach(() => {
  auth = createFakeAuth();
  db = createFakeDb();
  sentEmails = [];
  clock = 1_000_000;
  emailShouldFail = false;
  const otp = createOtpService({
    db,
    secret: 'test-secret',
    minutesValid: 10,
    resendAfterSeconds: 45,
    maxAttempts: 5,
    now: () => clock,
    sendOtpEmail: async (email) => {
      if (emailShouldFail) throw new Error('Brevo down');
      sentEmails.push(email);
    },
  });
  accounts = createAccountService({ auth, db, otp });
});

const lastCode = () => sentEmails.at(-1).code;
const rejectsWith = (promise, code) => assert.rejects(promise, (error) => error.code === code);

describe('sign-up', () => {
  it('creates an unverified account, a profile, and emails a 6-digit code', async () => {
    const result = await accounts.signUp(validSignUp);

    assert.deepEqual(result, { email: 'amina.ndi@mail.cm', emailSent: true, resendAfterSeconds: 45 });
    const [user] = auth.users.values();
    assert.equal(user.emailVerified, false);

    const profile = db.store.get(`users/${user.uid}`);
    assert.equal(profile.phone, '+237670000000');
    assert.equal(profile.role, 'user');
    assert.equal(profile.password, undefined, 'the password must never be stored in Firestore');

    assert.match(lastCode(), /^\d{6}$/);
    const otp = db.store.get(`otpCodes/${user.uid}`);
    assert.notEqual(otp.hash, lastCode(), 'the code must be stored hashed');
  });

  it('lists every invalid field at once', async () => {
    await assert.rejects(
      accounts.signUp({ email: 'nope', password: 'short' }),
      (error) => {
        assert.equal(error.status, 400);
        assert.deepEqual(Object.keys(error.details.fields).sort(), [
          'acceptedTerms', 'city', 'email', 'fullName', 'neighbourhood', 'password', 'phone',
        ]);
        return true;
      },
    );
  });

  it('refuses an email or phone that already has an account', async () => {
    await accounts.signUp(validSignUp);
    await rejectsWith(accounts.signUp({ ...validSignUp, phone: '699999999' }), 'EMAIL_IN_USE');
    await rejectsWith(accounts.signUp({ ...validSignUp, email: 'other@mail.cm' }), 'PHONE_IN_USE');
  });

  it('keeps the account and reports emailSent: false when the email fails', async () => {
    emailShouldFail = true;
    const result = await accounts.signUp(validSignUp);
    assert.equal(result.emailSent, false);
    assert.equal(auth.users.size, 1);
  });
});

describe('verify-otp', () => {
  beforeEach(() => accounts.signUp(validSignUp));

  it('verifies the email with the right code, and the code works only once', async () => {
    const code = lastCode();
    assert.deepEqual(await accounts.verifyEmail({ email: 'amina.ndi@mail.cm', code }), { verified: true });

    const [user] = auth.users.values();
    assert.equal(user.emailVerified, true);
    assert.equal(db.store.get(`users/${user.uid}`).emailVerified, true);
    assert.equal(db.store.has(`otpCodes/${user.uid}`), false);
  });

  it('counts wrong codes and locks after 5', async () => {
    const wrong = lastCode() === '000000' ? '111111' : '000000';
    for (let left = 4; left >= 0; left--) {
      await assert.rejects(accounts.verifyEmail({ email: 'amina.ndi@mail.cm', code: wrong }), (error) => {
        assert.equal(error.code, 'OTP_INVALID');
        assert.equal(error.details.attemptsLeft, left);
        return true;
      });
    }
    await rejectsWith(accounts.verifyEmail({ email: 'amina.ndi@mail.cm', code: lastCode() }), 'OTP_LOCKED');
  });

  it('refuses a code after 10 minutes', async () => {
    clock += 10 * 60_000 + 1;
    await rejectsWith(accounts.verifyEmail({ email: 'amina.ndi@mail.cm', code: lastCode() }), 'OTP_EXPIRED');
  });
});

describe('resend-otp', () => {
  beforeEach(() => accounts.signUp(validSignUp));

  it('waits 45 seconds between codes, and the new code replaces the old one', async () => {
    const firstCode = lastCode();
    await rejectsWith(accounts.resendCode({ email: 'amina.ndi@mail.cm' }), 'OTP_TOO_SOON');

    clock += 45_000;
    await accounts.resendCode({ email: 'amina.ndi@mail.cm' });
    assert.equal(sentEmails.length, 2);

    if (firstCode !== lastCode()) {
      await rejectsWith(accounts.verifyEmail({ email: 'amina.ndi@mail.cm', code: firstCode }), 'OTP_INVALID');
    }
    await accounts.verifyEmail({ email: 'amina.ndi@mail.cm', code: lastCode() });
  });
});

describe('HTTP API', () => {
  it('answers with status codes and a JSON error the app can show', async () => {
    const server = createApp({ accounts }).listen(0);
    const base = `http://localhost:${server.address().port}`;
    const post = (path, body) =>
      fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

    try {
      const created = await post('/auth/sign-up', validSignUp);
      assert.equal(created.status, 201);

      const wrong = await post('/auth/verify-otp', { email: validSignUp.email, code: 'abc' });
      assert.equal(wrong.status, 400);
      assert.equal((await wrong.json()).error.message, 'Enter the 6-digit code.');

      const ok = await post('/auth/verify-otp', { email: validSignUp.email, code: lastCode() });
      assert.equal(ok.status, 200);

      const missing = await fetch(base + '/nope');
      assert.equal(missing.status, 404);
    } finally {
      server.close();
    }
  });
});
