/**
 * Creates, sends and checks the 6-digit email codes.
 * Codes are never stored in clear: only an HMAC hash, in `otpCodes/{uid}`.
 */
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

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
  async function issue({ uid, email, name }) {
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
    await ref.set({
      hash: hash(uid, code),
      expiresAt: now() + minutesValid * 60_000,
      attempts: 0,
      lastSentAt: now(),
    });

    try {
      await sendOtpEmail({ to: email, name, code, minutesValid });
    } catch (error) {
      await ref.delete(); // so the user can ask again straight away
      throw new HttpError(502, 'EMAIL_FAILED', 'We could not send the code. Please try again.', { cause: error.message });
    }
    return { resendAfterSeconds };
  }

  /** Throws if the code is wrong, expired or locked; deletes it when correct. */
  async function verify({ uid, code }) {
    const ref = codes.doc(uid);
    const snapshot = await ref.get();
    if (!snapshot.exists) {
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

  return { issue, verify };
}

/** Compares in constant time, so the time taken reveals nothing about the code. */
function sameHash(a, b) {
  const left = Buffer.from(a, 'hex');
  const right = Buffer.from(b, 'hex');
  return left.length === right.length && timingSafeEqual(left, right);
}
