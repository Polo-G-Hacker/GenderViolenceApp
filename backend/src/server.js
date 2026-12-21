/**
 * Starts the real API: real Firebase, real Brevo.  Run with `npm run dev`.
 */
import { networkInterfaces } from 'node:os';

import { createApp } from './app.js';
import { config } from './config.js';
import { auth, db } from './firebase.js';
import { createAccountService } from './services/account-service.js';
import { sendOtpEmail } from './services/email-service.js';
import { createOtpService } from './services/otp-service.js';

const otp = createOtpService({ db, sendOtpEmail, ...config.otp });
const accounts = createAccountService({ auth, db, otp });

createApp({ accounts }).listen(config.port, '0.0.0.0', () => {
  console.log(`SafeVoice API running on http://localhost:${config.port}`);
  for (const address of localAddresses()) {
    console.log(`  From your phone (same Wi-Fi): http://${address}:${config.port}`);
  }
});

function localAddresses() {
  return Object.values(networkInterfaces())
    .flat()
    .filter((net) => net && net.family === 'IPv4' && !net.internal)
    .map((net) => net.address);
}
