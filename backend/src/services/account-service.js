/**
 * Sign-up and email verification.
 * Firebase Authentication holds email + password; Firestore `users/{uid}` holds the profile.
 */
import { HttpError } from '../errors.js';
import { validateOtpRequest, validateSignIn, validateSignUp } from '../validation.js';
import { cleanDevice } from './device-service.js';

const WRONG_DETAILS = 'The details you entered are not correct.';

/**
 * @param deps.verifyPassword (email, password) => Promise<{ uid }>; throws HttpError if wrong.
 *        Real version: services/password-service.js. Tests pass a fake.
 * @param deps.devices remembers the phones used to sign in (services/device-service.js). Optional.
 * @param deps.guard locks an account after repeated wrong passwords (services/sign-in-guard.js). Optional.
 */
export function createAccountService({ auth, db, otp, verifyPassword, devices, guard, now = () => new Date() }) {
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
        console.error('[EMAIL_FAILED]', error.details.cause); // e.g. Brevo's "unrecognised IP address"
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

  /**
   * Checks the identifier (email or phone) and password.
   *  - Users: returns a Firebase custom token. The app signs in to Firebase with it.
   *  - Admins (two-factor): emails a sign-in code and returns { twoFactorRequired, email, challenge };
   *    the app then calls verifySignIn with the code to get the token.
   */
  async function signIn(body) {
    const { email, phone, password } = validateSignIn(body);

    let accountEmail = email;
    if (phone) {
      const match = await users.where('phone', '==', phone).limit(1).get();
      if (match.empty) throw new HttpError(401, 'INVALID_CREDENTIALS', WRONG_DETAILS);
      accountEmail = match.docs[0].data().email;
    }

    const { uid } = await checkPassword(accountEmail, password);

    const user = await auth.getUser(uid);
    const profile = await users.doc(uid).get();
    if (user.disabled || profile.data()?.status === 'deactivated') {
      throw new HttpError(403, 'ACCOUNT_DISABLED', 'This account has been deactivated. Contact SafeVoice support.');
    }
    if (!user.emailVerified) {
      throw new HttpError(403, 'EMAIL_NOT_VERIFIED', 'Please verify your email first.', { email: user.email });
    }

    if (user.customClaims?.role === 'admin') {
      const { challenge, resendAfterSeconds } = await otp.startSignIn({ uid, email: user.email, name: user.displayName });
      return { twoFactorRequired: true, email: user.email, challenge, resendAfterSeconds };
    }
    return finishSignIn(user, body.device);
  }

  /** verifyPassword, plus the lock after repeated wrong passwords (when a guard is given). */
  async function checkPassword(accountEmail, password) {
    if (!guard) return verifyPassword(accountEmail, password);
    let account;
    try {
      account = await auth.getUserByEmail(accountEmail);
    } catch {
      throw new HttpError(401, 'INVALID_CREDENTIALS', WRONG_DETAILS); // same answer as a wrong password
    }
    await guard.check(account.uid);
    try {
      const result = await verifyPassword(accountEmail, password);
      await guard.success(account.uid);
      return result;
    } catch (error) {
      if (error instanceof HttpError && error.code === 'INVALID_CREDENTIALS') await guard.failure(account.uid, accountEmail);
      throw error;
    }
  }

  /** Admin two-factor, step 2: the code from the email + the challenge from step 1. */
  async function verifySignIn(body) {
    const { email, code } = validateOtpRequest(body, { needsCode: true });
    const user = await findUser(email);
    await otp.verify({ uid: user.uid, code, purpose: 'sign-in', challenge: body.challenge });

    const profile = await users.doc(user.uid).get();
    if (user.disabled || profile.data()?.status === 'deactivated') {
      throw new HttpError(403, 'ACCOUNT_DISABLED', 'This account has been deactivated. Contact SafeVoice support.');
    }
    return finishSignIn(user, body.device);
  }

  /** "Resend" on the sign-in code screen. Needs the challenge, so the password was given first. */
  async function resendSignInCode(body) {
    const { email } = validateOtpRequest(body, { needsCode: false });
    const user = await findUser(email);
    await otp.checkChallenge({ uid: user.uid, challenge: body.challenge });
    const { resendAfterSeconds } = await otp.issue({
      uid: user.uid,
      email: user.email,
      name: user.displayName,
      purpose: 'sign-in',
      challenge: body.challenge,
    });
    return { email: user.email, emailSent: true, resendAfterSeconds };
  }

  async function finishSignIn(user, device) {
    await devices?.recordSignIn({ uid: user.uid, email: user.email, name: user.displayName, device: cleanDevice(device) });
    return { token: await auth.createCustomToken(user.uid) };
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

  return { signUp, verifyEmail, resendCode, signIn, verifySignIn, resendSignInCode };
}
