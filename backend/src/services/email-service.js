/**
 * Sends emails through Brevo's transactional email API.
 * Docs: https://developers.brevo.com/reference/send-transac-email
 * What the email looks like lives in src/emails/, not here.
 */
import { config } from '../config.js';
import { buildOtpEmail } from '../emails/otp-email.js';

const BREVO_SEND_URL = 'https://api.brevo.com/v3/smtp/email';

/**
 * Sends the 6-digit verification code.
 * @param {{ to: string, name?: string, code: string, minutesValid: number }} params
 */
export async function sendOtpEmail({ to, name, code, minutesValid }) {
  const email = buildOtpEmail({
    name,
    code,
    minutesValid,
    supportEmail: config.email.supportEmail,
    logoUrl: config.email.logoUrl,
  });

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
      tags: ['otp'],
    }),
  });

  if (!response.ok) {
    // Brevo explains the problem in the body, e.g. an unauthorised IP or a bad key.
    const details = await response.text();
    throw new Error(`Brevo refused the email (HTTP ${response.status}): ${details}`);
  }

  return response.json(); // { messageId: "<...>" }
}
