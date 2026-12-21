/**
 * Makes an account admin (or back to user). Run from the backend folder:
 *   npm run set-role -- someone@example.com admin
 *   npm run set-role -- someone@example.com user
 * The person must sign out and sign in again in the app to get the new role.
 */
import { auth, db } from '../src/firebase.js';
import { createRoleService } from '../src/services/role-service.js';

const [email, role] = process.argv.slice(2);
if (!email || !role) {
  console.error('Usage: npm run set-role -- someone@example.com admin');
  process.exit(1);
}

try {
  const result = await createRoleService({ auth, db }).setRole({ email, role, changedBy: 'set-role script' });
  console.log(`${result.email}: ${result.previousRole} -> ${result.role}`);
  console.log('Ask them to sign out and sign in again in the app.');
} catch (error) {
  console.error(error.code === 'auth/user-not-found' ? `No account with the email ${email}.` : error.message);
  process.exit(1);
}
