'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Building2,
  Mail,
  Lock,
  User,
  Briefcase,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/components/auth/AuthProvider';

export default function SignupPage() {
  const router = useRouter();
  const { enterDemoMode } = useAuth();
  const [fullName, setFullName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [marketingOptIn, setMarketingOptIn] = useState(true);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [awaitingVerification, setAwaitingVerification] = useState(false);

  const getAuthRedirectUrl = (path = '/auth/confirm') => {
    if (typeof window !== 'undefined' && window.location.origin) {
      return `${window.location.origin}${path}`;
    }
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://propensity-henna.vercel.app';
    return `${siteUrl.replace(/\/$/, '')}${path}`;
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const cleanEmail = email.trim();
      const cleanName = fullName.trim();
      const cleanCompany = company.trim() || 'Private Investor';

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: getAuthRedirectUrl('/auth/confirm'),
          data: {
            full_name: cleanName,
            company: cleanCompany,
            marketing_opt_in: marketingOptIn,
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        setLoading(false);
        return;
      }

      if (cleanName) {
        localStorage.setItem('propensity_user_name', cleanName);
      }
      if (cleanCompany) {
        localStorage.setItem('propensity_company', cleanCompany);
      }
      localStorage.setItem('propensity_user_email', cleanEmail);

      // Record signup contact for email marketing & welcome sequence
      fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          fullName: cleanName,
          company: cleanCompany,
          source: 'signup',
          offerType: 'free_account_signup',
          marketingOptIn,
          userId: data.user?.id || null,
        }),
      }).catch(() => {});

      if (data.session) {
        router.push('/');
      } else {
        setAwaitingVerification(true);
        setLoading(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (!email.trim()) return;
    setResending(true);
    setResendSuccess(false);
    try {
      await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: {
          emailRedirectTo: getAuthRedirectUrl('/auth/confirm'),
        },
      });
      setResendSuccess(true);
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 flex items-center justify-center p-6">
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl p-8 sm:p-10 space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="bg-blue-600 p-2 rounded-xl">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <span className="text-lg font-bold text-gray-900">Propensity</span>
          </Link>
          <span className="text-xs font-semibold text-blue-700 bg-blue-50 px-3 py-1 rounded-full">
            Investor Registration
          </span>
        </div>

        {awaitingVerification ? (
          <div className="py-4 space-y-5 text-center">
            <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-bold text-gray-900">Check your inbox to verify your email</h2>
              <p className="text-sm text-gray-600 leading-relaxed">
                We sent a confirmation link to <strong className="text-gray-900">{email}</strong> from <strong className="text-gray-900">Propensity (propensity@pdfsignme.com)</strong>. Click the link in that email to activate your investor workspace.
              </p>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-left space-y-1.5">
              <p className="text-xs font-bold text-amber-900">
                Important: Check your Spam or Junk folder
              </p>
              <p className="text-xs text-amber-800 leading-relaxed">
                If you don&apos;t see the email from <strong>propensity@pdfsignme.com</strong> in your primary inbox within a minute, please check your <strong>Spam or Junk folder</strong> and mark it as &ldquo;Not Spam&rdquo; so future refinance and portfolio alerts reach you.
              </p>
            </div>

            {resendSuccess && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-3 text-xs font-medium">
                Fresh confirmation email sent to <strong>{email}</strong> from <strong>propensity@pdfsignme.com</strong>. Remember to check your Spam or Junk folder!
              </div>
            )}

            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 space-y-3 text-left">
              <p className="text-xs text-gray-600">
                Still haven&apos;t received it? Request a fresh confirmation link or proceed to Sign In:
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={handleResendConfirmation}
                  disabled={resending}
                  className="flex-1 bg-white hover:bg-gray-100 border border-gray-300 text-gray-800 font-semibold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                  {resending ? 'Sending...' : resendSuccess ? 'Confirmation Email Resent!' : 'Resend Confirmation Email'}
                </button>
                <Link
                  href="/login"
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all"
                >
                  Proceed to Sign In
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
                Create your investor account
              </h1>
              <p className="text-sm text-gray-600 mt-1">
                Track properties, multi-unit rent rolls, and automated refinance alerts.
              </p>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-3.5 text-sm flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSignup} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="First Last"
                      className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Entity / Company (Optional)
                  </label>
                  <div className="relative">
                    <Briefcase className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder="Your Company Here"
                      className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 text-sm"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Password (min. 6 characters)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 text-sm"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={marketingOptIn}
                  onChange={(e) => setMarketingOptIn(e.target.checked)}
                  className="mt-0.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-xs text-gray-600 leading-relaxed">
                  Send me weekly FRED mortgage rate digests, refinance alerts, and Propensity product updates.
                </span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-3 px-4 rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                {loading ? 'Creating Account...' : 'Create Investor Account'}
                {!loading && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>
          </>
        )}

        <div className="pt-2 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-sm">
          <span className="text-gray-600">
            Already have an account?{' '}
            <Link href="/login" className="font-semibold text-blue-600 hover:text-blue-700">
              Sign in
            </Link>
          </span>
          <button
            type="button"
            onClick={() => {
              enterDemoMode();
              router.push('/');
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Or try Instant Beta Demo
          </button>
        </div>
      </div>
    </div>
  );
}
