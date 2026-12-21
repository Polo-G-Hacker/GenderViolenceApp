/**
 * Sends emails through Brevo's transactional email API.
 * Docs: https://developers.brevo.com/reference/send-transac-email
 */
import { config } from '../config.js';

const BREVO_SEND_URL = 'https://api.brevo.com/v3/smtp/email';

/**
 * Sends the 6-digit verification code.
 * @param {{ to: string, name?: string, code: string, minutesValid: number }} params
 */
export async function sendOtpEmail({ to, name, code, minutesValid }) {
  const response = await fetch(BREVO_SEND_URL, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': config.brevo.apiKey,
    },
    body: JSON.stringify({
      sender: { email: config.brevo.senderEmail, name: config.brevo.senderName },
      to: [{ email: to, ...(name ? { name } : {}) }],
      subject: `${code} is your SafeVoice code`,
      textContent:
        `Your SafeVoice verification code is ${code}.\n\n` +
        `It expires in ${minutesValid} minutes. If you did not ask for it, you can ignore this email.`,
      htmlContent: otpHtml(code, minutesValid),
    }),
  });

  if (!response.ok) {
    // Brevo explains the problem in the body, e.g. an unauthorised IP or a bad key.
    const details = await response.text();
    throw new Error(`Brevo refused the email (HTTP ${response.status}): ${details}`);
  }

  return response.json(); // { messageId: "<...>" }
}

function otpHtml(code, minutesValid) {
  return `
  <div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;color:#1F1F1F">
    <h2 style="color:#C62828;margin-bottom:4px">SafeVoice</h2>
    <p>Your verification code is:</p>
    <p style="font-size:32px;font-weight:bold;letter-spacing:8px;margin:16px 0">${code}</p>
    <p style="color:#6B6B6B">It expires in ${minutesValid} minutes.
      If you did not ask for it, you can ignore this email.</p>
  </div>`;
}
