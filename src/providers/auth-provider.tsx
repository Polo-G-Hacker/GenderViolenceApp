/**
 * Knows who is signed in and with which role, for the whole app.
 * The role comes from the ID token's custom claim, set by `npm run set-role` in the backend.
 */
import { onIdTokenChanged, type User } from 'firebase/auth';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { auth } from '@/lib/firebase';

export type Role = 'user' | 'admin';

type AuthState = {
  user: User | null;
  role: Role | null;
  /** True until Firebase has said whether someone is signed in. */
  loading: boolean;
};

const AuthContext = createContext<AuthState>({ user: null, role: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ user: null, role: null, loading: true });

  useEffect(() => {
    return onIdTokenChanged(auth, async (user) => {
      if (!user) {
        setState({ user: null, role: null, loading: false });
        return;
      }
      const token = await user.getIdTokenResult();
      setState({ user, role: token.claims.role === 'admin' ? 'admin' : 'user', loading: false });
    });
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
