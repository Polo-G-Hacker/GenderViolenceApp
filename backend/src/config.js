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
    // The `apiKey` from firebaseConfig (Project settings > General). Used to check passwords.
    webApiKey: required('FIREBASE_WEB_API_KEY'),
  },
  otp: {
    secret: required('OTP_SECRET'),
    minutesValid: 10,
    resendAfterSeconds: 100,
    maxAttempts: 5,
  },
  brevo: {
    apiKey: required('BREVO_API_KEY'),
    senderEmail: required('BREVO_SENDER_EMAIL'),
    senderName: process.env.BREVO_SENDER_NAME?.trim() || 'SafeVoice',
  },
  // Photos and videos. Without these three values the API still starts, but nobody can add files.
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME?.trim() || '',
    apiKey: process.env.CLOUDINARY_API_KEY?.trim() || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET?.trim() || '',
  },
  email: {
    // Shown as "Need help?" in emails, and used as the reply-to address.
    supportEmail: process.env.SUPPORT_EMAIL?.trim() || required('BREVO_SENDER_EMAIL'),
    // Public link to the logo picture. Empty = the email shows the name without the picture.
    logoUrl: process.env.EMAIL_LOGO_URL?.trim() || '',
  },
};
