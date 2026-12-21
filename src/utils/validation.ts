/**
 * Validation helpers for the auth forms.
 * Each function returns an error message, or `undefined` when the value is valid.
 * The backend checks the same rules again (backend/src/validation.js): never trust the app alone.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

/**
 * Turns "6 70 00 00 00", "670000000" or "+237 670000000" into "+237670000000".
 * Returns null if it is not a 9-digit Cameroon number starting with 6 or 2.
 */
export function normalizeCameroonPhone(value: string): string | null {
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('237') && digits.length === 12) {
    digits = digits.slice(3);
  }
  return /^[62]\d{8}$/.test(digits) ? `+237${digits}` : null;
}

export function validateFullName(value: string): string | undefined {
  const name = value.trim();
  return name.length >= 2 && name.length <= 80 ? undefined : 'Enter your full name.';
}

export function validateEmail(value: string): string | undefined {
  return isEmail(value) ? undefined : 'Enter a valid email address.';
}

export function validatePhone(value: string): string | undefined {
  return normalizeCameroonPhone(value) ? undefined : 'Enter a 9-digit number, e.g. 6 70 00 00 00.';
}

export function validateRequired(value: string, message: string): string | undefined {
  return value.trim() ? undefined : message;
}

export function validateNewPassword(value: string): string | undefined {
  return value.length >= 8 && /[A-Za-z]/.test(value) && /\d/.test(value)
    ? undefined
    : 'Use at least 8 characters, with letters and numbers.';
}

export function validatePasswordMatch(password: string, confirmation: string): string | undefined {
  if (!confirmation) return 'Re-enter your password.';
  return password === confirmation ? undefined : 'The passwords do not match.';
}

export function validateEmailOrPhone(value: string): string | undefined {
  if (!value.trim()) return 'Enter your phone number or email.';
  if (isEmail(value) || normalizeCameroonPhone(value)) return undefined;
  return 'Enter a valid email or a 9-digit phone number.';
}

export function validateRequiredPassword(value: string): string | undefined {
  return value ? undefined : 'Enter your password.';
}
