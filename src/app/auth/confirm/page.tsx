'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Building2, CheckCircle2, AlertCircle, Loader2, ArrowRight } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import type { EmailOtpType } from '@supabase/supabase-js';

function ConfirmAuthContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>('verifying');
  const [message, setMessage] = useState('Verifying your email confirmation link...');

  useEffect(() => {
    async function handleEmailVerification() {
      try {
        // 1. Check URL hash first (Implicit grant: #access_token=...&refresh_token=... or #error=...)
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
            localStorage.setItem('propensity_demo_mode', 'false');
            setStatus('success');
            setMessage('Your email has been confirmed! Redirecting to your dashboard...');
            setTimeout(() => router.replace('/'), 1000);
            return;
          }
        }

        // 2. Check query params for token_hash & type (Supabase PKCE / Token Hash template)
        const tokenHash = searchParams.get('token_hash') || searchParams.get('token');
        const type = (searchParams.get('type') as EmailOtpType) || 'signup';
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
          setStatus('success');
          setMessage('Your account is verified! Redirecting to your dashboard...');
          setTimeout(() => router.replace('/'), 1000);
          return;
        }

        // 3. Check if a session already exists
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          localStorage.setItem('propensity_demo_mode', 'false');
          setStatus('success');
          setMessage('You are signed in! Redirecting to your dashboard...');
          setTimeout(() => router.replace('/'), 800);
          return;
        }

        setStatus('error');
        setMessage('Confirmation link is missing verification parameters or has already been used. Please sign in below.');
      } catch (err: any) {
        setStatus('error');
        setMessage(err?.message || 'Failed to verify confirmation link.');
      }
    }

    handleEmailVerification();
  }, [router, searchParams]);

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
            <h1 className="text-xl font-bold text-gray-900">Confirming your account...</h1>
            <p className="text-sm text-gray-600">{message}</p>
          </div>
        )}

        {status === 'success' && (
          <div className="py-6 space-y-4">
            <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h1 className="text-xl font-bold text-gray-900">Account Verified!</h1>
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
