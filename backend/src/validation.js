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

/** Categories of the "Share information" form. The app shows the labels. */
export const POST_CATEGORIES = ['gbv', 'kidnapping', 'alert', 'safety_tip'];

const CLOCK_TOLERANCE_MS = 5 * 60 * 1000; // a phone's clock can be a little fast

/** Photos and videos in one post. Same limit as the app. */
const MAX_MEDIA = 4;

/** Each check returns { value } or { error }. */
const POST_CHECKS = {
  title: (value) => textBetween(value, 3, 100, 'Write a short title (3 to 100 characters).'),
  text: (value) => textBetween(value, 10, 1000, 'Describe what happened (10 to 1000 characters).'),
  category: (value) => (POST_CATEGORIES.includes(value) ? { value } : { error: 'Choose a category.' }),
  city: (value) => textBetween(value, 1, 60, 'Choose the city.'),
  neighbourhood: (value) => textBetween(value, 1, 60, 'Choose the neighbourhood.'),
  happenedAt: (value, now) => {
    const date = new Date(typeof value === 'string' ? value : NaN);
    if (Number.isNaN(date.getTime())) return { error: 'Choose when it happened.' };
    if (date.getTime() > now.getTime() + CLOCK_TOLERANCE_MS) return { error: 'Choose a time in the past.' };
    return { value: date };
  },
  sensitive: (value) => (typeof value === 'boolean' ? { value } : { error: 'Choose yes or no.' }),
  media: (value) => {
    const valid =
      Array.isArray(value) &&
      value.length <= MAX_MEDIA &&
      value.every((id) => typeof id === 'string' && /^[\w-]{1,64}$/.test(id)) &&
      new Set(value).size === value.length;
    return valid ? { value } : { error: `Add up to ${MAX_MEDIA} photos or videos.` };
  },
};

function textBetween(raw, min, max, error) {
  const value = text(raw);
  return value.length >= min && value.length <= max ? { value } : { error };
}

function checkPostFields(names, body, now) {
  const fields = {};
  const values = {};
  for (const name of names) {
    const { value, error } = POST_CHECKS[name](body[name], now);
    if (error) fields[name] = error;
    else values[name] = value;
  }
  if (Object.keys(fields).length > 0) {
    throw new HttpError(400, 'VALIDATION', 'Some fields need your attention.', { fields });
  }
  return values;
}

/** Everything is required, except `sensitive` (false when not sent) and `media` (the ids of uploaded files). */
export function validateNewPost(body, now) {
  return checkPostFields(Object.keys(POST_CHECKS), { sensitive: false, media: [], ...body }, now);
}

/** Every field is optional, but at least one must be sent. */
export function validatePostUpdate(body, now) {
  const sent = Object.keys(POST_CHECKS).filter((name) => body[name] !== undefined);
  if (sent.length === 0) throw new HttpError(400, 'VALIDATION', 'Nothing to change.');
  return checkPostFields(sent, body, now);
}

/** The kind of file the app wants to upload (see services/media-service.js). */
export function validateNewUpload(body) {
  if (body.kind !== 'image' && body.kind !== 'video') {
    throw new HttpError(400, 'VALIDATION', 'Choose a photo or a video.');
  }
  return { kind: body.kind };
}

export function validateNewComment(body) {
  const { value, error } = textBetween(body.text, 1, 500, 'Write a comment (up to 500 characters).');
  if (error) throw new HttpError(400, 'VALIDATION', error, { fields: { text: error } });
  return { text: value };
}

export function validateNewMessage(body) {
  const { value, error } = textBetween(body.text, 1, 1000, 'Write a message (up to 1000 characters).');
  if (error) throw new HttpError(400, 'VALIDATION', error, { fields: { text: error } });
  return { text: value };
}

/** Reasons of the "Report post" pop-up. The app shows the labels. */
export const REPORT_REASONS = ['false_information', 'personal_details', 'harassment', 'graphic', 'spam', 'other'];

/** `details` is optional, except for the reason "other". */
export function validateNewReport(body) {
  const fields = {};
  if (!REPORT_REASONS.includes(body.reason)) fields.reason = 'Choose a reason.';
  const details = text(body.details);
  if (details.length > 300) fields.details = 'Use up to 300 characters.';
  else if (body.reason === 'other' && details.length < 3) fields.details = 'Tell us what is wrong.';
  if (Object.keys(fields).length > 0) {
    throw new HttpError(400, 'VALIDATION', Object.values(fields)[0], { fields });
  }
  return { reason: body.reason, details };
}

/** Filters of the feed, from the address: ?q= &city= &neighbourhood= &category= &limit= &cursor= */
export function validatePostFilters(query) {
  const category = text(query.category);
  if (category && !POST_CATEGORIES.includes(category)) {
    throw new HttpError(400, 'VALIDATION', 'Choose a category from the list.');
  }
  const cursor = text(query.cursor);
  if (cursor.includes('/')) throw new HttpError(400, 'BAD_CURSOR', 'Please refresh the feed.');
  const q = text(query.q);
  if (q.length > 100) throw new HttpError(400, 'VALIDATION', 'Search with up to 100 characters.');
  const limit = Number.parseInt(text(query.limit), 10) || 20;
  return {
    q,
    city: text(query.city),
    neighbourhood: text(query.neighbourhood),
    category,
    cursor,
    limit: Math.min(Math.max(limit, 1), 50),
  };
}
