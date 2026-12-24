/**
 * Sends emails through Brevo's transactional email API.
 * Docs: https://developers.brevo.com/reference/send-transac-email
 * What the emails look like lives in src/emails/, not here.
 */
import { config } from '../config.js';
import { buildOtpEmail } from '../emails/otp-email.js';
import { buildSignInAlertEmail } from '../emails/sign-in-alert-email.js';

const BREVO_SEND_URL = 'https://api.brevo.com/v3/smtp/email';

/**
 * Sends a 6-digit code: to verify the email at sign-up, or to confirm an admin sign-in.
 * @param {{ to: string, name?: string, code: string, minutesValid: number, purpose?: 'verify' | 'sign-in' }} params
 */
export function sendOtpEmail({ to, name, code, minutesValid, purpose }) {
  const email = buildOtpEmail({ name, code, minutesValid, purpose, ...common() });
  return send({ to, name, email, tag: purpose === 'sign-in' ? 'sign-in-code' : 'otp' });
}

/**
 * Tells someone their account was signed in on a new device.
 * @param {{ to: string, name?: string, deviceName: string, at: Date }} params
 */
export function sendSignInAlertEmail({ to, name, deviceName, at }) {
  const email = buildSignInAlertEmail({ name, deviceName, at, ...common() });
  return send({ to, name, email, tag: 'sign-in-alert' });
}

function common() {
  return { supportEmail: config.email.supportEmail, logoUrl: config.email.logoUrl };
}

async function send({ to, name, email, tag }) {
  const response = await fetch(BREVO_SEND_URL, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': config.brevo.apiKey,
    },
    body: JSON.stringify({
      sender: { email: config.brevo.senderEmail, name: config.brevo.senderName },
      replyTo: { email: config.email.supportEmail, name: 'SafeVoice support' },
      to: [{ email: to, ...(name ? { name } : {}) }],
      subject: email.subject,
      htmlContent: email.html,
      textContent: email.text,
      tags: [tag],
    }),
  });

  if (!response.ok) {
    // Brevo explains the problem in the body, e.g. an unauthorised IP or a bad key.
    const details = await response.text();
    throw new Error(`Brevo refused the email (HTTP ${response.status}): ${details}`);
  }

  return response.json(); // { messageId: "<...>" }
}
