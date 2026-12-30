/**
 * Starts the real API: real Firebase, real Brevo.  Run with `npm run dev`.
 */
import { networkInterfaces } from 'node:os';

import { FieldValue } from 'firebase-admin/firestore';

import { createApp } from './app.js';
import { config } from './config.js';
import { auth, db } from './firebase.js';
import { createAuthLimits, createPostingLimits } from './middleware/rate-limit.js';
import { createRequireAuth } from './middleware/require-auth.js';
import { createAccountService } from './services/account-service.js';
import { createAuditService } from './services/audit-service.js';
import { createBlockService } from './services/block-service.js';
import { createCloudinaryService } from './services/cloudinary-service.js';
import { createCommentsService } from './services/comments-service.js';
import { createConversationsService } from './services/conversations-service.js';
import { createDeviceService } from './services/device-service.js';
import { sendOtpEmail, sendSignInAlertEmail } from './services/email-service.js';
import { createMediaService } from './services/media-service.js';
import { createNotificationsService } from './services/notifications-service.js';
import { createOtpService } from './services/otp-service.js';
import { createPasswordVerifier } from './services/password-service.js';
import { createPostsService } from './services/posts-service.js';
import { createProfileService } from './services/profile-service.js';
import { createReportsService } from './services/reports-service.js';
import { createSavedPostsService } from './services/saved-posts-service.js';
import { createSignInGuard } from './services/sign-in-guard.js';
import { createUserAdminService } from './services/user-admin-service.js';

const otp = createOtpService({ db, sendOtpEmail, ...config.otp });
const verifyPassword = createPasswordVerifier(config.firebase.webApiKey);
const devices = createDeviceService({ db, sendSignInAlert: sendSignInAlertEmail });
const audit = createAuditService({ db });
const guard = createSignInGuard({ db, audit });
const accounts = createAccountService({ auth, db, otp, verifyPassword, devices, guard });

const blocks = createBlockService({ db });
const hasCloudinary = Object.values(config.cloudinary).every(Boolean);
const media = createMediaService({ db, cloudinary: hasCloudinary ? createCloudinaryService(config.cloudinary) : null });
const posts = createPostsService({ db, blocks, media });
const notifications = createNotificationsService({ db, posts, blocks });
const comments = createCommentsService({ db, posts, blocks, notifications, increment: FieldValue.increment });
const reports = createReportsService({ db, posts, increment: FieldValue.increment });
const conversations = createConversationsService({ db, posts, blocks, reports, increment: FieldValue.increment });
const savedPosts = createSavedPostsService({ db, posts });
const profiles = createProfileService({
  auth,
  db,
  verifyPassword,
  blocks,
  devices,
  posts,
  comments,
  reports,
  notifications,
  conversations,
  savedPosts,
  media,
});
const userAdmin = createUserAdminService({ db, auth, audit });n/dev
const requireAuth = createRequireAuth(auth);

const app = createApp({
  accounts,
  profiles,
  requireAuth,
  blocks,
  audit,
  userAdmin,
  posts,
  comments,
  reports,
  notifications,
  conversations,
  savedPosts,
  media,
  authLimits: createAuthLimits(),
  postingLimits: createPostingLimits(),
});

app.listen(config.port, '0.0.0.0', () => {
  console.log(`SafeVoice API running on http://localhost:${config.port}`);
  for (const { name, address } of localAddresses()) {
    console.log(`  http://${address}:${config.port}   [${name}]`);
  }
  if (!hasCloudinary) console.log('  Photos and videos are off: add the CLOUDINARY_ lines to backend/.env');
  console.log("  Use the address of your Wi-Fi adapter in the app's .env.local");
});

media.emptyTrash().catch((error) => console.error('[MEDIA_TRASH]', error.message));

function localAddresses() {
  return Object.entries(networkInterfaces()).flatMap(([name, nets]) =>
    (nets ?? [])
      .filter((net) => net.family === 'IPv4' && !net.internal)
      .map((net) => ({ name, address: net.address })),
  );
}