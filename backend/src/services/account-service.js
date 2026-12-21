/**
 * Sign-up and email verification.
 * Firebase Authentication holds email + password; Firestore `users/{uid}` holds the profile.
 */
import { HttpError } from '../errors.js';
import { validateOtpRequest, validateSignUp } from '../validation.js';

export function createAccountService({ auth, db, otp, now = () => new Date() }) {
  const users = db.collection('users');

  async function signUp(body) {
    const data = validateSignUp(body);

    const samePhone = await users.where('phone', '==', data.phone).limit(1).get();
    if (!samePhone.empty) {
      throw new HttpError(409, 'PHONE_IN_USE', 'This phone number already has an account.', {
        fields: { phone: 'This phone number already has an account.' },
      });
    }

    let user;
    try {
      user = await auth.createUser({
        email: data.email,
        password: data.password,
        displayName: data.fullName,
        emailVerified: false,
      });
    } catch (error) {
      if (error.code === 'auth/email-already-exists') {
        throw new HttpError(409, 'EMAIL_IN_USE', 'This email already has an account.', {
          fields: { email: 'This email already has an account. Try signing in.' },
        });
      }
      throw error;
    }

    try {
      await users.doc(user.uid).set({
        fullName: data.fullName,
        email: data.email,
        phone: data.phone,
        city: data.city,
        neighbourhood: data.neighbourhood,
        role: 'user',
        status: 'active',
        emailVerified: false,
        createdAt: now(),
      });
    } catch (error) {
      await auth.deleteUser(user.uid).catch(() => {}); // don't leave half an account behind
      throw error;
    }

    // The account exists now. If the email fails, the user can tap "Resend" on the next screen.
    try {
      const { resendAfterSeconds } = await otp.issue({ uid: user.uid, email: data.email, name: data.fullName });
      return { email: data.email, emailSent: true, resendAfterSeconds };
    } catch (error) {
      if (error instanceof HttpError && error.code === 'EMAIL_FAILED') {
        return { email: data.email, emailSent: false, resendAfterSeconds: 0 };
      }
      throw error;
    }
  }

  async function verifyEmail(body) {
    const { email, code } = validateOtpRequest(body, { needsCode: true });
    const user = await findUser(email);
    if (user.emailVerified) return { verified: true };

    await otp.verify({ uid: user.uid, code });
    await auth.updateUser(user.uid, { emailVerified: true });
    await users.doc(user.uid).update({ emailVerified: true, verifiedAt: now() });
    return { verified: true };
  }

  async function resendCode(body) {
    const { email } = validateOtpRequest(body, { needsCode: false });
    const user = await findUser(email);
    if (user.emailVerified) {
      throw new HttpError(409, 'ALREADY_VERIFIED', 'This email is already verified. You can sign in.');
    }
    const { resendAfterSeconds } = await otp.issue({ uid: user.uid, email, name: user.displayName });
    return { email, emailSent: true, resendAfterSeconds };
  }

  async function findUser(email) {
    try {
      return await auth.getUserByEmail(email);
    } catch (error) {
      if (error.code === 'auth/user-not-found') {
        throw new HttpError(404, 'ACCOUNT_NOT_FOUND', 'We could not find an account with this email.');
      }
      throw error;
    }
  }

  return { signUp, verifyEmail, resendCode };
}
