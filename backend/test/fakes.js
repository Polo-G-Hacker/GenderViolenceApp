/**
 * Small in-memory stand-ins for Firebase Auth and Firestore, used only by tests.
 * They implement just the methods the services call.
 */

/** Stands in for Firestore's FieldValue.increment(n). */
export const fakeIncrement = (by) => ({ fakeIncrement: by });

export function createFakeDb() {
  const store = new Map(); // "collection/id" -> data
  let nextId = 1;

  const parentOf = (key) => key.slice(0, key.lastIndexOf('/'));
  const idOf = (key) => key.slice(key.lastIndexOf('/') + 1);

  function doc(parent, id) {
    const key = `${parent}/${id}`;
    return {
      /** Subcollection, e.g. users/{uid}/notifications */
      collection: (name) => collection(`${key}/${name}`),
      async get() {
        const data = store.get(key);
        return { id, exists: data !== undefined, data: () => (data ? { ...data } : undefined) };
      },
      async set(data) {
        store.set(key, { ...data });
      },
      /** Like set(), but refuses to replace a document (Firestore error code 6). */
      async create(data) {
        if (store.has(key)) throw Object.assign(new Error(`${key} already exists`), { code: 6 });
        store.set(key, { ...data });
      },
      async update(changes) {
        if (!store.has(key)) throw new Error(`No document ${key}`);
        const before = store.get(key);
        const next = { ...before };
        for (const [path, value] of Object.entries(changes)) {
          // "unread.uid1" changes one key of the map `unread`, like Firestore
          const [field, inner] = path.split('.');
          const old = inner ? before[field]?.[inner] : before[field];
          const result = value?.fakeIncrement === undefined ? value : (old ?? 0) + value.fakeIncrement;
          next[field] = inner ? { ...next[field], [inner]: result } : result;
        }
        store.set(key, next);
      },
      async delete() {
        store.delete(key);
      },
    };
  }

  /** orderBy(...).startAfter(snapshot).limit(n).get(), like Firestore: ties are sorted by id. */
  function ordered(name, field, direction, { after, max = Infinity } = {}) {
    return {
      startAfter: (snapshot) => ordered(name, field, direction, { after: snapshot, max }),
      limit: (count) => ordered(name, field, direction, { after, max: count }),
      async get() {
        const sign = direction === 'desc' ? -1 : 1;
        const compare = (a, b) => sign * (a.data()[field] - b.data()[field] || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
        const docs = [...store.entries()]
          .filter(([key, data]) => parentOf(key) === name && data[field] !== undefined)
          .map(([key, data]) => ({ id: idOf(key), data: () => ({ ...data }) }))
          .sort(compare)
          .filter((entry) => !after || compare(entry, after) > 0)
          .slice(0, max);
        return { empty: docs.length === 0, size: docs.length, docs };
      },
    };
  }

  function collection(name) {
    return {
      doc: (id) => doc(name, id),
      async add(data) {
        const id = `auto${nextId++}`; // a counter, so an id is never reused after a delete
        store.set(`${name}/${id}`, { ...data });
        return { id };
      },
      orderBy: (field, direction = 'asc') => ordered(name, field, direction),
      where(field, op, value) {
        const fits = (stored) => (op === 'array-contains' ? !!stored?.includes(value) : stored === value);
        const find = () => [...store.entries()].filter(([key, data]) => parentOf(key) === name && fits(data[field]));
        return {
          count: () => ({ get: async () => ({ data: () => ({ count: find().length }) }) }),
          limit: () => ({
            async get() {
              const matches = find();
              const docs = matches.map(([key, data]) => ({ id: idOf(key), data: () => ({ ...data }) }));
              return { empty: docs.length === 0, size: docs.length, docs };
            },
          }),
        };
      },
    };
  }

  return { collection, store };
}

export function createFakeAuth() {
  const users = new Map(); // uid -> user
  let next = 1;
  const authError = (code) => Object.assign(new Error(code), { code });

  return {
    users,
    async createUser({ email, password, displayName, emailVerified }) {
      if ([...users.values()].some((user) => user.email === email)) throw authError('auth/email-already-exists');
      const user = { uid: `uid${next++}`, email, password, displayName, emailVerified, disabled: false };
      users.set(user.uid, user);
      return { ...user };
    },
    async getUser(uid) {
      const user = users.get(uid);
      if (!user) throw authError('auth/user-not-found');
      return { ...user };
    },
    /** Tests sign in with the fake token "token-for-<uid>". */
    async verifyIdToken(token) {
      const uid = token.startsWith('token-for-') ? token.slice('token-for-'.length) : null;
      const user = uid && users.get(uid);
      if (!user) throw authError('auth/argument-error');
      return { uid, role: user.customClaims?.role };
    },
    async createCustomToken(uid) {
      return `custom-token-for-${uid}`;
    },
    async setCustomUserClaims(uid, claims) {
      users.set(uid, { ...users.get(uid), customClaims: claims });
    },
    async getUserByEmail(email) {
      const user = [...users.values()].find((u) => u.email === email);
      if (!user) throw authError('auth/user-not-found');
      return { ...user };
    },
    async updateUser(uid, changes) {
      users.set(uid, { ...users.get(uid), ...changes });
    },
    async revokeRefreshTokens(uid) {
      users.set(uid, { ...users.get(uid), sessionsRevokedAt: Date.now() });
    },
    async deleteUser(uid) {
      users.delete(uid);
    },
  };
}

/** Stands in for services/cloudinary-service.js. `files`: publicId -> what is stored; `down`: it doesn't answer. */
export function createFakeCloudinary() {
  const files = new Map();
  const fake = {
    files,
    down: false,
    signUpload: ({ kind, publicId }) => ({ url: `https://cloudinary.test/${kind}`, fields: { public_id: publicId } }),
    /** What the phone does between "ask for an upload" and "share the post". */
    receive(upload, file = {}) {
      const publicId = upload.fields.public_id;
      files.set(publicId, {
        url: `https://res.cloudinary.com/demo/image/upload/v1/${publicId}.jpg`, width: 1200, height: 900, seconds: null, ...file,
      });
    },
    async describe({ publicId }) {
      return files.get(publicId) ?? null;
    },
    async destroy({ publicId }) {
      if (fake.down) throw new Error('Cloudinary is down');
      files.delete(publicId);
    },
  };
  return fake;
}
