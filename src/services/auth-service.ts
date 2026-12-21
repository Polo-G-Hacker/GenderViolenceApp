/**
 * Account calls to the backend (backend/src/routes/auth-routes.js).
 * Screens call these functions; when the API changes, only this file changes.
 */
import { postJson } from '@/services/api-client';

export type SignUpInput = {
  fullName: string;
  email: string;
  /** As typed, e.g. "6 70 00 00 00". The server adds +237 and checks it. */
  phone: string;
  city: string;
  neighbourhood: string;
  password: string;
  acceptedTerms: boolean;
};

export type OtpSent = {
  email: string;
  /** False if the account was created but the email could not be sent: the user can tap Resend. */
  emailSent: boolean;
  resendAfterSeconds: number;
};

export function signUp(input: SignUpInput): Promise<OtpSent> {
  return postJson<OtpSent>('/auth/sign-up', input);
}

export function verifyOtp(email: string, code: string): Promise<{ verified: true }> {
  return postJson('/auth/verify-otp', { email, code });
}

export function resendOtp(email: string): Promise<OtpSent> {
  return postJson<OtpSent>('/auth/resend-otp', { email });
}
