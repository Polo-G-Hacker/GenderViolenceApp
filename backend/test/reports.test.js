/**
 * Tests for "Report post".
 * Run with:  npm test   (fakes only: fake sign-in token for a user is "token-for-<uid>")
 */
import assert from 'node:assert/strict';
import { after, beforeEach, describe, it } from 'node:test';

import { createApp } from '../src/app.js';
import { createRequireAuth } from '../src/middleware/require-auth.js';
import { createPostsService } from '../src/services/posts-service.js';
import { createProfileService } from '../src/services/profile-service.js';
import { createReportsService } from '../src/services/reports-service.js';
import { createFakeAuth, createFakeDb, fakeIncrement } from './fakes.js';

const PAUL = 'token-for-uid2';
let auth, db, call, server, postId;

beforeEach(async () => {
  server?.close();
  auth = createFakeAuth();
  db = createFakeDb();
  for (const [fullName, email] of [['Amina Ndi', 'amina@mail.cm'], ['Paul Etoa', 'paul@mail.cm']]) {
    const { uid } = await auth.createUser({ email, password: 'safe2026' });
    await db.collection('users').doc(uid).set({ fullName, email });
  }
  const posts = createPostsService({ db });
  const reports = createReportsService({ db, posts, increment: fakeIncrement });
  const app = createApp({
    accounts: {},
    posts,
    reports,
    profiles: createProfileService({ auth, db, verifyPassword: async () => {}, posts, reports }),
    requireAuth: createRequireAuth(auth),
  });
  server = app.listen(0);
  const base = `http://localhost:${server.address().port}`;
  call = async (method, path, body, token = 'token-for-uid1') => {
    const response = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, json: await response.json() };
  };
  const created = await call('POST', '/posts', {
    title: 'A rumour', text: 'Something that names a real person.', category: 'alert',
    city: 'Douala', neighbourhood: 'Akwa', happenedAt: '2026-12-20T14:30:00.000Z',
  });
  postId = created.json.id; // Amina's post
});

after(() => server?.close());

const report = (body, token = PAUL, id = postId) => call('POST', `/posts/${id}/reports`, body, token);
const stored = () => [...db.store.entries()].filter(([key]) => key.startsWith('reports/')).map(([key, value]) => ({ key, ...value }));
const postData = () => db.store.get(`posts/${postId}`);

describe('reporting a post', () => {
  it('saves the reason with a copy of the post, and counts it', async () => {
    const result = await report({ reason: 'personal_details', details: ' It gives a full name. ' });
    assert.equal(result.status, 201);
    assert.deepEqual(result.json, { reported: true });

    await call('PATCH', `/posts/${postId}`, { text: 'Nothing to see here any more.' });
    const [saved] = stored();
    assert.equal(saved.reason, 'personal_details');
    assert.equal(saved.details, 'It gives a full name.');
    assert.equal(saved.status, 'open');
    assert.equal(saved.post.text, 'Something that names a real person.', 'an edit does not change the evidence');
    assert.equal(postData().reportCount, 1);
  });

  it('never tells the author, or anyone else, that the post was reported', async () => {
    await report({ reason: 'spam' });
    const seen = await call('GET', `/posts/${postId}`);
    assert.doesNotMatch(JSON.stringify(seen.json), /report|uid2/i);
  });

  it('accepts one report per person', async () => {
    const [first, second] = await Promise.all([report({ reason: 'spam' }), report({ reason: 'spam' })]);
    assert.deepEqual([first.status, second.status].sort(), [201, 409]);
    assert.equal(postData().reportCount, 1);
  });

  it('refuses a wrong reason, "other" without details, my own post and a missing post', async () => {
    assert.ok((await report({})).json.error.fields.reason);
    assert.equal((await report({ reason: 'boring' })).status, 400);
    assert.ok((await report({ reason: 'other' })).json.error.fields.details);
    assert.equal((await report({ reason: 'spam', details: 'a'.repeat(301) })).status, 400);
    assert.equal((await report({ reason: 'spam' }, 'token-for-uid1')).json.error.code, 'OWN_POST');
    assert.equal((await report({ reason: 'spam' }, PAUL, 'missing')).status, 404);
    assert.equal((await report({ reason: 'spam' }, 'nope')).status, 401);
    assert.equal(stored().length, 0);
    assert.equal((await report({ reason: 'other', details: 'It copies my post.' })).status, 201);
  });
});

describe('reports and deleted accounts', () => {
  it('are exported, then kept without the name of the person who sent them', async () => {
    await report({ reason: 'other', details: 'I am Paul and I know this person.' });
    const exported = await call('GET', '/me/export', undefined, PAUL);
    assert.equal(exported.json.reports[0].reason, 'other');

    assert.equal((await call('POST', '/me/delete-account', { password: 'safe2026' }, PAUL)).status, 200);
    assert.equal(stored().length, 1);
    assert.doesNotMatch(JSON.stringify(stored()), /uid2|Paul/);
    assert.equal(postData().reportCount, 1);
  });

  it('go away with the posts of an author who deletes their account', async () => {
    await report({ reason: 'spam' });
    await call('POST', '/me/delete-account', { password: 'safe2026' });
    assert.equal(stored().length, 0);
  });
});
