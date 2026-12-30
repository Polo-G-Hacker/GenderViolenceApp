/** Who may open GET /admin/users? Run with: npm test (fakes only). */
import assert from 'node:assert/strict';
import { it } from 'node:test';

import { createApp } from '../src/app.js';
import { createRequireAuth } from '../src/middleware/require-auth.js';
import { createFakeAuth } from './fakes.js';

it('gives the list to admins only', async () => {
  const auth = createFakeAuth();
  const boss = await auth.createUser({ email: 'boss@mail.cm' });
  const member = await auth.createUser({ email: 'member@mail.cm' });
  await auth.setCustomUserClaims(boss.uid, { role: 'admin' });
  await auth.setCustomUserClaims(member.uid, { role: 'user' });

  const app = createApp({
    requireAuth: createRequireAuth(auth),
    audit: {},
    userAdmin: { list: async () => [{ uid: 'x', fullName: 'Amina' }] },
  });
  const server = app.listen(0);
  const statusFor = async (headers) => {
    const response = await fetch(`http://localhost:${server.address().port}/admin/users`, { headers });
    return response.status;
  };

  try {
    assert.equal(await statusFor({ authorization: `Bearer token-for-${boss.uid}` }), 200);
    assert.equal(await statusFor({ authorization: `Bearer token-for-${member.uid}` }), 403);
    assert.equal(await statusFor({}), 401);
  } finally {
    server.close();
  }
});