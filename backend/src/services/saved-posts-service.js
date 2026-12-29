/**
 * Posts a member saved to read again ("Saved" in the Profile tab):
 *   users/{uid}/savedPosts/{postId} = { savedAt }
 * Only the link is kept, so a post that was deleted, or whose author is blocked, disappears from the list.
 * Nobody else can see what someone saved, not even the author of the post.
 */
const MAX_SAVED = 200;

/** @param deps.posts the posts service: you can only save a post you can see */
export function createSavedPostsService({ db, posts, now = () => new Date() }) {
  const savedBy = (uid) => db.collection('users').doc(uid).collection('savedPosts');
  const latest = async (uid) => (await savedBy(uid).orderBy('savedAt', 'desc').limit(MAX_SAVED).get()).docs;

  async function save(uid, postId) {
    await posts.get(uid, postId); // 404 if it is gone, or if its author and I blocked each other
    const link = savedBy(uid).doc(postId);
    if (!(await link.get()).exists) await link.set({ savedAt: now() });
    return { saved: true };
  }

  async function unsave(uid, postId) {
    await savedBy(uid).doc(postId).delete();
    return { saved: false };
  }

  /** The posts themselves, last saved first. */
  async function list(uid) {
    return posts.listByIds(uid, await listIds(uid));
  }

  /** Only the ids, so the app can mark saved posts without loading them. */
  async function listIds(uid) {
    return (await latest(uid)).map((doc) => doc.id);
  }

  /** For "Download my data". */
  async function exportFor(uid) {
    return (await latest(uid)).map((doc) => {
      const { savedAt } = doc.data();
      return { postId: doc.id, savedAt: (savedAt.toDate ? savedAt.toDate() : new Date(savedAt)).toISOString() };
    });
  }

  /** Used when an account is deleted. */
  async function removeAllFor(uid) {
    for (;;) {
      const docs = await latest(uid);
      if (docs.length === 0) return;
      await Promise.all(docs.map((doc) => savedBy(uid).doc(doc.id).delete()));
    }
  }

  return { save, unsave, list, listIds, exportFor, removeAllFor };
}
