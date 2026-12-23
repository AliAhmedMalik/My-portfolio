import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, useGet, type Row } from './api';

export interface User {
  id: number; email: string; full_name: string; role: string; role_name: string; permissions: string[];
  must_change_password: boolean; email_notifications: boolean;
  entity: { id: number; name: string } | null; supplier: { id: number; name: string } | null;
}
interface Auth { user: User | null; ready: boolean; setUser: (u: User | null) => void; can: (p: string) => boolean; signOut: () => Promise<void>; ended: boolean }
const Context = createContext<Auth>(null!);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, change] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [ended, setEnded] = useState(false);
  const client = useQueryClient();
  const setUser = (u: User | null) => {
    client.clear(); // never show one person's data to the next
    setEnded(false);
    change(u);
  };
  useEffect(() => {
    api<User>('GET', '/auth/me').then(change, () => {}).finally(() => setReady(true));
    const end = () => { client.clear(); setEnded(true); change(null); };
    window.addEventListener('session-ended', end);
    return () => window.removeEventListener('session-ended', end);
  }, [client]);
  const signOut = async () => { await api('POST', '/auth/logout').catch(() => {}); setUser(null); };
  return (
    <Context.Provider value={{ user, ready, setUser, can: (p) => !!user?.permissions.includes(p), signOut, ended }}>{children}</Context.Provider>
  );
}
export const useAuth = () => useContext(Context);
export const useMeta = (): Row => useGet('/meta').data ?? { categories: [], provinces: {}, document_types: [], bands: [], flags: {} };
