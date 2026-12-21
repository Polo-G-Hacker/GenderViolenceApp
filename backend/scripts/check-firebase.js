/**
 * Manual check that the backend can reach Firebase.
 * Writes and reads one small document, then counts sign-in accounts.
 * Usage (from the backend folder):  npm run check-firebase
 */
import { auth, db } from '../src/firebase.js';

try {
  const ref = db.collection('_healthchecks').doc('backend');
  await ref.set({ checkedAt: new Date() });
  const saved = await ref.get();
  console.log('Firestore OK. Last check saved at', saved.data().checkedAt.toDate().toISOString());

  const { users } = await auth.listUsers(1000);
  console.log(`Authentication OK. Accounts so far: ${users.length}`);
} catch (error) {
  console.error('Firebase check failed:', error.message);
  process.exit(1);
}
