'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import type { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase/client';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isDemoMode: boolean;
  loading: boolean;
  displayName: string;
  displayEmail: string;
  enterDemoMode: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const DEMO_SESSION_KEY = 'propensity_demo_session';
const LEGACY_DEMO_STORAGE_KEY = 'propensity_demo_mode';
const INITIAL_WINDOW_HASH = typeof window !== 'undefined' ? window.location.hash : '';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  // Default to false so opening the app URL lands on /login unless signed in or demo is explicitly launched
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // Clear legacy persistent localStorage key that forced new visitors into demo mode
    try {
      localStorage.removeItem(LEGACY_DEMO_STORAGE_KEY);
      const sessionDemo = sessionStorage.getItem(DEMO_SESSION_KEY);
      setIsDemoMode(sessionDemo === 'true');
      if (INITIAL_WINDOW_HASH.includes('type=recovery')) {
        sessionStorage.setItem('propensity_password_recovery', 'true');
      }
    } catch {
      setIsDemoMode(false);
    }

    async function initAuth() {
      try {
        // Handle email confirmation / magic link redirects landing on any route (e.g., /)
        if (typeof window !== 'undefined') {
          const url = new URL(window.location.href);
          const tokenHash = url.searchParams.get('token_hash') || url.searchParams.get('token');
          const type = (url.searchParams.get('type') as any) || 'signup';
          const code = url.searchParams.get('code');

          if (window.location.hash && window.location.hash.includes('access_token=')) {
            const hashParams = new URLSearchParams(window.location.hash.substring(1));
            const accessToken = hashParams.get('access_token');
            const refreshToken = hashParams.get('refresh_token');
            const hashType = hashParams.get('type');
            if (accessToken && refreshToken) {
              await supabase.auth.setSession({
                access_token: accessToken,
                refresh_token: refreshToken,
              });
              window.history.replaceState({}, document.title, window.location.pathname);
              if (hashType === 'recovery' && !window.location.pathname.startsWith('/auth/')) {
                router.replace('/auth/confirm?type=recovery');
              }
            }
          } else if (tokenHash && !window.location.pathname.startsWith('/auth/')) {
            await supabase.auth.verifyOtp({
              token_hash: tokenHash,
              type,
            });
            window.history.replaceState({}, document.title, window.location.pathname);
            if (type === 'recovery') {
              router.replace('/auth/confirm?type=recovery');
            }
          } else if (code && !window.location.pathname.startsWith('/auth/')) {
            await supabase.auth.exchangeCodeForSession(code);
            window.history.replaceState({}, document.title, window.location.pathname);
            if (type === 'recovery') {
              router.replace('/auth/confirm?type=recovery');
            }
          }
        }

        const {
          data: { session: activeSession },
        } = await supabase.auth.getSession();

        setSession(activeSession);
        setUser(activeSession?.user ?? null);
        if (activeSession?.user) {
          setIsDemoMode(false);
          try {
            sessionStorage.removeItem(DEMO_SESSION_KEY);
          } catch {}
        }
      } catch {
        // Ignore session init errors
      } finally {
        setLoading(false);
      }
    }

    initAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, newSession) => {
      setSession(newSession);
      setUser(newSession?.user ?? null);
      if (newSession?.user) {
        setIsDemoMode(false);
        try {
          sessionStorage.removeItem(DEMO_SESSION_KEY);
        } catch {}
      }
      if (event === 'PASSWORD_RECOVERY') {
        try {
          sessionStorage.setItem('propensity_password_recovery', 'true');
        } catch {}
        router.replace('/auth/reset-password');
      }
      setLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [router]);

  // Redirect to /login if not authenticated and not in demo mode
  useEffect(() => {
    if (loading) return;
    const isAuthRoute =
      pathname === '/login' ||
      pathname === '/signup' ||
      pathname?.startsWith('/auth/');
    if (!user && !isDemoMode && !isAuthRoute) {
      router.replace('/login');
    }
  }, [user, isDemoMode, loading, pathname, router]);

  const enterDemoMode = () => {
    setIsDemoMode(true);
    try {
      sessionStorage.setItem(DEMO_SESSION_KEY, 'true');
    } catch {}
    router.push('/');
  };

  const signOut = async () => {
    try {
      await supabase.auth.signOut();
    } catch (e) {
      console.warn('Error signing out of Supabase:', e);
    }
    setUser(null);
    setSession(null);
    setIsDemoMode(false);
    try {
      sessionStorage.removeItem(DEMO_SESSION_KEY);
      localStorage.removeItem(LEGACY_DEMO_STORAGE_KEY);
    } catch {}
    router.push('/login');
  };

  const displayName =
    user?.user_metadata?.full_name ||
    (user && typeof window !== 'undefined' ? localStorage.getItem('propensity_user_name') : null) ||
    (user?.email ? user.email.split('@')[0] : 'Beta Tester (Demo)');

  const displayEmail = user?.email || 'demo@propensity.io';

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isDemoMode,
        loading,
        displayName,
        displayEmail,
        enterDemoMode,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
