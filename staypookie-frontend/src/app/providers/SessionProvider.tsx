import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { services, subscribeToData } from '@/services';
import type { SessionInfo } from '@/services';
import type { PasswordLoginInput } from '@/services/interfaces';
import type { Role, User } from '@/types/domain';

interface SessionApi {
  ready: boolean;
  /** The saved session could not be checked (offline, server down or busy). Only set before `ready`. */
  offline: boolean;
  retry: () => void;
  user: User | null;
  role: Role | null;
  info: SessionInfo | null;
  loginWithPassword: (i: PasswordLoginInput) => Promise<SessionInfo>;
  logout: () => Promise<void>;
}

const Ctx = createContext<SessionApi | null>(null);
export const roleHome = (role: Role) => (role === 'owner' ? '/owner/dashboard' : role === 'manager' ? '/manager/dashboard' : '/student/home');

export function SessionProvider({ children }: { children: ReactNode }) {
  const [info, setInfo] = useState<SessionInfo | null>(null);
  const [ready, setReady] = useState(false);
  const [offline, setOffline] = useState(false);

  const refresh = useCallback(async () => {
    setOffline(false);
    try {
      setInfo(await services.auth.getSession());
      setReady(true);
    } catch {
      // Not an answer about the session: whoever is signed in stays signed in.
      setOffline(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
    return subscribeToData(() => { void refresh(); });
  }, [refresh]);

  const api = useMemo<SessionApi>(() => ({
    ready, offline: offline && !ready, retry: () => { void refresh(); },
    info, user: info?.user ?? null, role: info?.user.role ?? null,
    loginWithPassword: async (i) => { const s = await services.auth.loginWithPassword(i); setInfo(s); return s; },
    logout: async () => { await services.auth.logout(); setInfo(null); },
  }), [ready, offline, info, refresh]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useSession(): SessionApi {
  const c = useContext(Ctx);
  if (!c) throw new Error('useSession must be used within SessionProvider');
  return c;
}
/** For pages inside guarded routes, where a user always exists. */
export function useCurrentUser(): User {
  const { user } = useSession();
  if (!user) throw new Error('No active session');
  return user;
}
