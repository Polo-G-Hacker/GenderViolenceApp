/**
 * Small in-memory stand-ins for Firebase Auth and Firestore, used only by tests.
 * They implement just the methods the services call.
 */

export function createFakeDb() {
  const store = new Map(); // "collection/id" -> data

  function doc(collection, id) {
    const key = `${collection}/${id}`;
    return {
      async get() {
        const data = store.get(key);
        return { exists: data !== undefined, data: () => (data ? { ...data } : undefined) };
      },
      async set(data) {
        store.set(key, { ...data });
      },
      async update(changes) {
        if (!store.has(key)) throw new Error(`No document ${key}`);
        store.set(key, { ...store.get(key), ...changes });
      },
      async delete() {
        store.delete(key);
      },
    };
  }

  function collection(name) {
    return {
      doc: (id) => doc(name, id),
      async add(data) {
        const id = `auto${store.size + 1}`;
        store.set(`${name}/${id}`, { ...data });
        return { id };
      },
      where(field, op, value) {
        return {
          limit: () => ({
            async get() {
              const matches = [...store.entries()].filter(
                ([key, data]) => key.startsWith(`${name}/`) && data[field] === value,
              );
              const docs = matches.map(([key, data]) => ({ id: key.split('/')[1], data: () => ({ ...data }) }));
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
