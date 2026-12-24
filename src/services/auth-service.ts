/**
 * Account calls to the backend (backend/src/routes/auth-routes.js).
 * Screens call these functions; when the API changes, only this file changes.
 */
import { signInWithCustomToken, signOut as firebaseSignOut } from 'firebase/auth';

import { auth } from '@/lib/firebase';
import { postJson } from '@/services/api-client';
import { getThisDevice } from '@/services/device-service';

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

/** Admins: the password was right, now the code sent by email is needed. */
export type TwoFactorStep = { email: string; challenge: string; resendAfterSeconds: number };

type SignInAnswer = { token: string } | ({ twoFactorRequired: true } & TwoFactorStep);

/**
 * The backend checks the email/phone + password (and that the email is verified).
 *  - Users: it gives a one-time token; Firebase turns it into a session saved on the phone. Returns null.
 *  - Admins: it emails a sign-in code instead. Returns what the code screen needs.
 */
export async function signIn(identifier: string, password: string): Promise<TwoFactorStep | null> {
  const device = await getThisDevice();
  const answer = await postJson<SignInAnswer>('/auth/sign-in', { identifier, password, device });
  if ('token' in answer) {
    await signInWithCustomToken(auth, answer.token);
    return null;
  }
  return { email: answer.email, challenge: answer.challenge, resendAfterSeconds: answer.resendAfterSeconds };
}

/** Admin sign-in, step 2: the code from the email. */
export async function verifySignIn(email: string, code: string, challenge: string): Promise<void> {
  const device = await getThisDevice();
  const { token } = await postJson<{ token: string }>('/auth/verify-sign-in', { email, code, challenge, device });
  await signInWithCustomToken(auth, token);
}

export function resendSignInCode(email: string, challenge: string): Promise<OtpSent> {
  return postJson<OtpSent>('/auth/resend-sign-in-code', { email, challenge });
}

export function signOut(): Promise<void> {
  return firebaseSignOut(auth);
}
