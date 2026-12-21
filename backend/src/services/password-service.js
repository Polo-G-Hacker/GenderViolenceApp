/**
 * Checks an email + password with Firebase Authentication.
 * The admin SDK cannot check passwords, so we call Firebase's REST endpoint,
 * with the project's web API key (the `apiKey` of firebaseConfig: not a secret).
 * Docs: https://firebase.google.com/docs/reference/rest/auth#section-sign-in-email-password
 */
import { HttpError } from '../errors.js';

const SIGN_IN_URL = 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword';

export function createPasswordVerifier(webApiKey) {
  return async function verifyPassword(email, password) {
    const response = await fetch(`${SIGN_IN_URL}?key=${encodeURIComponent(webApiKey)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: false }),
    });
    const json = await response.json().catch(() => ({}));

    if (response.ok) return { uid: json.localId };

    const reason = json.error?.message ?? '';
    if (reason.startsWith('TOO_MANY_ATTEMPTS')) {
      throw new HttpError(429, 'TOO_MANY_ATTEMPTS', 'Too many attempts. Please wait a few minutes and try again.');
    }
    if (reason === 'USER_DISABLED') {
      throw new HttpError(403, 'ACCOUNT_DISABLED', 'This account has been deactivated. Contact SafeVoice support.');
    }
    if (['INVALID_LOGIN_CREDENTIALS', 'INVALID_PASSWORD', 'EMAIL_NOT_FOUND'].includes(reason)) {
      throw new HttpError(401, 'INVALID_CREDENTIALS', 'The details you entered are not correct.');
    }
    throw new Error(`Firebase password check failed: ${reason || response.status}`);
  };
}
