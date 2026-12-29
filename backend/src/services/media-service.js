/**
 * Photos and videos of posts. The files are in Cloudinary; Firestore only keeps where they are.
 * 1. The app asks for an upload (`requestUpload`), then sends the file straight to Cloudinary.
 * 2. It shares the post with the ids it received; `collect` checks each file really exists.
 *   mediaUploads/{id} = { uid, kind, publicId, status, createdAt }
 * status: 'pending' (not in a post yet) | 'trash' (must be deleted from Cloudinary, tried again until it works).
 */
import { randomUUID } from 'node:crypto';

import { HttpError } from '../errors.js';
import { validateNewUpload } from '../validation.js';

/** Files one person can have waiting for a post, so nobody can use up the free storage. */
const MAX_PENDING = 20;
/** An upload that is in no post after a day was abandoned: its file is deleted. */
const PENDING_MS = 24 * 3600_000;

/** @param deps.cloudinary services/cloudinary-service.js, or null when its keys are not in .env */
export function createMediaService({ db, cloudinary, now = () => new Date() }) {
  const uploads = db.collection('mediaUploads');

  async function requestUpload(uid, body) {
    const { kind } = validateNewUpload(body);
    if (!cloudinary) {
      throw new HttpError(503, 'MEDIA_OFF', "Photos and videos can't be added right now. You can share your post without them.");
    }
    await emptyTrash();

    const { docs } = await uploads.where('uid', '==', uid).limit(200).get();
    const pending = docs.filter((doc) => doc.data().status === 'pending');
    const abandoned = pending.filter((doc) => now() - toDate(doc.data().createdAt) > PENDING_MS);
    await Promise.all(abandoned.map(discard));
    if (pending.length - abandoned.length >= MAX_PENDING) {
      throw new HttpError(429, 'TOO_MANY_UPLOADS', 'You added many files today. Please try again tomorrow.');
    }

    const id = randomUUID();
    const publicId = `safevoice/posts/${id}`; // random: it tells nothing about the person
    await uploads.doc(id).set({ uid, kind, publicId, status: 'pending', createdAt: now() });
    return { id, ...cloudinary.signUpload({ kind, publicId }) };
  }

  /** The files behind these ids, ready to be saved in a post. They must be this person's own, and uploaded. */
  async function collect(uid, ids) {
    return Promise.all(
      ids.map(async (id) => {
        const upload = (await uploads.doc(id).get()).data();
        const mine = upload?.uid === uid && upload.status === 'pending';
        const file = mine && cloudinary ? await cloudinary.describe(upload) : null;
        if (!file) {
          const message = 'A photo or video was not received. Remove it and add it again.';
          throw new HttpError(400, 'VALIDATION', message, { fields: { media: message } });
        }
        return { id, kind: upload.kind, publicId: upload.publicId, ...file };
      }),
    );
  }

  /** The files are in a saved post now: they are not waiting any more. */
  async function release(ids) {
    await Promise.all(ids.map((id) => uploads.doc(id).delete()));
  }

  /** Deletes the files of a post. If Cloudinary doesn't answer, they are kept in the trash and tried again. */
  async function remove(files) {
    await Promise.all(files.map((file) => destroyOrTrash(file.id, file)));
  }

  /** Files this user uploaded without sharing them (used when an account is deleted). */
  async function removeAllFor(uid) {
    const { docs } = await uploads.where('uid', '==', uid).limit(200).get();
    await Promise.all(docs.map(discard));
  }

  /** Tries again to delete the files that Cloudinary could not delete before. */
  async function emptyTrash() {
    if (!cloudinary) return;
    const { docs } = await uploads.where('status', '==', 'trash').limit(10).get();
    await Promise.all(docs.map(discard));
  }

  const discard = (doc) => destroyOrTrash(doc.id, doc.data());

  async function destroyOrTrash(id, { kind, publicId }) {
    try {
      if (!cloudinary) throw new Error('The Cloudinary keys are missing in backend/.env');
      await cloudinary.destroy({ kind, publicId });
      await uploads.doc(id).delete();
    } catch (error) {
      console.error('[MEDIA_NOT_DELETED]', publicId, error.message);
      // No uid: the file no longer belongs to anyone.
      await uploads.doc(id).set({ uid: null, kind, publicId, status: 'trash', createdAt: now() });
    }
  }

  return { requestUpload, collect, release, remove, removeAllFor, emptyTrash };
}

function toDate(value) {
  return value.toDate ? value.toDate() : new Date(value);
}
