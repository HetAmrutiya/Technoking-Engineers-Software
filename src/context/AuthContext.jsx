import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { authService } from '../services/auth';
import { api, setAuditUser, getWorkingFY, setWorkingFY } from '../services/db';
import { makeCan } from '../modules/permissions';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [roles, setRoles] = useState([]);
  const [fy, setFyState] = useState(getWorkingFY());
  const setFy = (v) => { setWorkingFY(v); setFyState(v); };

  useEffect(() => authService.onChange((u) => { setUser(u); setReady(true); }), []);
  useEffect(() => { setAuditUser(user); }, [user]);

  // Role permissions are loaded live, so changes made in Admin → Roles apply immediately.
  useEffect(() => {
    if (!user) { setRoles([]); return undefined; }
    return api.subscribe('roles', setRoles);
  }, [user?.id]); // eslint-disable-line

  const can = useMemo(() => makeCan(user, roles), [user, roles]);

  const value = {
    user, ready, roles, can, fy, setFy,
    login: async (u, p, remember) => { const profile = await authService.login(u, p, remember); setUser(profile); return profile; },
    logout: async () => { await authService.logout(); setUser(null); },
    refresh: (patch) => setUser((u) => ({ ...u, ...patch })),
  };
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
