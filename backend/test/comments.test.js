/**
 * Tests for comments under posts: reading, writing, deleting, counts, blocked people.
 * Run with:  npm test   (fakes only: fake sign-in token for a user is "token-for-<uid>")
 */
import assert from 'node:assert/strict';
import { after, beforeEach, describe, it } from 'node:test';

import { createApp } from '../src/app.js';
import { createRequireAuth } from '../src/middleware/require-auth.js';
import { createBlockService } from '../src/services/block-service.js';
import { createCommentsService } from '../src/services/comments-service.js';
import { createPostsService } from '../src/services/posts-service.js';
import { createProfileService } from '../src/services/profile-service.js';
import { createFakeAuth, createFakeDb, fakeIncrement } from './fakes.js';

const PAUL = 'token-for-uid2';
let auth, db, call, server, postId;

beforeEach(async () => {
  server?.close();
  auth = createFakeAuth();
  db = createFakeDb();
  let clock = Date.parse('2026-12-24T10:00:00.000Z');
  const now = () => new Date((clock += 1000));

  for (const [fullName, email] of [['Amina Ndi', 'amina@mail.cm'], ['Paul Etoa Mballa', 'paul@mail.cm']]) {
    const { uid } = await auth.createUser({ email, password: 'safe2026' });
    await db.collection('users').doc(uid).set({ fullName, email, phone: '+237670000000', city: 'Douala' });
  }

  const blocks = createBlockService({ db });
  const posts = createPostsService({ db, blocks, now });
  const comments = createCommentsService({ db, posts, blocks, increment: fakeIncrement, now });
  const app = createApp({
    accounts: {},
    blocks,
    posts,
    comments,
    profiles: createProfileService({ auth, db, verifyPassword: async () => {}, blocks, posts, comments }),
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
  postId = await share(); // Amina's post
});

after(() => server?.close());

async function share(token) {
  const { json } = await call('POST', '/posts', {
    title: 'Street lights', text: 'The lights on the main road are working again.', category: 'alert',
    city: 'Douala', neighbourhood: 'Akwa', happenedAt: '2026-12-20T14:30:00.000Z',
  }, token);
  return json.id;
}
const say = (text, token, id = postId) => call('POST', `/posts/${id}/comments`, { text }, token);
const read = async (token, id = postId) => (await call('GET', `/posts/${id}/comments`, undefined, token)).json;
const count = async (id = postId) => (await call('GET', `/posts/${id}`)).json.commentCount;
const stored = () => [...db.store.keys()].filter((key) => key.startsWith('comments/')).length;

describe('comments', () => {
  it('are listed oldest first, with short names and the post author marked', async () => {
    const added = await say('  Thank you for sharing.  ', PAUL);
    assert.equal(added.status, 201);
    assert.equal(added.json.text, 'Thank you for sharing.');
    await say('You are welcome.');

    const list = await read();
    assert.deepEqual(list.map((c) => [c.author.displayName, c.text, c.isMine, c.isPostAuthor]), [
      ['Paul E.', 'Thank you for sharing.', false, false],
      ['Amina N.', 'You are welcome.', true, true],
    ]);
    assert.doesNotMatch(JSON.stringify(list), /@mail|\+237|Mballa/, 'no private details');
    assert.equal(await count(), 2);
  });

  it('refuses empty or very long text, missing posts and people who are not signed in', async () => {
    assert.equal((await say('   ')).json.error.fields.text, 'Write a comment (up to 500 characters).');
    assert.equal((await say('a'.repeat(501))).status, 400);
    assert.equal((await say('Hello', undefined, 'missing')).status, 404);
    assert.equal((await call('GET', '/posts/missing/comments')).status, 404);
    assert.equal((await say('Hello', 'nope')).status, 401);
    assert.equal(await count(), 0);
  });

  it('can be deleted by their author only', async () => {
    const { json: comment } = await say('Mine', PAUL);
    const other = await share();
    assert.equal((await call('DELETE', `/posts/${postId}/comments/${comment.id}`)).status, 403);
    assert.equal((await call('DELETE', `/posts/${other}/comments/${comment.id}`, undefined, PAUL)).status, 404);
    assert.equal(await count(), 1);

    assert.equal((await call('DELETE', `/posts/${postId}/comments/${comment.id}`, undefined, PAUL)).status, 200);
    assert.deepEqual(await read(), []);
    assert.equal(await count(), 0);
  });

  it('are hidden between people who blocked each other, also under a third post', async () => {
    const { uid } = await auth.createUser({ email: 'c@mail.cm', password: 'safe2026' });
    await db.collection('users').doc(uid).set({ fullName: 'Clarisse Mbarga' });
    const third = await share(`token-for-${uid}`);
    await say('From Amina', undefined, third);
    await say('From Paul', PAUL, third);
    await call('POST', '/me/blocks', { uid: 'uid2' });

    assert.deepEqual((await read(undefined, third)).map((c) => c.text), ['From Amina']);
    assert.deepEqual((await read(PAUL, third)).map((c) => c.text), ['From Paul']);
    assert.equal((await say('Hello', PAUL)).status, 404, "can't comment on the post of someone who blocked you");
  });
});

describe('comments when things are deleted', () => {
  it('go away with the post, unless the post was reported', async () => {
    const reported = await share();
    await say('One', PAUL);
    await say('Two', PAUL, reported);
    await db.collection('posts').doc(reported).update({ reportCount: 1 });

    await call('DELETE', `/posts/${postId}`);
    assert.equal(stored(), 1);
    await call('DELETE', `/posts/${reported}`);
    assert.equal(stored(), 1, 'kept for the admins');
  });

  it("are exported, and deleted with the account, also from other people's posts", async () => {
    const his = await share(PAUL);
    await say('On my post', PAUL);
    await say('From Amina', undefined, his);
    await say('From Paul', PAUL, his);

    const exported = await call('GET', '/me/export');
    assert.deepEqual(exported.json.comments.map((c) => c.text), ['From Amina']);

    assert.equal((await call('POST', '/me/delete-account', { password: 'safe2026' })).status, 200);
    const left = (await call('GET', `/posts/${his}/comments`, undefined, PAUL)).json;
    assert.deepEqual(left.map((c) => c.text), ['From Paul']);
    assert.equal((await call('GET', `/posts/${his}`, undefined, PAUL)).json.commentCount, 1);
    assert.equal(stored(), 1);
  });
});
