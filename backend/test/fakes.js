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
      where(field, op, value) {
        return {
          limit: () => ({
            async get() {
              const matches = [...store.entries()].filter(
                ([key, data]) => key.startsWith(`${name}/`) && data[field] === value,
              );
              return { empty: matches.length === 0, size: matches.length };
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
      const user = { uid: `uid${next++}`, email, password, displayName, emailVerified };
      users.set(user.uid, user);
      return { ...user };
    },
    async getUserByEmail(email) {
      const user = [...users.values()].find((u) => u.email === email);
      if (!user) throw authError('auth/user-not-found');
      return { ...user };
    },
    async updateUser(uid, changes) {
      users.set(uid, { ...users.get(uid), ...changes });
    },
    async deleteUser(uid) {
      users.delete(uid);
    },
  };
}
