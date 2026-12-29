/**
 * Tests for the private chat: who can read and write, unread counts, blocks, choices, reports.
 * Run with:  npm test   (fakes only: fake sign-in token for a user is "token-for-<uid>")
 */
import assert from 'node:assert/strict';
import { after, beforeEach, describe, it } from 'node:test';

import { createApp } from '../src/app.js';
import { createRequireAuth } from '../src/middleware/require-auth.js';
import { createBlockService } from '../src/services/block-service.js';
import { createConversationsService } from '../src/services/conversations-service.js';
import { createPostsService } from '../src/services/posts-service.js';
import { createProfileService } from '../src/services/profile-service.js';
import { createReportsService } from '../src/services/reports-service.js';
import { createFakeAuth, createFakeDb, fakeIncrement } from './fakes.js';

const AMINA = 'token-for-uid1'; // wrote the post
const PAUL = 'token-for-uid2'; // starts the chat
const EVE = 'token-for-uid3'; // someone else
let auth, db, call, server, postId;

beforeEach(async () => {
  server?.close();
  auth = createFakeAuth();
  db = createFakeDb();
  let clock = Date.parse('2026-12-24T10:00:00.000Z');
  const now = () => new Date((clock += 1000));
  for (const [fullName, email] of [['Amina Ndi', 'a@mail.cm'], ['Paul Etoa Mballa', 'p@mail.cm'], ['Eve Tabi', 'e@mail.cm']]) {
    const { uid } = await auth.createUser({ email, password: 'safe2026' });
    await db.collection('users').doc(uid).set({ fullName, email, phone: '+237670000000' });
  }
  const blocks = createBlockService({ db });
  const posts = createPostsService({ db, blocks, now });
  const reports = createReportsService({ db, posts, increment: fakeIncrement, now });
  const conversations = createConversationsService({ db, posts, blocks, reports, increment: fakeIncrement, now });
  const app = createApp({
    accounts: {},
    blocks,
    posts,
    reports,
    conversations,
    profiles: createProfileService({ auth, db, verifyPassword: async () => {}, blocks, posts, reports, conversations }),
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
  postId = await share(AMINA);
});

after(() => server?.close());

async function share(token, title = 'Street lights') {
  const { json } = await call('POST', '/posts', {
    title, text: 'The lights on the main road are working again.', category: 'alert',
    city: 'Douala', neighbourhood: 'Akwa', happenedAt: '2026-12-20T14:30:00.000Z',
  }, token);
  return json.id;
}
const start = (token = PAUL, id = postId) => call('POST', '/conversations', { postId: id }, token);
const open = async (id, token = PAUL, query = '') => (await call('GET', `/conversations/${id}${query}`, undefined, token)).json;
const say = (id, text, token = PAUL) => call('POST', `/conversations/${id}/messages`, { text }, token);
const inbox = async (token) => (await call('GET', '/conversations', undefined, token)).json;
const unread = async (token) => (await call('GET', '/conversations/unread', undefined, token)).json.unreadCount;
const texts = (page) => page.messages.map((message) => message.text);

describe('a private conversation', () => {
  it('starts from a post, and shows only short names', async () => {
    const { json, status } = await start();
    assert.equal(status, 200);
    assert.deepEqual(await inbox(AMINA), [], 'nothing before the first message');

    assert.equal((await say(json.id, '  Hello, are you safe?  ')).status, 201);
    await say(json.id, 'Yes, thank you.', AMINA);

    const page = await open(json.id);
    assert.deepEqual(page.messages.map((m) => [m.text, m.isMine]), [['Yes, thank you.', false], ['Hello, are you safe?', true]]);
    assert.deepEqual([page.other.displayName, page.post.title, page.hasOlder], ['Amina N.', 'Street lights', false]);
    const [entry] = await inbox(AMINA);
    assert.deepEqual([entry.other.displayName, entry.lastMessage.text, entry.lastMessage.isMine], ['Paul E.', 'Yes, thank you.', true]);
    assert.doesNotMatch(JSON.stringify([page, entry]), /@mail|\+237|Mballa/);
  });

  it('is one per pair, whoever starts it, and remembers the latest post', async () => {
    const first = (await start()).json.id;
    const hisPost = await share(PAUL, 'Safe taxis');
    assert.equal((await start(AMINA, hisPost)).json.id, first);
    assert.equal((await open(first)).post.title, 'Safe taxis');
    await call('DELETE', `/posts/${hisPost}`);
    assert.equal((await open(first)).post, null);
  });

  it('is closed to everyone else, on every route', async () => {
    const { id } = (await start()).json;
    await say(id, 'Private');
    for (const [method, path, body] of [
      ['GET', ''], ['GET', '?known=1'], ['GET', '/older?before=x'], ['POST', '/messages', { text: 'Hi' }],
      ['POST', '/read', {}], ['POST', '/reports', { reason: 'spam' }],
    ]) {
      assert.equal((await call(method, `/conversations/${id}${path}`, body, EVE)).status, 404, `${method} ${path}`);
      assert.equal((await call(method, `/conversations/${id}${path}`, body, 'nope')).status, 401, `${method} ${path}`);
    }
    assert.deepEqual([await inbox(EVE), await unread(EVE)], [[], 0]);
  });

  it('refuses my own post, a missing post and wrong texts', async () => {
    assert.equal((await start(AMINA)).json.error.code, 'OWN_POST');
    assert.equal((await start(PAUL, 'missing')).status, 404);
    assert.equal((await start(PAUL, '')).status, 400);
    const { id } = (await start()).json;
    assert.equal((await say(id, '   ')).status, 400);
    assert.equal((await say(id, 'a'.repeat(1001))).status, 400);
    assert.equal((await call('GET', `/conversations/${id}/older?before=missing`)).status, 400);
  });

  it('gives long conversations page by page', async () => {
    const { id } = (await start()).json;
    for (let i = 1; i <= 35; i += 1) await say(id, `Message ${i}`);
    const page = await open(id);
    assert.deepEqual([page.messages.length, texts(page)[0], page.hasOlder], [30, 'Message 35', true]);
    const older = (await call('GET', `/conversations/${id}/older?before=${page.messages.at(-1).id}`)).json;
    assert.deepEqual([texts(older), older.hasOlder], [['Message 5', 'Message 4', 'Message 3', 'Message 2', 'Message 1'], false]);
  });
});

describe('unread messages', () => {
  it('are counted for the other person only, until they are read', async () => {
    const { id } = (await start()).json;
    await say(id, 'One');
    await say(id, 'Two');
    assert.deepEqual([await unread(AMINA), await unread(PAUL)], [2, 0]);
    assert.equal((await inbox(AMINA))[0].unreadCount, 2);
    await call('POST', `/conversations/${id}/read`, {}, AMINA);
    assert.equal(await unread(AMINA), 0);
  });

  it('are only sent again when something is new', async () => {
    const { id } = (await start()).json;
    await say(id, 'One');
    const { messageCount } = await open(id, AMINA);
    assert.deepEqual(await open(id, AMINA, `?known=${messageCount}`), { unchanged: true });
    await say(id, 'Two');
    assert.deepEqual(texts(await open(id, AMINA, `?known=${messageCount}`)), ['Two', 'One']);
  });
});

describe('safety in the chat', () => {
  it('a block hides the conversation from both and stops messages, until it is undone', async () => {
    const { id } = (await start()).json;
    await say(id, 'Hello');
    await call('POST', '/me/blocks', { uid: 'uid2' }, AMINA);
    for (const token of [AMINA, PAUL]) {
      assert.deepEqual([await inbox(token), await unread(token)], [[], 0]);
      assert.equal((await say(id, 'Again', token)).status, 404);
      assert.equal((await call('GET', `/conversations/${id}`, undefined, token)).status, 404);
    }
    assert.equal((await start()).status, 404);
    await call('DELETE', '/me/blocks/uid2', undefined, AMINA);
    assert.equal((await inbox(AMINA)).length, 1);
  });

  it('"Nobody" stops new conversations, but not the ones that already have messages', async () => {
    const { id } = (await start()).json; // opened, but nothing sent yet
    await call('PATCH', '/me/settings', { whoCanMessage: 'nobody' }, AMINA);
    assert.equal((await start()).json.error.code, 'CHATS_OFF');
    assert.equal((await say(id, 'Hello')).json.error.code, 'CHATS_OFF');

    await call('PATCH', '/me/settings', { whoCanMessage: 'everyone' }, AMINA);
    await say(id, 'Hello');
    await call('PATCH', '/me/settings', { whoCanMessage: 'nobody' }, AMINA);
    assert.equal((await say(id, 'Still here')).status, 201);
    assert.equal((await start()).status, 200);
  });

  it('a report keeps a copy of the last 20 messages, once, without telling the other person', async () => {
    const { id } = (await start()).json;
    for (let i = 1; i <= 21; i += 1) await say(id, `Message ${i}`);
    await say(id, 'Stop writing to me.', AMINA);
    assert.equal((await call('POST', `/conversations/${id}/reports`, {}, AMINA)).status, 400);
    assert.equal((await call('POST', `/conversations/${id}/reports`, { reason: 'harassment' }, AMINA)).status, 201);
    assert.equal((await call('POST', `/conversations/${id}/reports`, { reason: 'spam' }, AMINA)).status, 409);

    const saved = [...db.store.entries()].filter(([key]) => key.startsWith('reports/')).map(([, value]) => value);
    assert.equal(saved.length, 1);
    assert.deepEqual([saved[0].reportedUid, saved[0].reason, saved[0].status, saved[0].messages.length], ['uid2', 'harassment', 'open', 20]);
    assert.deepEqual([saved[0].messages.at(-1).from, saved[0].messages[0].text], ['reporter', 'Message 3']);
    assert.doesNotMatch(JSON.stringify(await open(id)), /report/i);
  });
});

describe('chat and accounts', () => {
  it('exports only the messages I wrote', async () => {
    const { id } = (await start()).json;
    await say(id, 'Written by Paul');
    await say(id, 'Written by Amina', AMINA);
    const { messages } = (await call('GET', '/me/export')).json;
    assert.deepEqual(messages.map((m) => [m.to, m.text]), [['Amina N.', 'Written by Paul']]);
  });

  it('deletes the conversation with the account, but keeps a report without the name of its sender', async () => {
    const { id } = (await start()).json;
    await say(id, 'Hello');
    await call('POST', `/conversations/${id}/reports`, { reason: 'other', details: 'I am Amina' }, AMINA);
    assert.equal((await call('POST', '/me/delete-account', { password: 'safe2026' }, AMINA)).status, 200);
    assert.deepEqual(await inbox(PAUL), []);
    const left = [...db.store.entries()].filter(([key]) => /^(conversations|reports)\//.test(key));
    assert.equal(left.length, 1);
    assert.doesNotMatch(JSON.stringify(left), /uid1|Amina/);
  });
});
