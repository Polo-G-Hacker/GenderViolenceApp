/**
 * Tests for community posts: sharing, the feed and its filters, editing, deleting, blocked people.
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

const PAUL = 'token-for-uid2';
const post = (changes = {}) => ({
  title: 'Suspicious vehicle',
  text: 'A white van has been circling near the school gate.',
  category: 'kidnapping',
  city: 'Douala',
  neighbourhood: 'Bonamoussadi',
  happenedAt: '2026-12-20T14:30:00.000Z',
  ...changes,
});

let auth, db, call, server, clock;

beforeEach(async () => {
  server?.close();
  auth = createFakeAuth();
  db = createFakeDb();
  clock = Date.parse('2026-12-24T10:00:00.000Z');
  const now = () => new Date((clock += 1000)); // every post is one second newer than the last

  for (const [fullName, email] of [['Amina Ndi', 'amina@mail.cm'], ['Paul Etoa Mballa', 'paul@mail.cm']]) {
    const { uid } = await auth.createUser({ email, password: 'safe2026' });
    await db.collection('users').doc(uid).set({ fullName, email, phone: '+237670000000', city: 'Douala' });
  }

  const blocks = createBlockService({ db });
  const posts = createPostsService({ db, blocks, now });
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
});

after(() => server?.close());

const share = async (changes, token) => (await call('POST', '/posts', post(changes), token)).json;
const titles = (result) => result.json.posts.map((entry) => entry.title);

describe('sharing a post', () => {
  it('publishes it at once, showing only a short author name', async () => {
    const created = await call('POST', '/posts', post(), PAUL);
    assert.equal(created.status, 201);

    const feed = await call('GET', '/posts');
    assert.deepEqual(titles(feed), ['Suspicious vehicle']);
    assert.deepEqual(feed.json.posts[0].author, { uid: 'uid2', displayName: 'Paul E.' });
    assert.equal(feed.json.posts[0].isMine, false);
    assert.equal(feed.json.posts[0].commentCount, 0);
    assert.doesNotMatch(JSON.stringify(feed.json), /paul@mail|\+237|Mballa/, 'no private details');
  });

  it('ignores an author, status or counts sent by the app', async () => {
    const created = await share({ authorUid: 'uid2', status: 'removed', reportCount: 9, commentCount: 9 });
    assert.equal(created.author.uid, 'uid1');
    const [stored] = [...db.store.entries()].filter(([key]) => key.startsWith('posts/')).map(([, value]) => value);
    assert.deepEqual([stored.status, stored.reportCount, stored.commentCount], ['published', 0, 0]);
  });

  it('lists every wrong field', async () => {
    const { status, json } = await call('POST', '/posts', { happenedAt: '2027-05-01T00:00:00Z', sensitive: 'yes' });
    assert.equal(status, 400);
    assert.deepEqual(Object.keys(json.error.fields).sort(), [
      'category', 'city', 'happenedAt', 'neighbourhood', 'sensitive', 'text', 'title',
    ]);
    assert.equal((await call('POST', '/posts', post({ text: 'a'.repeat(1001) }))).status, 400);
    assert.equal((await call('POST', '/posts', post({ category: 'gossip' }))).status, 400);
  });

  it('needs a sign-in', async () => {
    assert.equal((await call('GET', '/posts', undefined, 'nope')).status, 401);
    assert.equal((await call('POST', '/posts', post(), 'nope')).status, 401);
  });
});

describe('the feed', () => {
  it('is newest first, and filters by area and category', async () => {
    await share({ title: 'One' });
    await share({ title: 'Two', category: 'safety_tip', neighbourhood: 'Akwa' });
    await share({ title: 'Three', city: 'Yaoundé', neighbourhood: 'Bastos' });

    assert.deepEqual(titles(await call('GET', '/posts')), ['Three', 'Two', 'One']);
    assert.deepEqual(titles(await call('GET', '/posts?city=douala')), ['Two', 'One']);
    assert.deepEqual(titles(await call('GET', '/posts?city=Douala&neighbourhood=Akwa')), ['Two']);
    assert.deepEqual(titles(await call('GET', '/posts?category=kidnapping')), ['Three', 'One']);
    assert.deepEqual(titles(await call('GET', `/posts?city=${encodeURIComponent('Yaoundé')}`)), ['Three']);
    assert.equal((await call('GET', '/posts?category=gossip')).status, 400);
  });

  it('gives every post exactly once across pages, even past one batch of reads', async () => {
    for (let n = 1; n <= 65; n += 1) await share({ title: `Post ${n}`, category: n % 2 ? 'alert' : 'gbv' });

    const seen = [];
    let cursor = '';
    let pages = 0;
    do {
      const page = await call('GET', `/posts?category=alert&limit=10${cursor && `&cursor=${cursor}`}`);
      seen.push(...titles(page));
      cursor = page.json.nextCursor;
      pages += 1;
    } while (cursor && pages < 20);

    const expected = Array.from({ length: 33 }, (_, i) => `Post ${65 - i * 2}`);
    assert.deepEqual(seen, expected);
  });

  it('refuses an unknown cursor', async () => {
    assert.equal((await call('GET', '/posts?cursor=missing')).json.error.code, 'BAD_CURSOR');
  });

  it('hides posts in both directions when one person blocked the other', async () => {
    const mine = await share({ title: 'By Amina' });
    const his = await share({ title: 'By Paul' }, PAUL);
    await call('POST', '/me/blocks', { uid: 'uid2' });

    assert.deepEqual(titles(await call('GET', '/posts')), ['By Amina']);
    assert.deepEqual(titles(await call('GET', '/posts', undefined, PAUL)), ['By Paul']);
    assert.equal((await call('GET', `/posts/${his.id}`)).status, 404);
    assert.equal((await call('GET', `/posts/${mine.id}`, undefined, PAUL)).status, 404);
  });
});

describe('my posts', () => {
  it('lists only mine, newest first', async () => {
    await share({ title: 'Old' });
    await share({ title: 'By Paul' }, PAUL);
    await share({ title: 'New' });
    const mine = await call('GET', '/posts/mine');
    assert.deepEqual(mine.json.map((entry) => entry.title), ['New', 'Old']);
    assert.equal(mine.json[0].isMine, true);
  });

  it('edits only what is sent, and marks the post as updated', async () => {
    const { id } = await share();
    const edited = await call('PATCH', `/posts/${id}`, { title: 'Van has left', sensitive: true });
    assert.equal(edited.status, 200);
    assert.equal(edited.json.title, 'Van has left');
    assert.equal(edited.json.sensitive, true);
    assert.equal(edited.json.text, post().text);
    assert.ok(edited.json.updatedAt);
    assert.equal((await call('PATCH', `/posts/${id}`, { title: '' })).status, 400);
    assert.equal((await call('PATCH', `/posts/${id}`, { status: 'removed' })).status, 400);
  });

  it("refuses to edit or delete someone else's post", async () => {
    const { id } = await share();
    assert.equal((await call('PATCH', `/posts/${id}`, { title: 'Hacked' }, PAUL)).status, 403);
    assert.equal((await call('DELETE', `/posts/${id}`, undefined, PAUL)).status, 403);
    assert.equal((await call('GET', `/posts/${id}`)).json.title, 'Suspicious vehicle');
  });

  it('deletes for good, but keeps a reported post for the admins', async () => {
    const plain = await share();
    const reported = await share();
    await db.collection('posts').doc(reported.id).update({ reportCount: 1 });

    for (const { id } of [plain, reported]) {
      assert.equal((await call('DELETE', `/posts/${id}`)).status, 200);
      assert.equal((await call('GET', `/posts/${id}`)).status, 404);
    }
    assert.deepEqual(titles(await call('GET', '/posts')), []);
    assert.equal(db.store.has(`posts/${plain.id}`), false);
    assert.equal(db.store.get(`posts/${reported.id}`).status, 'deleted');
  });
});

describe('posts and my account', () => {
  it('are in my data export, and go away with my account', async () => {
    await share({ title: 'Mine' });
    const his = await share({ title: 'By Paul' }, PAUL);

    const exported = await call('GET', '/me/export');
    assert.deepEqual(exported.json.posts.map((entry) => entry.title), ['Mine']);

    assert.equal((await call('POST', '/me/delete-account', { password: 'safe2026' })).status, 200);
    const left = [...db.store.keys()].filter((key) => key.startsWith('posts/'));
    assert.deepEqual(left, [`posts/${his.id}`]);
  });
});
