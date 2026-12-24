/**
 * Creates, sends and checks the 6-digit email codes.
 * Codes are never stored in clear: only an HMAC hash, in `otpCodes/{uid}`.
 *
 * Two purposes:
 *   'verify'  - at sign-up, to prove the email belongs to the person.
 *   'sign-in' - two-factor sign-in for admins. The password was right, so the backend gives the app
 *               a random "challenge". The code only works together with that challenge, so someone
 *               who only knows the email can't use or resend the code.
 */
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

import { HttpError } from '../errors.js';

export function createOtpService({
  db,
  sendOtpEmail,
  secret,
  minutesValid,
  resendAfterSeconds,
  maxAttempts,
  now = () => Date.now(),
}) {
  const codes = db.collection('otpCodes');
  const hash = (uid, code) => createHmac('sha256', secret).update(`${uid}:${code}`).digest('hex');

  /** Generates a new code, saves its hash and emails it. Respects the resend delay. */
  async function issue({ uid, email, name, purpose = 'verify', challenge }) {
    const ref = codes.doc(uid);
    const existing = await ref.get();
    if (existing.exists) {
      const waitMs = existing.data().lastSentAt + resendAfterSeconds * 1000 - now();
      if (waitMs > 0) {
        const retryAfterSeconds = Math.ceil(waitMs / 1000);
        throw new HttpError(429, 'OTP_TOO_SOON', `Please wait ${retryAfterSeconds} seconds before asking for a new code.`, {
          retryAfterSeconds,
        });
      }
    }

    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const newChallenge = purpose === 'sign-in' ? (challenge ?? randomBytes(24).toString('base64url')) : undefined;
    await ref.set({
      hash: hash(uid, code),
      purpose,
      ...(newChallenge ? { challengeHash: hash(uid, `challenge:${newChallenge}`) } : {}),
      expiresAt: now() + minutesValid * 60_000,
      attempts: 0,
      lastSentAt: now(),
    });

    try {
      await sendOtpEmail({ to: email, name, code, minutesValid, purpose });
    } catch (error) {
      await ref.delete(); // so the user can ask again straight away
      throw new HttpError(502, 'EMAIL_FAILED', 'We could not send the code. Please try again.', { cause: error.message });
    }
    return { resendAfterSeconds, ...(newChallenge ? { challenge: newChallenge } : {}) };
  }

  /**
   * Admin typed the right password: send a sign-in code. If a code was sent less than
   * `resendAfterSeconds` ago, keep that code (it still works) and only give a new challenge.
   */
  async function startSignIn({ uid, email, name }) {
    const ref = codes.doc(uid);
    const existing = await ref.get();
    const current = existing.data();
    const waitMs = current ? current.lastSentAt + resendAfterSeconds * 1000 - now() : 0;
    if (current?.purpose === 'sign-in' && waitMs > 0 && now() < current.expiresAt) {
      const challenge = randomBytes(24).toString('base64url');
      await ref.update({ challengeHash: hash(uid, `challenge:${challenge}`) });
      return { challenge, resendAfterSeconds: Math.ceil(waitMs / 1000) };
    }
    if (current && current.purpose !== 'sign-in') await ref.delete(); // an old sign-up code: replace it
    return issue({ uid, email, name, purpose: 'sign-in' });
  }

  /** Throws SIGN_IN_EXPIRED unless a sign-in code is waiting for this exact challenge. */
  async function checkChallenge({ uid, challenge }) {
    const otp = (await codes.doc(uid).get()).data();
    const given = typeof challenge === 'string' ? challenge : '';
    if (!otp || otp.purpose !== 'sign-in' || !otp.challengeHash || !sameHash(otp.challengeHash, hash(uid, `challenge:${given}`))) {
      throw new HttpError(401, 'SIGN_IN_EXPIRED', 'Please sign in again with your email and password.');
    }
  }

  /** Throws if the code is wrong, expired or locked; deletes it when correct. */
  async function verify({ uid, code, purpose = 'verify', challenge }) {
    const ref = codes.doc(uid);
    const snapshot = await ref.get();
    if (purpose === 'sign-in') await checkChallenge({ uid, challenge });
    if (!snapshot.exists || (snapshot.data().purpose ?? 'verify') !== purpose) {
      throw new HttpError(400, 'OTP_NOT_FOUND', 'No code is waiting for this account. Ask for a new one.');
    }

    const otp = snapshot.data();
    if (now() > otp.expiresAt) {
      throw new HttpError(410, 'OTP_EXPIRED', 'This code has expired. Ask for a new one.');
    }
    if (otp.attempts >= maxAttempts) {
      throw new HttpError(429, 'OTP_LOCKED', 'Too many wrong codes. Ask for a new one.');
    }

    if (!sameHash(otp.hash, hash(uid, code))) {
      const attemptsLeft = maxAttempts - otp.attempts - 1;
      await ref.update({ attempts: otp.attempts + 1 });
      throw new HttpError(400, 'OTP_INVALID', 'That code is not correct.', { attemptsLeft });
    }

    await ref.delete(); // a code works only once
  }

  return { issue, startSignIn, checkChallenge, verify };
}

/** Compares in constant time, so the time taken reveals nothing about the code. */
function sameHash(a, b) {
  const left = Buffer.from(a, 'hex');
  const right = Buffer.from(b, 'hex');
  return left.length === right.length && timingSafeEqual(left, right);
}
