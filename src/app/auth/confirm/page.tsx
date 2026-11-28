'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Building2, CheckCircle2, AlertCircle, Loader2, ArrowRight, Lock } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import type { EmailOtpType } from '@supabase/supabase-js';

// Capture initial hash at module evaluation before supabase-js detectSessionInUrl clears it
const INITIAL_HASH = typeof window !== 'undefined' ? window.location.hash : '';

function ConfirmAuthContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<'verifying' | 'recovery' | 'success' | 'error'>('verifying');
  const [message, setMessage] = useState('Verifying your email link...');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        try {
          sessionStorage.setItem('propensity_password_recovery', 'true');
        } catch {}
        setStatus('recovery');
        setMessage('Enter a new password for your Propensity investor account.');
      }
    });

    async function handleEmailVerification() {
      try {
        const queryType = searchParams.get('type');
        const currentHash = (typeof window !== 'undefined' ? window.location.hash : '') || INITIAL_HASH;
        let isRecovery =
          queryType === 'recovery' ||
          currentHash.includes('type=recovery') ||
          (typeof window !== 'undefined' &&
            sessionStorage.getItem('propensity_password_recovery') === 'true');

        // 1. Check URL hash first (Implicit grant: #access_token=...&refresh_token=...&type=... or #error=...)
        if (currentHash) {
          const hashParams = new URLSearchParams(currentHash.substring(1));
          const errorDesc = hashParams.get('error_description');
          const accessToken = hashParams.get('access_token');
          const refreshToken = hashParams.get('refresh_token');
          const hashType = hashParams.get('type');

          if (hashType === 'recovery') {
            isRecovery = true;
          }

          if (errorDesc) {
            setStatus('error');
            setMessage(decodeURIComponent(errorDesc.replace(/\+/g, ' ')));
            return;
          }

          if (accessToken && refreshToken) {
            const { error } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (error) {
              setStatus('error');
              setMessage(error.message);
              return;
            }
            localStorage.setItem('propensity_demo_mode', 'false');
            if (isRecovery) {
              setStatus('recovery');
              setMessage('Enter a new password for your Propensity investor account.');
              return;
            }
            setStatus('success');
            setMessage('Your email has been confirmed! Redirecting to your dashboard...');
            setTimeout(() => router.replace('/'), 1000);
            return;
          }
        }

        // 2. Check query params for token_hash & type (Supabase PKCE / Token Hash template)
        const tokenHash = searchParams.get('token_hash') || searchParams.get('token');
        const type = ((searchParams.get('type') as EmailOtpType) || 'signup') as EmailOtpType;
        const code = searchParams.get('code');
        const errorParam = searchParams.get('error_description') || searchParams.get('error');

        if (errorParam) {
          setStatus('error');
          setMessage(errorParam);
          return;
        }

        if (tokenHash) {
          const { error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type,
          });
          if (error) {
            setStatus('error');
            setMessage(error.message);
            return;
          }
          localStorage.setItem('propensity_demo_mode', 'false');
          if (isRecovery) {
            setStatus('recovery');
            setMessage('Enter a new password for your Propensity investor account.');
            return;
          }
          setStatus('success');
          setMessage('Your email has been confirmed! Redirecting to your dashboard...');
          setTimeout(() => router.replace('/'), 1000);
          return;
        }

        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            setStatus('error');
            setMessage(error.message);
            return;
          }
          localStorage.setItem('propensity_demo_mode', 'false');
          if (isRecovery) {
            setStatus('recovery');
            setMessage('Enter a new password for your Propensity investor account.');
            return;
          }
          setStatus('success');
          setMessage('Your account is verified! Redirecting to your dashboard...');
          setTimeout(() => router.replace('/'), 1000);
          return;
        }

        // 3. Check if a session already exists (e.g., redirected here after AuthProvider processed the token)
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session) {
          localStorage.setItem('propensity_demo_mode', 'false');
          if (isRecovery) {
            setStatus('recovery');
            setMessage('Enter a new password for your Propensity investor account.');
            return;
          }
          setStatus('success');
          setMessage('You are signed in! Redirecting to your dashboard...');
          setTimeout(() => router.replace('/'), 800);
          return;
        }

        setStatus('error');
        setMessage(
          'This verification or reset link is missing parameters or has already been used. Please sign in or request a new email link below.'
        );
      } catch (err: any) {
        setStatus('error');
        setMessage(err?.message || 'Failed to verify confirmation link.');
      }
    }

    handleEmailVerification();
    return () => {
      subscription.unsubscribe();
    };
  }, [router, searchParams]);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);

    if (newPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.');
      return;
    }

    setUpdatingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setPasswordError(error.message);
        setUpdatingPassword(false);
        return;
      }
      try {
        sessionStorage.removeItem('propensity_password_recovery');
      } catch {}
      localStorage.setItem('propensity_demo_mode', 'false');
      setStatus('success');
      setMessage('Your password has been updated! Redirecting to your dashboard...');
      setTimeout(() => router.replace('/'), 1200);
    } catch (err: any) {
      setPasswordError(err?.message || 'Failed to update password.');
      setUpdatingPassword(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-8 text-center space-y-6">
        <div className="inline-flex items-center gap-2.5">
          <div className="bg-blue-600 p-2.5 rounded-xl">
            <Building2 className="w-6 h-6 text-white" />
          </div>
          <span className="text-xl font-bold text-gray-900">Propensity</span>
        </div>

        {status === 'verifying' && (
          <div className="py-6 space-y-4">
            <Loader2 className="w-12 h-12 text-blue-600 animate-spin mx-auto" />
            <h1 className="text-xl font-bold text-gray-900">Verifying your link...</h1>
            <p className="text-sm text-gray-600">{message}</p>
          </div>
        )}

        {status === 'recovery' && (
          <div className="py-2 space-y-5 text-left">
            <div className="text-center space-y-1.5">
              <h1 className="text-2xl font-bold text-gray-900">Set Your New Password</h1>
              <p className="text-sm text-gray-600">{message}</p>
            </div>

            {passwordError && (
              <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-3 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <span>{passwordError}</span>
              </div>
            )}

            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  New Password (min. 6 characters)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Confirm New Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={updatingPassword}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-3 px-4 rounded-xl text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {updatingPassword ? 'Updating Password...' : 'Save New Password'}
                {!updatingPassword && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>
          </div>
        )}

        {status === 'success' && (
          <div className="py-6 space-y-4">
            <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h1 className="text-xl font-bold text-gray-900">Verified!</h1>
            <p className="text-sm text-gray-600">{message}</p>
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-4 rounded-xl text-sm transition-all"
            >
              Open Dashboard
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}

        {status === 'error' && (
          <div className="py-4 space-y-4">
            <div className="w-14 h-14 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
              <AlertCircle className="w-8 h-8" />
            </div>
            <h1 className="text-xl font-bold text-gray-900">Verification Link Issue</h1>
            <p className="text-sm text-gray-600 leading-relaxed">{message}</p>
            <div className="pt-2 space-y-2.5">
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-4 rounded-xl text-sm transition-all"
              >
                Go to Sign In / Resend Verification
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ConfirmAuthPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white">
          Verifying...
        </div>
      }
    >
      <ConfirmAuthContent />
    </Suspense>
  );
}
