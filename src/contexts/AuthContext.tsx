import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { formatAppError } from '../lib/errors';

interface AuthResult {
  error: string | null;
  needsEmailConfirmation?: boolean;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (email: string, password: string) => Promise<AuthResult>;
  signOut: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) {
          console.error('getSession error:', error);
        }
        setSession(data.session ?? null);
        setLoading(false);
      })
      .catch(() => {
        if (!mounted) return;
        setLoading(false);
      });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setLoading(false);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string): Promise<AuthResult> => {
    if (!supabase) {
      return { error: 'Chưa cấu hình Supabase trong .env.' };
    }
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) return { error: formatAppError(error) };
      return { error: null };
    } catch (err) {
      return { error: formatAppError(err, 'Đăng nhập thất bại.') };
    }
  };

  const signUp = async (email: string, password: string): Promise<AuthResult> => {
    if (!supabase) {
      return { error: 'Chưa cấu hình Supabase trong .env.' };
    }
    try {
      const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
      if (error) return { error: formatAppError(error) };
      return {
        error: null,
        needsEmailConfirmation: !data.session,
      };
    } catch (err) {
      return { error: formatAppError(err, 'Đăng ký thất bại.') };
    }
  };

  const signOut = async (): Promise<string | null> => {
    if (!supabase) return null;
    try {
      const { error } = await supabase.auth.signOut();
      return error ? formatAppError(error, 'Đăng xuất thất bại.') : null;
    } catch (err) {
      return formatAppError(err, 'Đăng xuất thất bại.');
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        session,
        loading,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth phải được dùng bên trong AuthProvider');
  }
  return ctx;
}
