/**
 * The verification-code email: subject, HTML and plain text.
 *
 * Emails are not web pages: Gmail and Outlook strip modern CSS. So the HTML uses
 * old-style tables and inline styles, which every mail app understands.
 * The design follows the Stitch mock-up "SafeVoice verification code".
 */

export const COLORS = {
  primary: '#C62828',
  tint: '#FDECEC',
  tintBorder: '#F6D3D3',
  text: '#1F1F1F',
  muted: '#6B6B6B',
  note: '#F3F0EF',
  border: '#E5E2E1',
  page: '#F5F3F2',
};

export const FONT = "'Plus Jakarta Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/** Escapes text typed by users (like their name) so it can't inject HTML into the email. */
export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** "Amina Ndi" -> "Amina". Falls back to "there" when no name is known. */
export function firstName(name) {
  const first = String(name ?? '').trim().split(/\s+/)[0];
  return first || 'there';
}

/** "482913" -> "482 913", easier to read and to type. */
function spacedCode(code) {
  return `${code.slice(0, 3)} ${code.slice(3)}`;
}

/** What changes between the sign-up code and the admin sign-in code. */
const WORDING = {
  verify: {
    subject: 'Your SafeVoice verification code',
    intro: 'Use the code below to verify your email address and finish creating your SafeVoice account.',
    notYou: "Didn't try to sign up? You can safely ignore this email. Your email address will not be used.",
  },
  'sign-in': {
    subject: 'Your SafeVoice sign-in code',
    intro: 'Use the code below to finish signing in to your SafeVoice administrator account.',
    notYou:
      "Didn't try to sign in? Someone may know your password. Change it now in SafeVoice (Profile > Change password).",
  },
};

/**
 * @param {{ name?: string, code: string, minutesValid: number, supportEmail: string, logoUrl?: string,
 *           purpose?: 'verify' | 'sign-in' }} params
 * @returns {{ subject: string, html: string, text: string }}
 */
export function buildOtpEmail({ name, code, minutesValid, supportEmail, logoUrl, purpose = 'verify' }) {
  const words = WORDING[purpose] ?? WORDING.verify;
  // No code in the subject: subjects show on lock screens, where someone else may read them.
  const subject = words.subject;
  const hello = firstName(name);

  const text = [
    `Hello ${hello},`,
    '',
    words.intro,
    '',
    `    ${spacedCode(code)}`,
    '',
    `This code expires in ${minutesValid} minutes.`,
    '',
    'Never share this code with anyone. SafeVoice staff will never ask you for it.',
    '',
    words.notYou,
    '',
    '--',
    'SafeVoice · Gender Violence and Kidnapping Alert App',
    'Yaoundé, Cameroon',
    `Need help? ${supportEmail}`,
  ].join('\n');

  const logo = logoUrl
    ? `<img src="${escapeHtml(logoUrl)}" width="28" height="28" alt="" style="display:inline-block;vertical-align:middle;border:0;margin-right:8px">`
    : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${subject}</title>
</head>
<body style="margin:0;padding:0;background:${COLORS.page};">
<!-- Preview line shown in the inbox list (without the code, for privacy) -->
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">Your code expires in ${minutesValid} minutes. Never share it with anyone.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${COLORS.page};">
<tr><td align="center" style="padding:24px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;background:#FFFFFF;border:1px solid ${COLORS.border};border-radius:16px;overflow:hidden;">

    <tr><td align="center" style="background:${COLORS.tint};padding:20px 24px;font-family:${FONT};font-size:20px;font-weight:700;color:${COLORS.text};">
      ${logo}<span style="vertical-align:middle;">SafeVoice</span>
    </td></tr>

    <tr><td style="padding:28px 28px 8px;font-family:${FONT};color:${COLORS.text};">
      <p style="margin:0 0 8px;font-size:16px;font-weight:700;">Hello ${escapeHtml(hello)},</p>
      <p style="margin:0;font-size:15px;line-height:22px;color:${COLORS.muted};">${escapeHtml(words.intro)}</p>
    </td></tr>

    <tr><td style="padding:20px 28px 8px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td align="center" style="background:${COLORS.tint};border:1px solid ${COLORS.tintBorder};border-radius:12px;padding:20px 8px;font-family:${FONT};font-size:34px;line-height:40px;font-weight:800;letter-spacing:5px;color:${COLORS.primary};">${spacedCode(code)}</td></tr>
      </table>
    </td></tr>

    <tr><td align="center" style="padding:4px 28px 20px;font-family:${FONT};font-size:13px;color:${COLORS.muted};">This code expires in ${minutesValid} minutes.</td></tr>

    <tr><td style="padding:0 28px 20px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td style="background:${COLORS.note};border-radius:10px;padding:14px 16px;font-family:${FONT};font-size:13px;line-height:19px;color:${COLORS.muted};">&#128274;&nbsp; Never share this code with anyone. SafeVoice staff will never ask you for it.</td></tr>
      </table>
    </td></tr>

    <tr><td style="padding:0 28px 24px;font-family:${FONT};font-size:13px;line-height:19px;color:${COLORS.muted};">${escapeHtml(words.notYou)}</td></tr>

    <tr><td style="padding:0 28px;"><div style="border-top:1px solid ${COLORS.border};font-size:0;line-height:0;">&nbsp;</div></td></tr>

    <tr><td align="center" style="padding:18px 28px 24px;font-family:${FONT};font-size:12px;line-height:20px;color:${COLORS.muted};">
      SafeVoice · Gender Violence and Kidnapping Alert App<br>
      Yaoundé, Cameroon<br>
      Need help? <a href="mailto:${escapeHtml(supportEmail)}" style="color:${COLORS.primary};text-decoration:none;">${escapeHtml(supportEmail)}</a>
    </td></tr>

  </table>
</td></tr>
</table>
</body>
</html>`;

  return { subject, html, text };
}
