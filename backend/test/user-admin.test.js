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
/** A fake database with one member and one admin, plus what was logged and who was signed out. */
async function setUp() {
  const db = createFakeDb();
  await db.collection('users').doc('member').set(account('Paul Etoa', 'user', '2026-12-03'));
  await db.collection('users').doc('boss').set(account('Boss', 'admin', '2026-12-01'));
  const logged = [];
  const signedOut = [];
  const service = createUserAdminService({
    db,
    auth: { revokeRefreshTokens: async (uid) => signedOut.push(uid) },
    audit: { record: async (entry) => logged.push(entry) },
  });
  const statusOf = async (uid) => (await db.collection('users').doc(uid).get()).data().status;
  return { service, logged, signedOut, statusOf };
}

it('deactivates a member, signs them out and logs it', async () => {
  const { service, logged, signedOut, statusOf } = await setUp();
  const member = await service.setStatus({ actorUid: 'boss', uid: 'member', status: 'deactivated' });

  assert.equal(member.status, 'deactivated');
  assert.equal(await statusOf('member'), 'deactivated');
  assert.deepEqual(signedOut, ['member']);
  assert.deepEqual(logged, [
    { actorUid: 'boss', action: 'user.deactivated', targetId: 'member', summary: 'Deactivated Paul Etoa (Akwa, Douala)' },
  ]);
});

it('reactivates a member, and does nothing when the status is already right', async () => {
  const { service, logged, statusOf } = await setUp();
  await service.setStatus({ actorUid: 'boss', uid: 'member', status: 'active' });
  assert.equal(logged.length, 0);

  await service.setStatus({ actorUid: 'boss', uid: 'member', status: 'deactivated' });
  await service.setStatus({ actorUid: 'boss', uid: 'member', status: 'active' });
  assert.equal(await statusOf('member'), 'active');
  assert.deepEqual(logged.map((entry) => entry.action), ['user.deactivated', 'user.reactivated']);
});

it('refuses admins, unknown people and unknown statuses', async () => {
  const { service, logged, statusOf } = await setUp();
  const change = (uid, status) => service.setStatus({ actorUid: 'boss', uid, status });

  await assert.rejects(change('boss', 'deactivated'), { status: 403 });
  await assert.rejects(change('nobody', 'deactivated'), { status: 404 });
  await assert.rejects(change('member', 'deleted'), { status: 400 });
  assert.equal(await statusOf('boss'), 'active');
  assert.equal(logged.length, 0);
});