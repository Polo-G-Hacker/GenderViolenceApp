/** Tests for the admin Users list. Run with: npm test (fake database only). */
import assert from 'node:assert/strict';
import { it } from 'node:test';

import { createUserAdminService } from '../src/services/user-admin-service.js';
import { createFakeDb } from './fakes.js';

const account = (fullName, role, day) => ({
  fullName, role, status: 'active', email: 'test@mail.cm', phone: '670000000',
  city: 'Douala', neighbourhood: 'Akwa', createdAt: new Date(day), settings: { showArea: false },
});

it('lists members only, newest first, with only the fields the screen needs', async () => {
  const db = createFakeDb();
  await db.collection('users').doc('a').set(account('Boss', 'admin', '2026-12-01'));
  await db.collection('users').doc('b').set(account('Amina', 'user', '2026-12-02'));
  await db.collection('users').doc('c').set(account('Paul', 'user', '2026-12-03'));

  const members = await createUserAdminService({ db }).list();

  assert.deepEqual(members.map((member) => member.fullName), ['Paul', 'Amina']);
  assert.deepEqual(members[0], {
    uid: 'c', fullName: 'Paul', phone: '670000000', email: 'test@mail.cm', city: 'Douala',
    neighbourhood: 'Akwa', status: 'active', joinedAt: '2026-12-03T00:00:00.000Z',
        postCount: null, reportCount: null,
  });
});
it('sends the post and report numbers as soon as they exist', async () => {
  const db = createFakeDb();
  await db.collection('users').doc('a').set({ ...account('Amina', 'user', '2026-12-02'), postCount: 14, reportCount: 0 });

  const [member] = await createUserAdminService({ db }).list();

  assert.equal(member.postCount, 14);
  assert.equal(member.reportCount, 0);
});