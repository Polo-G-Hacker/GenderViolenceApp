/**
 * Reads the settings from environment variables (the `.env` file) once,
 * and stops the server with a clear message if one is missing.
 */

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing ${name}. Add it to backend/.env (see .env.example).`);
  }
  return value;
}

export const config = {
  port: Number(process.env.PORT) || 4000,
  firebase: {
    serviceAccountPath: required('FIREBASE_SERVICE_ACCOUNT_PATH'),
  },
  otp: {
    secret: required('OTP_SECRET'),
    minutesValid: 10,
    resendAfterSeconds: 45,
    maxAttempts: 5,
  },
  brevo: {
    apiKey: required('BREVO_API_KEY'),
    senderEmail: required('BREVO_SENDER_EMAIL'),
    senderName: process.env.BREVO_SENDER_NAME?.trim() || 'SafeVoice',
  },
};
