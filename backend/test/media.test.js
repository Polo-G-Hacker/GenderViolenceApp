/**
 * Tests for the photos and videos of posts: uploading, sharing, editing, deleting.
 * Run with:  npm test   (fakes only: nothing is sent to Cloudinary)
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { after, beforeEach, describe, it } from 'node:test';

import { createApp } from '../src/app.js';
import { createRequireAuth } from '../src/middleware/require-auth.js';
import { createCloudinaryService, previewUrl } from '../src/services/cloudinary-service.js';
import { createMediaService } from '../src/services/media-service.js';
import { createPostsService } from '../src/services/posts-service.js';
import { createProfileService } from '../src/services/profile-service.js';
import { createReportsService } from '../src/services/reports-service.js';
import { createFakeAuth, createFakeCloudinary, createFakeDb, fakeIncrement } from './fakes.js';

const PAUL = 'token-for-uid2';
const POST = {
  title: 'Broken street light', text: 'The light near the market is broken.', category: 'alert',
  city: 'Douala', neighbourhood: 'Akwa', happenedAt: '2026-12-20T14:30:00.000Z',
};
const DAY = 24 * 3600_000;
let db, cloudinary, call, server, clock;

async function start(cloud) {
  server?.close();
  const auth = createFakeAuth();
  db = createFakeDb();
  clock = Date.parse('2026-12-24T10:00:00.000Z');
  const now = () => new Date(clock);
  for (const [fullName, email] of [['Amina Ndi', 'amina@mail.cm'], ['Paul Etoa', 'paul@mail.cm']]) {
    const { uid } = await auth.createUser({ email, password: 'safe2026' });
    await db.collection('users').doc(uid).set({ fullName, email });
  }
  const media = createMediaService({ db, cloudinary: cloud, now });
  const posts = createPostsService({ db, media, now });
  const reports = createReportsService({ db, posts, increment: fakeIncrement, now });
  const app = createApp({
    accounts: {}, posts, reports, media,
    profiles: createProfileService({ auth, db, verifyPassword: async () => {}, posts, reports, media }),
    requireAuth: createRequireAuth(auth),
  });
  server = app.listen(0);
  const base = `http://localhost:${server.address().port}`;
  call = async (method, path, body, token = 'token-for-uid1') => {
    const response = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, json: await response.json() };
  };
}

beforeEach(async () => {
  cloudinary = createFakeCloudinary();
  await start(cloudinary);
});
after(() => server?.close());

const ask = async (kind = 'image', token) => (await call('POST', '/media/uploads', { kind }, token)).json;
/** Asks for an upload and sends the file. */
async function upload(kind, file, token) {
  const asked = await ask(kind, token);
  cloudinary.receive(asked, file);
  return asked.id;
}
const share = (media, token) => call('POST', '/posts', { ...POST, media }, token);
const waiting = () => [...db.store.entries()].filter(([key]) => key.startsWith('mediaUploads/')).map(([, data]) => data);

describe('asking for an upload', () => {
  it('needs a sign-in and a known kind', async () => {
    assert.equal((await call('POST', '/media/uploads', { kind: 'image' }, null)).status, 401);
    assert.equal((await call('POST', '/media/uploads', { kind: 'pdf' })).status, 400);
  });

  it('gives a random name that says nothing about the person', async () => {
    const { id, fields } = await ask();
    assert.equal(fields.public_id, `safevoice/posts/${id}`);
    assert.doesNotMatch(fields.public_id, /uid1/);
  });

  it('stops after 20 files that were never shared', async () => {
    for (let i = 0; i < 20; i += 1) await ask();
    assert.equal((await call('POST', '/media/uploads', { kind: 'image' })).status, 429);
    assert.equal((await call('POST', '/media/uploads', { kind: 'image' }, PAUL)).status, 201);
  });

  it('deletes files left without a post for a day', async () => {
    await upload('image');
    clock += DAY + 1000;
    await ask();
    assert.equal(cloudinary.files.size, 0);
    assert.equal(waiting().length, 1);
  });

  it('says so when Cloudinary is not set up, and posts without files still work', async () => {
    await start(null);
    const result = await call('POST', '/media/uploads', { kind: 'image' });
    assert.equal(result.status, 503);
    assert.equal(result.json.error.code, 'MEDIA_OFF');
    assert.deepEqual((await call('POST', '/posts', POST)).json.media, []);
  });
});

describe('sharing files in a post', () => {
  it('shows them in the chosen order, with the size Cloudinary gave', async () => {
    const photo = await upload('image');
    const video = await upload('video', { url: 'https://res.cloudinary.com/demo/video/upload/v1/a.mp4', seconds: 12 });
    const { status, json } = await share([video, photo]);
    assert.equal(status, 201);
    assert.deepEqual(json.media.map(({ id }) => id), [video, photo]);
    assert.deepEqual([json.media[0].kind, json.media[0].seconds, json.media[1].width], ['video', 12, 1200]);
    assert.equal(json.media[0].publicId, undefined);
    assert.deepEqual((await call('GET', '/posts', null, PAUL)).json.posts[0].media, json.media);
    assert.equal(waiting().length, 0);
  });

  it('refuses more than 4 files, the same file twice, and anything that is not a list of ids', async () => {
    const id = await upload('image');
    for (const media of [['a', 'b', 'c', 'd', 'e'], [id, id], 'a', [{ url: 'https://x.test/a.jpg' }], ['../a']]) {
      const { status, json } = await share(media);
      assert.equal(status, 400);
      assert.ok(json.error.fields.media);
    }
  });

  it("refuses files that were not sent, belong to someone else, or are already in a post", async () => {
    assert.equal((await share([(await ask()).id])).status, 400);
    assert.equal((await share([await upload('image')], PAUL)).status, 400);
    const used = await upload('image');
    assert.equal((await share([used])).status, 201);
    assert.equal((await share([used])).status, 400);
  });
});

describe('editing and deleting', () => {
  it('keeps, adds and removes files, and deletes what was removed', async () => {
    const [first, second, third] = [await upload('image'), await upload('image'), await upload('image')];
    const { id } = (await share([first, second])).json;
    const edited = await call('PATCH', `/posts/${id}`, { media: [third, second] });
    assert.deepEqual(edited.json.media.map((file) => file.id), [third, second]);
    assert.deepEqual([...cloudinary.files.keys()], [second, third].map((file) => `safevoice/posts/${file}`));
  });

  it('leaves the files alone when only the text changes', async () => {
    const { id } = (await share([await upload('image')])).json;
    assert.equal((await call('PATCH', `/posts/${id}`, { title: 'Light repaired' })).json.media.length, 1);
    assert.equal(cloudinary.files.size, 1);
  });

  it('deletes the files with the post', async () => {
    const { id } = (await share([await upload('image')])).json;
    await call('DELETE', `/posts/${id}`);
    assert.equal(cloudinary.files.size, 0);
  });

  it('tries again later when Cloudinary does not answer', async () => {
    const { id } = (await share([await upload('image')])).json;
    cloudinary.down = true;
    assert.equal((await call('DELETE', `/posts/${id}`)).status, 200);
    assert.deepEqual(waiting().map(({ status, uid }) => [status, uid]), [['trash', null]]);
    cloudinary.down = false;
    await ask();
    assert.equal(cloudinary.files.size, 0);
    assert.deepEqual(waiting().map(({ status }) => status), ['pending']);
  });

  it('keeps the files of a reported post for the admins, until the account is deleted', async () => {
    const { id } = (await share([await upload('image')])).json;
    await call('POST', `/posts/${id}/reports`, { reason: 'graphic' }, PAUL);
    assert.deepEqual((await call('PATCH', `/posts/${id}`, { media: [] })).json.media, []);
    await call('DELETE', `/posts/${id}`);
    assert.equal(cloudinary.files.size, 1);
    assert.equal(db.store.get(`posts/${id}`).removedMedia.length, 1);
    await upload('image'); // never shared
    await call('POST', '/me/delete-account', { password: 'safe2026' });
    assert.equal(cloudinary.files.size, 0);
    assert.equal(waiting().length, 0);
  });
});

describe('the Cloudinary signature', () => {
  const service = createCloudinaryService({
    cloudName: 'demo', apiKey: '123', apiSecret: 'top-secret', now: () => new Date(1_700_000_000_000),
  });

  it('covers every field in alphabetical order, and never contains the secret', () => {
    const { url, fields } = service.signUpload({ kind: 'video', publicId: 'safevoice/posts/a' });
    const { api_key, signature, ...rest } = fields;
    const text = Object.entries(rest).sort(([a], [b]) => (a < b ? -1 : 1)).map((pair) => pair.join('=')).join('&');
    assert.equal(url, 'https://api.cloudinary.com/v1_1/demo/video/upload');
    assert.equal(api_key, '123');
    assert.equal(signature, createHash('sha256').update(`${text}top-secret`).digest('hex'));
    assert.match(rest.transformation, /du_30/);
    // Without it, Cloudinary keeps the GPS position in the stored photo.
    assert.match(service.signUpload({ kind: 'image', publicId: 'a' }).fields.transformation, /fl_force_strip/);
    assert.doesNotMatch(JSON.stringify(fields), /top-secret/);
  });

  it('makes a small picture for the feed, also for a video', () => {
    const base = 'https://res.cloudinary.com/demo';
    assert.equal(previewUrl({ kind: 'image', url: `${base}/image/upload/v1/a.jpg` }), `${base}/image/upload/c_limit,q_auto,w_800/v1/a.jpg`);
    assert.equal(previewUrl({ kind: 'video', url: `${base}/video/upload/v1/a.mp4` }), `${base}/video/upload/c_limit,f_jpg,q_auto,so_0,w_800/v1/a.jpg`);
  });
});
