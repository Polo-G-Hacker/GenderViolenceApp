/**
 * Checks what the app sends. The app checks too, but the server must never
 * trust the app: anyone can call the API directly.
 */
import { HttpError } from './errors.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const text = (value) => (typeof value === 'string' ? value.trim() : '');

/** "6 70 00 00 00", "670000000" or "+237670000000" -> "+237670000000", else null. */
export function normalizeCameroonPhone(value) {
  let digits = text(value).replace(/\D/g, '');
  if (digits.startsWith('237') && digits.length === 12) digits = digits.slice(3);
  return /^[62]\d{8}$/.test(digits) ? `+237${digits}` : null;
}

export function normalizeEmail(value) {
  const email = text(value).toLowerCase();
  return EMAIL_PATTERN.test(email) ? email : null;
}

/** Returns clean sign-up data, or throws a 400 listing every wrong field. */
export function validateSignUp(body) {
  const fields = {};

  const fullName = text(body.fullName);
  if (fullName.length < 2 || fullName.length > 80) fields.fullName = 'Enter your full name.';

  const email = normalizeEmail(body.email);
  if (!email) fields.email = 'Enter a valid email address.';

  const phone = normalizeCameroonPhone(body.phone);
  if (!phone) fields.phone = 'Enter a 9-digit Cameroon number, e.g. 6 70 00 00 00.';

  const city = text(body.city);
  if (!city || city.length > 60) fields.city = 'Choose your city.';

  const neighbourhood = text(body.neighbourhood);
  if (!neighbourhood || neighbourhood.length > 60) fields.neighbourhood = 'Choose your neighbourhood.';

  const password = typeof body.password === 'string' ? body.password : '';
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    fields.password = 'Use at least 8 characters, with letters and numbers.';
  }

  if (body.acceptedTerms !== true) fields.acceptedTerms = 'Please accept the Terms and Privacy Policy.';

  if (Object.keys(fields).length > 0) {
    throw new HttpError(400, 'VALIDATION', 'Some fields need your attention.', { fields });
  }
  return { fullName, email, phone, city, neighbourhood, password };
}

export function validateOtpRequest(body, { needsCode }) {
  const email = normalizeEmail(body.email);
  const code = text(body.code);
  if (!email || (needsCode && !/^\d{6}$/.test(code))) {
    throw new HttpError(400, 'VALIDATION', needsCode ? 'Enter the 6-digit code.' : 'Enter a valid email address.');
  }
  return { email, code };
}

/** Sign-in accepts an email or a Cameroon phone number, plus the password. */
export function validateSignIn(body) {
  const identifier = text(body.identifier);
  const password = typeof body.password === 'string' ? body.password : '';
  const email = normalizeEmail(identifier);
  const phone = email ? null : normalizeCameroonPhone(identifier);
  if ((!email && !phone) || !password) {
    throw new HttpError(400, 'VALIDATION', 'Enter your phone number or email, and your password.');
  }
  return { email, phone, password };
}

/**
 * Profile changes: every field is optional, but at least one must be sent.
 * Email and role are not accepted here on purpose.
 */
export function validateProfileUpdate(body) {
  const fields = {};
  const changes = {};

  if (body.fullName !== undefined) {
    const fullName = text(body.fullName);
    if (fullName.length < 2 || fullName.length > 80) fields.fullName = 'Enter your full name.';
    else changes.fullName = fullName;
  }
  if (body.phone !== undefined) {
    const phone = normalizeCameroonPhone(body.phone);
    if (!phone) fields.phone = 'Enter a 9-digit Cameroon number, e.g. 6 70 00 00 00.';
    else changes.phone = phone;
  }
  if (body.city !== undefined) {
    const city = text(body.city);
    if (!city || city.length > 60) fields.city = 'Choose your city.';
    else changes.city = city;
  }
  if (body.neighbourhood !== undefined) {
    const neighbourhood = text(body.neighbourhood);
    if (!neighbourhood || neighbourhood.length > 60) fields.neighbourhood = 'Choose your neighbourhood.';
    else changes.neighbourhood = neighbourhood;
  }

  if (Object.keys(fields).length > 0) {
    throw new HttpError(400, 'VALIDATION', 'Some fields need your attention.', { fields });
  }
  if (Object.keys(changes).length === 0) {
    throw new HttpError(400, 'VALIDATION', 'Nothing to change.');
  }
  return changes;
}

/** Change password: the current one (checked with Firebase) and a new one following the sign-up rule. */
export function validatePasswordChange(body) {
  const fields = {};
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

  if (!currentPassword) fields.currentPassword = 'Enter your current password.';
  if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
    fields.newPassword = 'Use at least 8 characters, with letters and numbers.';
  } else if (newPassword === currentPassword) {
    fields.newPassword = 'Choose a password different from your current one.';
  }

  if (Object.keys(fields).length > 0) {
    throw new HttpError(400, 'VALIDATION', 'Some fields need your attention.', { fields });
  }
  return { currentPassword, newPassword };
}
