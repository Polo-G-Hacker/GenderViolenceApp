/**
 * Tests for the bell: comments on my posts, new posts in my neighbourhood, read and unread.
 * Run with:  npm test   (fakes only: fake sign-in token for a user is "token-for-<uid>")
 */
import assert from 'node:assert/strict';
import { after, beforeEach, describe, it } from 'node:test';

import { createApp } from '../src/app.js';
import { createRequireAuth } from '../src/middleware/require-auth.js';
import { createBlockService } from '../src/services/block-service.js';
import { createCommentsService } from '../src/services/comments-service.js';
import { createNotificationsService } from '../src/services/notifications-service.js';
import { createPostsService } from '../src/services/posts-service.js';
import { createProfileService } from '../src/services/profile-service.js';
import { createFakeAuth, createFakeDb, fakeIncrement } from './fakes.js';

const DAY = 86_400_000;
const PAUL = 'token-for-uid2';
let auth, db, call, server, clock;

beforeEach(async () => {
  server?.close();
  auth = createFakeAuth();
  db = createFakeDb();
  clock = Date.parse('2026-12-24T10:00:00.000Z');
  const now = () => new Date((clock += 1000));
  // Amina lives in Akwa, Paul in Bastos.
  for (const [fullName, email, city, neighbourhood] of [
    ['Amina Ndi', 'amina@mail.cm', 'Douala', 'Akwa'],
    ['Paul Etoa', 'paul@mail.cm', 'Yaoundé', 'Bastos'],
  ]) {
    const { uid } = await auth.createUser({ email, password: 'safe2026' });
    await db.collection('users').doc(uid).set({ fullName, email, city, neighbourhood });
  }
  const blocks = createBlockService({ db });
  const posts = createPostsService({ db, blocks, now });
  const notifications = createNotificationsService({ db, posts, blocks, now });
  const comments = createCommentsService({ db, posts, blocks, notifications, increment: fakeIncrement, now });
  const app = createApp({
    accounts: {},
    blocks,
    posts,
    comments,
    notifications,
    profiles: createProfileService({ auth, db, verifyPassword: async () => {}, blocks, posts, comments, notifications }),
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
});

after(() => server?.close());

async function share(token, changes) {
  const { json } = await call('POST', '/posts', {
    title: 'Street lights', text: 'The lights on the main road are working again.', category: 'alert',
    city: 'Douala', neighbourhood: 'Deido', happenedAt: '2026-12-20T14:30:00.000Z', ...changes,
  }, token);
  return json.id;
}
const say = async (id, token) => (await call('POST', `/posts/${id}/comments`, { text: 'My secret words' }, token)).json.id;
const bell = async (token) => (await call('GET', '/notifications', undefined, token)).json;
const settings = (notifications) => call('PATCH', '/me/settings', { notifications });

describe('comments on my posts', () => {
  it('notify me with a short name and the title, never the comment itself, and not for my own', async () => {
    const id = await share();
    await say(id);
    await say(id, PAUL);
    const { items, unreadCount } = await bell();
    assert.equal(unreadCount, 1);
    assert.deepEqual([items[0].type, items[0].actorName, items[0].post.id, items[0].post.title], ['comment', 'Paul E.', id, 'Street lights']);
    assert.doesNotMatch(JSON.stringify(items), /secret|@mail|uid/);
    assert.equal((await bell(PAUL)).items.length, 0);
    assert.equal((await call('GET', '/notifications', undefined, 'nope')).status, 401);
  });

  it('are not saved when I switched them off', async () => {
    const id = await share();
    await settings({ comments: false });
    await say(id, PAUL);
    assert.equal((await bell()).items.length, 0);
  });

  it('go away with the comment, the post, a block or the account', async () => {
    const [one, two] = [await share(), await share()];
    const comment = await say(one, PAUL);
    await say(one, PAUL);
    await say(two, PAUL);
    assert.equal((await bell()).items.length, 3);
    await call('DELETE', `/posts/${one}/comments/${comment}`, undefined, PAUL);
    assert.equal((await bell()).items.length, 2);
    await call('DELETE', `/posts/${one}`);
    assert.equal((await bell()).items.length, 1);
    await call('POST', '/me/blocks', { uid: 'uid2' });
    assert.equal((await bell()).items.length, 0);

    assert.equal((await call('POST', '/me/delete-account', { password: 'safe2026' })).status, 200);
    assert.equal([...db.store.keys()].filter((key) => key.includes('/notifications/')).length, 0);
  });

  it('never stop a comment from being saved', async (t) => {
    t.mock.method(console, 'error', () => {});
    const id = await share();
    db.store.delete('users/uid1'); // the author's profile is missing
    assert.equal((await call('POST', `/posts/${id}/comments`, { text: 'Hello' }, PAUL)).status, 201);
  });
});

describe('new posts near me', () => {
  it('are those of others in my neighbourhood, in the last 7 days', async () => {
    await share(PAUL, { title: 'Too old', neighbourhood: 'Akwa' });
    clock += 8 * DAY;
    await share(PAUL, { title: 'Near', neighbourhood: 'akwa', category: 'kidnapping' });
    await share(PAUL, { title: 'Other area' });
    await share(PAUL, { title: 'Same name, other city', city: 'Yaoundé', neighbourhood: 'Akwa' });
    await share(undefined, { title: 'Mine', neighbourhood: 'Akwa' });
    assert.deepEqual((await bell()).items.map((item) => [item.type, item.post.title]), [['post', 'Near']]);
  });

  it('follow my choices for alerts, safety tips and other posts', async () => {
    await share(PAUL, { title: 'Tip', neighbourhood: 'Akwa', category: 'safety_tip' });
    await share(PAUL, { title: 'Alert', neighbourhood: 'Akwa' });
    await share(PAUL, { title: 'Other', neighbourhood: 'Akwa', category: 'gbv' });
    const shown = async () => (await bell()).items.map((item) => item.post.title);
    assert.deepEqual(await shown(), ['Other', 'Alert']);
    await settings({ nearbyPosts: false });
    assert.deepEqual(await shown(), ['Alert']);
    await settings({ nearbyPosts: true, areaAlerts: false });
    assert.deepEqual(await shown(), ['Other']);
    await settings({ safetyTips: true });
    assert.deepEqual(await shown(), ['Other', 'Tip']);
    await settings({ nearbyPosts: false, safetyTips: false });
    assert.deepEqual(await shown(), []);
  });
});

describe('read and unread', () => {
  it('marks only what was listed as read', async () => {
    const id = await share();
    await say(id, PAUL);
    const { checkedAt } = await bell();
    await say(id, PAUL); // arrives while the list is open
    assert.equal((await call('POST', '/notifications/seen', { checkedAt })).status, 200);
    const next = await bell();
    assert.deepEqual([next.unreadCount, next.items.map((item) => item.isNew)], [1, [true, false]]);

    await call('POST', '/notifications/seen', { checkedAt: next.checkedAt });
    await call('POST', '/notifications/seen', { checkedAt }); // an older answer changes nothing
    assert.equal((await bell()).unreadCount, 0);
  });

  it('refuses a wrong or future date', async () => {
    for (const checkedAt of [undefined, 'yesterday', '2099-01-01T00:00:00.000Z']) {
      assert.equal((await call('POST', '/notifications/seen', { checkedAt })).status, 400);
    }
  });
});
