import { HttpError } from '../errors.js';

const clean = (value) => (typeof value === 'string' ? value.trim() : '');
const dateOf = (value) => value?.toDate ? value.toDate().toISOString() : new Date(value ?? 0).toISOString();

function postData(id, data) {
  return { id, authorUid: data.authorUid, authorName: data.authorName ?? 'Community member',
    city: data.city ?? '', neighbourhood: data.neighbourhood ?? '', description: data.description ?? '',
    status: data.status ?? 'published', reportCount: data.reportCount ?? 0, createdAt: dateOf(data.createdAt),
    updatedAt: dateOf(data.updatedAt ?? data.createdAt) };
}

export function createPostService({ db, now = () => new Date() }) {
  const posts = db.collection('posts');
  const users = db.collection('users');

  async function feed(uid) {
    const [postSnapshot, profileSnapshot, blockedByMe, blockedMe] = await Promise.all([
      posts.where('status', '==', 'published').limit(100).get(),
      users.doc(uid).get(),
      db.collection('blocks').where('blockerUid', '==', uid).limit(500).get(),
      db.collection('blocks').where('blockedUid', '==', uid).limit(500).get(),
    ]);
    const profile = profileSnapshot.data() ?? {};
    const blocked = new Set([...blockedByMe.docs, ...blockedMe.docs].map((doc) => doc.data().blockerUid === uid ? doc.data().blockedUid : doc.data().blockerUid));
    const items = postSnapshot.docs.map((doc) => postData(doc.id, doc.data()))
      .filter((post) => !blocked.has(post.authorUid))
      .sort((a, b) => Number(b.city === profile.city && b.neighbourhood === profile.neighbourhood) - Number(a.city === profile.city && a.neighbourhood === profile.neighbourhood) || b.createdAt.localeCompare(a.createdAt));
    return { posts: items };
  }

  async function create(uid, body) {
    const description = clean(body.description);
    if (description.length < 10 || description.length > 3000) throw new HttpError(400, 'VALIDATION', 'Write between 10 and 3,000 characters.');
    const profile = (await users.doc(uid).get()).data();
    if (!profile) throw new HttpError(404, 'PROFILE_NOT_FOUND', 'We could not find your profile.');
    const createdAt = now();
    const ref = await posts.add({ authorUid: uid, authorName: profile.fullName ?? 'Community member', city: profile.city ?? '',
      neighbourhood: profile.neighbourhood ?? '', description, status: 'published', reportCount: 0, createdAt, updatedAt: createdAt });
    return postData(ref.id, (await ref.get()).data());
  }

  async function report(uid, postId, body) {
    const reason = clean(body.reason);
    if (reason.length < 3 || reason.length > 500) throw new HttpError(400, 'VALIDATION', 'Add a short reason for this report.');
    const ref = posts.doc(postId);
    const doc = await ref.get();
    if (!doc.exists || doc.data().status !== 'published') throw new HttpError(404, 'POST_NOT_FOUND', 'This post is no longer available.');
    if (doc.data().authorUid === uid) throw new HttpError(400, 'CANNOT_REPORT_OWN_POST', 'You cannot report your own post.');
    const reportRef = ref.collection('reports').doc(uid);
    const prior = await reportRef.get();
    if (!prior.exists) {
      await reportRef.set({ reporterUid: uid, reason, createdAt: now() });
      await ref.update({ reportCount: (doc.data().reportCount ?? 0) + 1, moderationStatus: 'pending' });
    }
    return { reported: true };
  }

  async function listForModeration() {
    const snapshot = await posts.limit(200).get();
    const items = snapshot.docs.map((doc) => postData(doc.id, doc.data()))
      .filter((post) => (post.reportCount > 0 && post.moderationStatus !== 'reviewed') || post.status === 'removed')
      .sort((a, b) => b.reportCount - a.reportCount || b.createdAt.localeCompare(a.createdAt));
    return { posts: items };
  }

  async function moderate(postId, decision) {
    if (!['removed', 'published'].includes(decision)) throw new HttpError(400, 'VALIDATION', 'Choose a valid moderation action.');
    const ref = posts.doc(postId);
    const doc = await ref.get();
    if (!doc.exists) throw new HttpError(404, 'POST_NOT_FOUND', 'This post could not be found.');
    const previous = doc.data().status ?? 'published';
    const updatedAt = now();
    await ref.update({ status: decision, moderationStatus: decision === 'published' ? 'reviewed' : 'removed',
      reportCount: decision === 'published' ? 0 : doc.data().reportCount ?? 0, updatedAt });
    return { post: postData(postId, { ...doc.data(), status: decision,
      reportCount: decision === 'published' ? 0 : doc.data().reportCount ?? 0, updatedAt }), previous };
  }

  return { feed, create, report, listForModeration, moderate };
}
