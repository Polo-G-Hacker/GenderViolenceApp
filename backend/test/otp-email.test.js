/**
 * Tests for the verification-code email content. Run with:  npm test
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildOtpEmail } from '../src/emails/otp-email.js';

const base = { name: 'Amina Ndi', code: '482913', minutesValid: 10, supportEmail: 'safevoice57@gmail.com' };

describe('OTP email', () => {
  it('greets by first name and shows the code in two groups of three', () => {
    const { html, text } = buildOtpEmail(base);
    assert.match(html, /Hello Amina,/);
    assert.match(html, />482 913</);
    assert.match(text, /482 913/);
    assert.match(text, /expires in 10 minutes/);
  });

  it('never puts the code in the subject or the inbox preview', () => {
    const { subject, html } = buildOtpEmail(base);
    assert.equal(subject.includes('482'), false);
    const preview = html.match(/<div style="display:none[^>]*>([^<]*)</)[1];
    assert.equal(preview.includes('482'), false);
  });

  it('escapes a name containing HTML', () => {
    const { html } = buildOtpEmail({ ...base, name: '<script>alert(1)</script>' });
    assert.equal(html.includes('<script>'), false);
    assert.match(html, /Hello &lt;script&gt;alert\(1\)&lt;\/script&gt;,/);
  });

  it('shows the support address, and the logo only when a link is given', () => {
    assert.match(buildOtpEmail(base).html, /mailto:safevoice57@gmail\.com/);
    assert.equal(buildOtpEmail(base).html.includes('<img'), false);
    assert.match(buildOtpEmail({ ...base, logoUrl: 'https://example.com/logo.png' }).html, /<img src="https:\/\/example\.com\/logo\.png"/);
  });
});

describe('sign-in code email', () => {
  it('says it is a sign-in code, and what to do if it was not you', () => {
    const { subject, text } = buildOtpEmail({ ...base, purpose: 'sign-in' });
    assert.equal(subject, 'Your SafeVoice sign-in code');
    assert.match(text, /finish signing in/);
    assert.match(text, /Change it now/);
  });
});
