/**
 * Manual check that Brevo works: sends a sample code to the address you pass.
 * Usage (from the backend folder):
 *   npm run test-email -- you@example.com "Your Name"
 * The name is optional. Real sign-ups always use the user's own name.
 */
import { sendOtpEmail } from '../src/services/email-service.js';

const to = process.argv[2];
const name = process.argv[3]; // optional: undefined -> the email says "Hello there,"

if (!to) {
  console.error('Give the address to send to, e.g.  npm run test-email -- you@example.com "Elmine"');
  process.exit(1);
}

try {
  const result = await sendOtpEmail({ to, name, code: '482913', minutesValid: 10 });
  console.log(`Sent! Brevo message id: ${result.messageId}`);
  console.log('Check the inbox (and the spam folder) of', to);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}