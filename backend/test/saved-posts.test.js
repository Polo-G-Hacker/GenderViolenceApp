/**
 * Tests for the Profile tab: saved posts, my posts and the number of comments.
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
import { createSavedPostsService } from '../src/services/saved-posts-service.js';
import { createFakeAuth, createFakeDb, fakeIncrement } from './fakes.js';

const AMINA = 'token-for-uid1'; // writes the posts
const PAUL = 'token-for-uid2'; // saves them
let db, call, server;

beforeEach(async () => {
  server?.close();
  const auth = createFakeAuth();
  db = createFakeDb();
  let clock = Date.parse('2026-12-24T10:00:00.000Z');
  const now = () => new Date((clock += 1000));
  for (const [fullName, email] of [['Amina Ndi', 'a@mail.cm'], ['Paul Etoa', 'p@mail.cm']]) {
    const { uid } = await auth.createUser({ email, password: 'safe2026' });
    await db.collection('users').doc(uid).set({ fullName, email });
  }
  const blocks = createBlockService({ db });
  const posts = createPostsService({ db, blocks, now });
  const comments = createCommentsService({ db, posts, blocks, increment: fakeIncrement, now });
  const savedPosts = createSavedPostsService({ db, posts, now });
  const app = createApp({
    accounts: {},
    blocks,
    posts,
    comments,
    savedPosts,
    profiles: createProfileService({ auth, db, verifyPassword: async () => {}, blocks, posts, comments, savedPosts }),
    requireAuth: createRequireAuth(auth),
  });
  server = app.listen(0);
  const base = `http://localhost:${server.address().port}`;
  call = async (method, path, body, token = PAUL) => {
    const response = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, json: await response.json() };
  };
});

after(() => server?.close());

async function share(title, token = AMINA) {
  const { json } = await call('POST', '/posts', {
    title, text: 'The lights on the main road are working again.', category: 'alert',
    city: 'Douala', neighbourhood: 'Akwa', happenedAt: '2026-12-20T14:30:00.000Z',
  }, token);
  return json.id;
}
const save = (id, token) => call('POST', `/posts/${id}/save`, undefined, token);
const saved = async (token) => (await call('GET', '/posts/saved', undefined, token)).json.map((post) => post.title);
const savedKeys = () => [...db.store.keys()].filter((key) => key.includes('/savedPosts/'));

describe('saved posts', () => {
  it('are listed last saved first, only for the person who saved them', async () => {
    const [lights, taxi] = [await share('Lights'), await share('Taxi')];
    assert.deepEqual((await save(taxi)).json, { saved: true });
    await save(lights);
    await save(taxi); // again: nothing changes, not even the order
    assert.deepEqual(await saved(), ['Lights', 'Taxi']);
    assert.deepEqual((await call('GET', '/posts/saved/ids')).json, [lights, taxi]);
    assert.deepEqual(await saved(AMINA), []);

    assert.deepEqual((await call('DELETE', `/posts/${lights}/save`)).json, { saved: false });
    assert.equal((await call('DELETE', `/posts/${lights}/save`)).status, 200, 'twice is fine');
    assert.deepEqual(await saved(), ['Taxi']);
  });

  it('never tell anyone that a post was saved', async () => {
    const id = await share('Lights');
    await save(id);
    assert.doesNotMatch(JSON.stringify((await call('GET', `/posts/${id}`, undefined, AMINA)).json), /saved/i);
  });

  it('leave the list when the post is deleted or its author blocked', async () => {
    const [lights, taxi] = [await share('Lights'), await share('Taxi')];
    await save(lights);
    await save(taxi);
    await call('DELETE', `/posts/${lights}`, undefined, AMINA);
    assert.deepEqual(await saved(), ['Taxi']);

    await call('POST', '/me/blocks', { uid: 'uid2' }, AMINA);
    assert.deepEqual(await saved(), []);
    assert.equal((await save(taxi)).status, 404);
    await call('DELETE', '/me/blocks/uid2', undefined, AMINA);
    assert.deepEqual(await saved(), ['Taxi']);
  });

  it('need a sign-in and an existing post', async () => {
    assert.equal((await save('missing')).status, 404);
    for (const [method, path] of [['GET', '/posts/saved'], ['GET', '/posts/saved/ids'], ['POST', '/posts/x/save'], ['DELETE', '/posts/x/save'], ['GET', '/me/activity']]) {
      assert.equal((await call(method, path, undefined, 'nope')).status, 401, `${method} ${path}`);
    }
    assert.deepEqual(savedKeys(), []);
  });

  it('are in the export, and are deleted with the account', async () => {
    const id = await share('Lights');
    await save(id);
    await save(id, AMINA);
    assert.deepEqual((await call('GET', '/me/export')).json.savedPosts.map((entry) => entry.postId), [id]);
    assert.equal((await call('POST', '/me/delete-account', { password: 'safe2026' })).status, 200);
    assert.deepEqual(savedKeys(), [`users/uid1/savedPosts/${id}`]);
  });
});

describe('activity', () => {
  it('counts my comments only', async () => {
    const id = await share('Lights');
    const comment = (await call('POST', `/posts/${id}/comments`, { text: 'Thank you' })).json;
    await call('POST', `/posts/${id}/comments`, { text: 'Good news' });
    await call('POST', `/posts/${id}/comments`, { text: 'Welcome' }, AMINA);
    assert.deepEqual((await call('GET', '/me/activity')).json, { comments: 2 });
    await call('DELETE', `/posts/${id}/comments/${comment.id}`);
    assert.deepEqual((await call('GET', '/me/activity')).json, { comments: 1 });
  });
});
