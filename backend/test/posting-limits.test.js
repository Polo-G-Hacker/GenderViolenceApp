/**
 * Tests for the limits on posts, comments, messages and reports (SRS section 5.2.4).
 * Run with:  npm test   (fakes only: fake sign-in token for a user is "token-for-<uid>")
 */
import assert from 'node:assert/strict';
import { after, beforeEach, describe, it } from 'node:test';

import { createApp } from '../src/app.js';
import { createPostingLimits } from '../src/middleware/rate-limit.js';
import { createRequireAuth } from '../src/middleware/require-auth.js';
import { createBlockService } from '../src/services/block-service.js';
import { createCommentsService } from '../src/services/comments-service.js';
import { createConversationsService } from '../src/services/conversations-service.js';
import { createPostsService } from '../src/services/posts-service.js';
import { createReportsService } from '../src/services/reports-service.js';
import { createFakeAuth, createFakeDb, fakeIncrement } from './fakes.js';

const POST = {
  title: 'Street light', text: 'The street light is broken again.', category: 'alert',
  city: 'Douala', neighbourhood: 'Akwa', happenedAt: '2026-12-20T14:30:00.000Z',
};
const REPORT = { reason: 'spam' };
let call, clock, server;

beforeEach(async () => {
  server?.close();
  clock = 0;
  const auth = createFakeAuth();
  const db = createFakeDb();
  for (const [fullName, email] of [['Amina Ndi', 'amina@mail.cm'], ['Paul Etoa', 'paul@mail.cm']]) {
    const { uid } = await auth.createUser({ email, password: 'safe2026' });
    await db.collection('users').doc(uid).set({ fullName, email });
  }
  const blocks = createBlockService({ db });
  const posts = createPostsService({ db, blocks });
  const reports = createReportsService({ db, posts, increment: fakeIncrement });
  server = createApp({
    accounts: {},
    posts,
    reports,
    comments: createCommentsService({ db, posts, blocks, increment: fakeIncrement }),
    conversations: createConversationsService({ db, posts, blocks, reports, increment: fakeIncrement }),
    requireAuth: createRequireAuth(auth),
    postingLimits: createPostingLimits({ now: () => clock }),
  }).listen(0);
  const base = `http://localhost:${server.address().port}`;
  call = async (method, path, body, uid = 'uid1') => {
    const response = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', authorization: `Bearer token-for-${uid}` },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, json: await response.json(), retryAfter: response.headers.get('retry-after') };
  };
});
after(() => server.close());

/** Sends `max` times (all accepted), then once more (refused). Returns the refusal. */
async function useUp(max, path, body, uid) {
  for (let i = 0; i < max; i++) assert.equal((await call('POST', path, body, uid)).status, 201, `number ${i + 1}`);
  const refused = await call('POST', path, body, uid);
  assert.equal(refused.status, 429);
  assert.equal(refused.json.error.code, 'TOO_MANY_REQUESTS');
  return refused;
}

describe('limits on what one member can send', () => {
  it('refuses the 11th post of the hour, says how long to wait, then allows it again', async () => {
    const refused = await useUp(10, '/posts', POST);
    assert.equal(refused.retryAfter, '3600');
    assert.match(refused.json.error.message, /wait 60 minutes/);

    clock = 59 * 60_000 + 30_000;
    assert.match((await call('POST', '/posts', POST)).json.error.message, /wait 1 minute and/);
    clock = 60 * 60_000;
    assert.equal((await call('POST', '/posts', POST)).status, 201);
  });

  it('counts each member separately, and never limits reading', async () => {
    await useUp(10, '/posts', POST);
    assert.equal((await call('POST', '/posts', POST, 'uid2')).status, 201);
    assert.equal((await call('GET', '/posts')).status, 200);
  });

  it('limits comments, without blocking posts', async () => {
    const { json } = await call('POST', '/posts', POST);
    await useUp(30, `/posts/${json.id}/comments`, { text: 'Thank you.' });
    assert.equal((await call('POST', '/posts', POST)).status, 201);
  });

  it('limits private messages', async () => {
    const { json } = await call('POST', '/posts', POST, 'uid2');
    const chat = await call('POST', '/conversations', { postId: json.id });
    await useUp(60, `/conversations/${chat.json.id}/messages`, { text: 'Hello.' });
    assert.equal((await call('POST', `/conversations/${chat.json.id}/messages`, { text: 'Hello.' }, 'uid2')).status, 201);
  });

  it('limits reports, posts and chats together', async () => {
    const { json } = await call('POST', '/posts', POST, 'uid2');
    const chat = await call('POST', '/conversations', { postId: json.id });
    for (let i = 0; i < 20; i++) assert.notEqual((await call('POST', `/posts/${json.id}/reports`, REPORT)).status, 429);
    assert.equal((await call('POST', `/posts/${json.id}/reports`, REPORT)).status, 429);
    assert.equal((await call('POST', `/conversations/${chat.json.id}/reports`, REPORT)).status, 429);
  });
});
