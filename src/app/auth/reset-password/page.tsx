'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Building2, CheckCircle2, AlertCircle, Loader2, ArrowRight, Lock } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import type { EmailOtpType } from '@supabase/supabase-js';

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<'verifying' | 'form' | 'success' | 'error'>('verifying');
  const [message, setMessage] = useState('Preparing password reset...');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    async function initRecoverySession() {
      try {
        // 1. Check URL hash if present (#access_token=...&refresh_token=... or #error=...)
        if (typeof window !== 'undefined' && window.location.hash) {
          const hashParams = new URLSearchParams(window.location.hash.substring(1));
          const errorDesc = hashParams.get('error_description');
          const accessToken = hashParams.get('access_token');
          const refreshToken = hashParams.get('refresh_token');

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
            window.history.replaceState({}, document.title, window.location.pathname);
            setStatus('form');
            setMessage('Choose a new password for your Propensity investor account.');
            return;
          }
        }

        // 2. Check query params (?token_hash=... or ?code=...)
        const tokenHash = searchParams.get('token_hash') || searchParams.get('token');
        const type = ((searchParams.get('type') as EmailOtpType) || 'recovery') as EmailOtpType;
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
          setStatus('form');
          setMessage('Choose a new password for your Propensity investor account.');
          return;
        }

        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            setStatus('error');
            setMessage(error.message);
            return;
          }
          setStatus('form');
          setMessage('Choose a new password for your Propensity investor account.');
          return;
        }

        // 3. If detectSessionInUrl already established the session before useEffect ran, show the password form!
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (session) {
          setStatus('form');
          setMessage('Choose a new password for your Propensity investor account.');
          return;
        }

        setStatus('error');
        setMessage(
          'Your password reset link has expired or was already used. Please request a fresh password reset link from the Sign In page.'
        );
      } catch (err: any) {
        setStatus('error');
        setMessage(err?.message || 'Failed to verify password reset link.');
      }
    }

    initRecoverySession();
  }, [searchParams]);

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
      setStatus('success');
      setMessage('Your new password has been saved! Redirecting to your dashboard...');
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
            <h1 className="text-xl font-bold text-gray-900">Verifying Reset Link...</h1>
            <p className="text-sm text-gray-600">{message}</p>
          </div>
        )}

        {status === 'form' && (
          <div className="py-2 space-y-5 text-left">
            <div className="text-center space-y-1.5">
              <h1 className="text-2xl font-bold text-gray-900">Reset Your Password</h1>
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
                    placeholder="Enter new password"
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
                    placeholder="Re-enter new password"
                    className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={updatingPassword}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-3 px-4 rounded-xl text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {updatingPassword ? 'Saving New Password...' : 'Save New Password'}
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
            <h1 className="text-xl font-bold text-gray-900">Password Updated!</h1>
            <p className="text-sm text-gray-600">{message}</p>
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-4 rounded-xl text-sm transition-all"
            >
              Continue to Dashboard
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}

        {status === 'error' && (
          <div className="py-4 space-y-4">
            <div className="w-14 h-14 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
              <AlertCircle className="w-8 h-8" />
            </div>
            <h1 className="text-xl font-bold text-gray-900">Reset Link Issue</h1>
            <p className="text-sm text-gray-600 leading-relaxed">{message}</p>
            <div className="pt-2 space-y-2.5">
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-4 rounded-xl text-sm transition-all"
              >
                Back to Sign In
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white">
          Loading...
        </div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
