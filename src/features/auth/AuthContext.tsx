import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, supabaseConfigured } from '@/lib/supabase';

type AuthValue = {
  configured: boolean;
  ready: boolean;
  session: Session | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
};
const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabaseConfigured);

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let current = true;

    const { data: { subscription } } = client.auth.onAuthStateChange((_event, next) => {
      if (current) setSession(next);
    });

    void client.auth.getSession().then(({ data, error }) => {
      if (!current) return;
      if (error) console.warn('Unable to restore session:', error.message);
      setSession(data.session);
    }).catch((error: unknown) => {
      console.warn('Unable to restore session:', error);
    }).finally(() => {
      if (current) setReady(true);
    });

    return () => { current = false; subscription.unsubscribe(); };
  }, []);

  const value = useMemo<AuthValue>(() => ({
    configured: supabaseConfigured,
    ready,
    session,
    signIn: async (email, password) => {
      if (!supabase) throw new Error('Supabase is not configured');
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    },
    signUp: async (email, password) => {
      if (!supabase) throw new Error('Supabase is not configured');
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) throw error;
      return data.session === null;
    },
    signOut: async () => {
      if (!supabase) return;
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    },
  }), [ready, session]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be inside AuthProvider');
  return value;
}
