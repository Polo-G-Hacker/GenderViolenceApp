/**
 * "New sign-in to your SafeVoice account" email, sent when an account signs in
 * on a phone it never used before (see services/device-service.js).
 * Same look as the code email (otp-email.js).
 */
import { COLORS, FONT, escapeHtml, firstName } from './otp-email.js';

/** 2026-12-24T08:12:00Z -> "24 Dec 2026, 09:12" (Cameroon time) */
function cameroonTime(date) {
  return new Date(date).toLocaleString('en-GB', {
    timeZone: 'Africa/Douala',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * @param {{ name?: string, deviceName: string, at: Date, supportEmail: string, logoUrl?: string }} params
 * @returns {{ subject: string, html: string, text: string }}
 */
export function buildSignInAlertEmail({ name, deviceName, at, supportEmail, logoUrl }) {
  const subject = 'New sign-in to your SafeVoice account';
  const hello = firstName(name);
  const when = cameroonTime(at);

  const text = [
    `Hello ${hello},`,
    '',
    'Your SafeVoice account was just signed in on a new device:',
    '',
    `    Device: ${deviceName}`,
    `    When: ${when} (Cameroon time)`,
    '',
    'Was this you? Then you have nothing to do.',
    '',
    "Wasn't you? Open SafeVoice now, change your password (Profile > Change password), then sign out of your other devices.",
    '',
    '--',
    'SafeVoice · Gender Violence and Kidnapping Alert App',
    `Need help? ${supportEmail}`,
  ].join('\n');

  const logo = logoUrl
    ? `<img src="${escapeHtml(logoUrl)}" width="28" height="28" alt="" style="display:inline-block;vertical-align:middle;border:0;margin-right:8px">`
    : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${subject}</title></head>
<body style="margin:0;padding:0;background:${COLORS.page};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">Your account was signed in on a new device. Was it you?</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${COLORS.page};">
<tr><td align="center" style="padding:24px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;background:#FFFFFF;border:1px solid ${COLORS.border};border-radius:16px;overflow:hidden;">
    <tr><td align="center" style="background:${COLORS.tint};padding:20px 24px;font-family:${FONT};font-size:20px;font-weight:700;color:${COLORS.text};">
      ${logo}<span style="vertical-align:middle;">SafeVoice</span>
    </td></tr>
    <tr><td style="padding:28px 28px 8px;font-family:${FONT};color:${COLORS.text};">
      <p style="margin:0 0 8px;font-size:16px;font-weight:700;">Hello ${escapeHtml(hello)},</p>
      <p style="margin:0;font-size:15px;line-height:22px;color:${COLORS.muted};">Your SafeVoice account was just signed in on a new device.</p>
    </td></tr>
    <tr><td style="padding:16px 28px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td style="background:${COLORS.tint};border:1px solid ${COLORS.tintBorder};border-radius:12px;padding:16px;font-family:${FONT};font-size:14px;line-height:22px;color:${COLORS.text};">
          <strong>Device:</strong> ${escapeHtml(deviceName)}<br>
          <strong>When:</strong> ${escapeHtml(when)} (Cameroon time)
        </td></tr>
      </table>
    </td></tr>
    <tr><td style="padding:0 28px 12px;font-family:${FONT};font-size:14px;line-height:21px;color:${COLORS.muted};">Was this you? Then you have nothing to do.</td></tr>
    <tr><td style="padding:0 28px 24px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td style="background:${COLORS.note};border-radius:10px;padding:14px 16px;font-family:${FONT};font-size:13px;line-height:19px;color:${COLORS.text};">&#9888;&#65039;&nbsp; <strong>Wasn't you?</strong> Open SafeVoice now, change your password (Profile &gt; Change password), then sign out of your other devices.</td></tr>
      </table>
    </td></tr>
    <tr><td style="padding:0 28px;"><div style="border-top:1px solid ${COLORS.border};font-size:0;line-height:0;">&nbsp;</div></td></tr>
    <tr><td align="center" style="padding:18px 28px 24px;font-family:${FONT};font-size:12px;line-height:20px;color:${COLORS.muted};">
      SafeVoice · Gender Violence and Kidnapping Alert App<br>
      Need help? <a href="mailto:${escapeHtml(supportEmail)}" style="color:${COLORS.primary};text-decoration:none;">${escapeHtml(supportEmail)}</a>
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;

  return { subject, html, text };
}
