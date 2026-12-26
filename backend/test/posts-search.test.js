/**
 * Tests for searching posts (GET /posts?q=) and "Top posts near you" (GET /posts/top).
 * Run with:  npm test   (fakes only: fake sign-in token for a user is "token-for-<uid>")
 */
import assert from 'node:assert/strict';
import { after, beforeEach, describe, it } from 'node:test';

import { createApp } from '../src/app.js';
import { createRequireAuth } from '../src/middleware/require-auth.js';
import { createBlockService } from '../src/services/block-service.js';
import { createPostsService } from '../src/services/posts-service.js';
import { createProfileService } from '../src/services/profile-service.js';
import { createFakeAuth, createFakeDb } from './fakes.js';

const NOW = Date.parse('2026-12-24T10:00:00.000Z');
const DAY = 86_400_000;
let auth, db, get, call, server;

beforeEach(async () => {
  server?.close();
  auth = createFakeAuth();
  db = createFakeDb();
  for (const [fullName, email] of [['Amina Ndi', 'amina@mail.cm'], ['Paul Etoa', 'paul@mail.cm']]) {
    const { uid } = await auth.createUser({ email, password: 'safe2026' });
    await db.collection('users').doc(uid).set({ fullName, email });
  }
  const blocks = createBlockService({ db });
  const posts = createPostsService({ db, blocks, now: () => new Date(NOW) });
  const app = createApp({
    accounts: {},
    blocks,
    posts,
    profiles: createProfileService({ auth, db, verifyPassword: async () => {}, blocks, posts }),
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
  get = (path, token) => call('GET', path, undefined, token);
});

after(() => server?.close());

let minutes = 0;
/** Saves a post directly, by Paul, a little older than the one before. */
const save = (post) =>
  db.collection('posts').add({
    authorUid: 'uid2', title: 'Update', text: 'Some text for the community.', category: 'alert', city: 'Douala',
    neighbourhood: 'Akwa', happenedAt: new Date(NOW - DAY), sensitive: false, status: 'published',
    commentCount: 0, reportCount: 0, createdAt: new Date(NOW - (minutes += 1) * 1000), updatedAt: null, ...post,
  });
const titles = (posts) => posts.map((post) => post.title);
const search = async (words) => titles((await get(`/posts?q=${encodeURIComponent(words)}`)).json.posts);

describe('searching posts', () => {
  it('finds every word, in the title, text or place, without caring about capitals or accents', async () => {
    await save({ title: 'Éclairage réparé', text: 'The lamps work again.', city: 'Yaoundé', neighbourhood: 'Bastos' });
    await save({ title: 'Van near the school', text: 'A white van was seen.' });

    assert.deepEqual(await search('ECLAIRAGE'), ['Éclairage réparé']);
    assert.deepEqual(await search('yaounde lamps'), ['Éclairage réparé']);
    assert.deepEqual(await search('white   school'), ['Van near the school']);
    assert.deepEqual(await search('white bastos'), []);
    assert.deepEqual(await search('100% .*'), []);
  });

  it('does not find people, hidden posts or posts of someone I blocked', async () => {
    await save({ title: 'Lamps one' });
    await save({ title: 'Lamps removed', status: 'removed' });
    assert.deepEqual(await search('lamps'), ['Lamps one']);
    assert.deepEqual(await search('Etoa'), []);
    await call('POST', '/me/blocks', { uid: 'uid2' });
    assert.deepEqual(await search('lamps'), []);
  });

  it('goes on to older posts with the cursor, and refuses very long searches', async () => {
    await save({ title: 'Lamps old', createdAt: new Date(NOW - 5 * DAY) });
    for (let i = 0; i < 300; i += 1) await save({});
    const first = (await get('/posts?q=lamps')).json;
    assert.equal(first.posts.length, 0);
    assert.ok(first.nextCursor);
    const next = (await get(`/posts?q=lamps&cursor=${first.nextCursor}`)).json;
    assert.deepEqual([titles(next.posts), next.nextCursor], [['Lamps old'], null]);
    assert.equal((await get(`/posts?q=${'a'.repeat(101)}`)).status, 400);
  });
});

describe('top posts', () => {
  const top = async (query = '?city=douala') => (await get(`/posts/top${query}`)).json;

  it('are the most commented posts of the week in that city', async () => {
    await save({ title: 'Two', commentCount: 2 });
    await save({ title: 'Nine', commentCount: 9 });
    await save({ title: 'Two, older', commentCount: 2 });
    await save({ title: 'No comments' });
    await save({ title: 'Yaounde', commentCount: 20, city: 'Yaoundé' });
    await save({ title: 'Last month', commentCount: 50, createdAt: new Date(NOW - 8 * DAY) });

    assert.deepEqual(titles(await top()), ['Nine', 'Two', 'Two, older']);
    assert.deepEqual(titles(await top('')), ['Yaounde', 'Nine', 'Two', 'Two, older']);
    assert.equal((await top())[0].author.displayName, 'Paul E.');
  });

  it('are five at most, and never sensitive, reported, removed or by someone I blocked', async () => {
    await save({ title: 'Sensitive', commentCount: 9, sensitive: true });
    await save({ title: 'Reported', commentCount: 9, reportCount: 1 });
    await save({ title: 'Removed', commentCount: 9, status: 'removed' });
    assert.deepEqual(await top(), []);
    for (let i = 1; i <= 7; i += 1) await save({ title: `Post ${i}`, commentCount: i });
    assert.deepEqual(titles(await top()), ['Post 7', 'Post 6', 'Post 5', 'Post 4', 'Post 3']);
    await call('POST', '/me/blocks', { uid: 'uid2' });
    assert.deepEqual(await top(), []);
    assert.equal((await get('/posts/top', 'nope')).status, 401);
  });
});
