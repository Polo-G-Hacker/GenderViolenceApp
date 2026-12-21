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
  brevo: {
    apiKey: required('BREVO_API_KEY'),
    senderEmail: required('BREVO_SENDER_EMAIL'),
    senderName: process.env.BREVO_SENDER_NAME?.trim() || 'SafeVoice',
  },
};
