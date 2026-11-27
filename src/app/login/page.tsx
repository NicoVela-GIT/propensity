'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Building2,
  Mail,
  Lock,
  ArrowRight,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  TrendingUp,
  RefreshCw,
  KeyRound,
  Link2,
} from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/components/auth/AuthProvider';

export default function LoginPage() {
  const router = useRouter();
  const { enterDemoMode } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);

  // Manual link/token verification fallback if email link redirect fails
  const [showLinkVerifier, setShowLinkVerifier] = useState(false);
  const [pastedLinkOrCode, setPastedLinkOrCode] = useState('');
  const [verifyingLink, setVerifyingLink] = useState(false);

  useEffect(() => {
    // Pre-fill email if stored from signup
    const savedEmail = localStorage.getItem('propensity_user_email');
    if (savedEmail) {
      setEmail(savedEmail);
    }

    // Check if redirected here with an error in URL hash
    if (typeof window !== 'undefined' && window.location.hash) {
      const hashParams = new URLSearchParams(window.location.hash.substring(1));
      const errorDesc = hashParams.get('error_description');
      if (errorDesc) {
        setError(decodeURIComponent(errorDesc.replace(/\+/g, ' ')));
        setShowLinkVerifier(true);
      }
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setLoading(true);

    try {
      const cleanEmail = email.trim();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (signInError) {
        setError(signInError.message);
        if (
          signInError.message.toLowerCase().includes('confirm') ||
          signInError.message.toLowerCase().includes('verified')
        ) {
          setShowLinkVerifier(true);
        }
        setLoading(false);
        return;
      }

      if (data.user) {
        localStorage.setItem('propensity_demo_mode', 'false');
        localStorage.setItem('propensity_user_email', cleanEmail);
        if (data.user.user_metadata?.full_name) {
          localStorage.setItem('propensity_user_name', data.user.user_metadata.full_name);
        }
        if (data.user.user_metadata?.company) {
          localStorage.setItem('propensity_company', data.user.user_metadata.company);
        }
        router.push('/');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please try again.');
      setLoading(false);
    }
  };

  const getAuthRedirectUrl = (path = '/auth/confirm') => {
    if (typeof window !== 'undefined' && window.location.origin) {
      return `${window.location.origin}${path}`;
    }
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://propensity-henna.vercel.app';
    return `${siteUrl.replace(/\/$/, '')}${path}`;
  };

  const handleResendConfirmation = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Please enter your email address above first.');
      return;
    }
    setResending(true);
    setError(null);
    setInfoMessage(null);
    try {
      const { error: resendErr } = await supabase.auth.resend({
        type: 'signup',
        email: cleanEmail,
        options: {
          emailRedirectTo: getAuthRedirectUrl('/auth/confirm'),
        },
      });
      if (resendErr) {
        setError(resendErr.message);
      } else {
        setInfoMessage(
          `Confirmation email sent to ${cleanEmail} from Propensity (propensity@pdfsignme.com). If you don't see it within a minute, please check your Spam or Junk folder. Tip: If clicking the link doesn't redirect properly, you can also copy and paste the link below.`
        );
        setShowLinkVerifier(true);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to resend confirmation email.');
    } finally {
      setResending(false);
    }
  };

  const handleResetPassword = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Please enter your email address above first to reset your password.');
      return;
    }
    setResettingPassword(true);
    setError(null);
    setInfoMessage(null);
    try {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: getAuthRedirectUrl('/auth/confirm?type=recovery'),
      });
      if (resetErr) {
        setError(resetErr.message);
      } else {
        setInfoMessage(
          `Password reset email sent to ${cleanEmail} from Propensity (propensity@pdfsignme.com). If you don't see it within a minute, please check your Spam or Junk folder.`
        );
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to send password reset email.');
    } finally {
      setResettingPassword(false);
    }
  };

  const handleVerifyPastedLinkOrOtp = async () => {
    const raw = pastedLinkOrCode.trim();
    if (!raw) return;
    setVerifyingLink(true);
    setError(null);
    setInfoMessage(null);

    try {
      // Case 1: User pasted a full URL from the confirmation email
      if (raw.startsWith('http://') || raw.startsWith('https://')) {
        const parsed = new URL(raw);
        // Check hash params (#access_token=...)
        if (parsed.hash && parsed.hash.includes('access_token=')) {
          const hashParams = new URLSearchParams(parsed.hash.substring(1));
          const accessToken = hashParams.get('access_token');
          const refreshToken = hashParams.get('refresh_token');
          const hashType = hashParams.get('type');
          if (accessToken && refreshToken) {
            const { error: sessErr } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (sessErr) throw sessErr;
            localStorage.setItem('propensity_demo_mode', 'false');
            router.push(hashType === 'recovery' ? '/auth/confirm?type=recovery' : '/');
            return;
          }
        }

        // Check query params (?token=... or ?token_hash=... or ?code=...)
        const tokenHash = parsed.searchParams.get('token_hash') || parsed.searchParams.get('token');
        const type = (parsed.searchParams.get('type') as any) || 'signup';
        const code = parsed.searchParams.get('code');

        if (tokenHash) {
          const { error: otpErr } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type,
          });
          if (otpErr) throw otpErr;
          localStorage.setItem('propensity_demo_mode', 'false');
          router.push(type === 'recovery' ? '/auth/confirm?type=recovery' : '/');
          return;
        }

        if (code) {
          const { error: codeErr } = await supabase.auth.exchangeCodeForSession(code);
          if (codeErr) throw codeErr;
          localStorage.setItem('propensity_demo_mode', 'false');
          router.push(type === 'recovery' ? '/auth/confirm?type=recovery' : '/');
          return;
        }
      }

      // Case 2: User pasted a 6-digit OTP code or raw token_hash
      if (/^\d{6}$/.test(raw) && email.trim()) {
        const { error: otpErr } = await supabase.auth.verifyOtp({
          email: email.trim(),
          token: raw,
          type: 'signup',
        });
        if (otpErr) throw otpErr;
        localStorage.setItem('propensity_demo_mode', 'false');
        router.push('/');
        return;
      } else {
        const { error: hashErr } = await supabase.auth.verifyOtp({
          token_hash: raw,
          type: 'signup',
        });
        if (hashErr) throw hashErr;
        localStorage.setItem('propensity_demo_mode', 'false');
        router.push('/');
        return;
      }
    } catch (err: any) {
      setError(
        err?.message ||
          'Could not verify that link or code. The link may have already been used or expired—click "Resend Confirmation Email" below for a fresh one.'
      );
    } finally {
      setVerifyingLink(false);
    }
  };

  const handleBetaDemo = () => {
    enterDemoMode();
    router.push('/');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 flex flex-col lg:flex-row">
      {/* Left Hero / Value Prop Panel */}
      <div className="lg:w-1/2 p-8 sm:p-12 lg:p-16 flex flex-col justify-between text-white relative overflow-hidden">
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-blue-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <Link href="/" className="inline-flex items-center gap-3 group">
            <div className="bg-blue-600 p-2.5 rounded-xl shadow-lg shadow-blue-600/30 group-hover:scale-105 transition-transform">
              <Building2 className="w-6 h-6 text-white" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-white">Propensity</span>
              <span className="block text-xs text-blue-300">Real Estate Intelligence</span>
            </div>
          </Link>
        </div>

        <div className="relative z-10 my-12 lg:my-0 max-w-lg space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-500/15 border border-blue-400/30 text-blue-300 text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            Live FRED Mortgage Rates &amp; Automated Deal Alerts
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
            Institutional-grade clarity for your real estate portfolio.
          </h1>

          <p className="text-slate-300 text-base sm:text-lg leading-relaxed">
            Monitor equity velocity, multi-unit rent rolls, debt maturity timelines, and rate-driven refinance opportunities in one unified workspace.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
            <div className="bg-white/5 backdrop-blur-xs border border-white/10 rounded-xl p-4">
              <div className="flex items-center gap-2 text-emerald-400 font-semibold text-sm mb-1">
                <TrendingUp className="w-4 h-4" />
                Live Rate Arbitrage
              </div>
              <p className="text-xs text-slate-300">
                Real-time 30Y &amp; 15Y FRED mortgage benchmarks matched against your active debt stack.
              </p>
            </div>
            <div className="bg-white/5 backdrop-blur-xs border border-white/10 rounded-xl p-4">
              <div className="flex items-center gap-2 text-blue-400 font-semibold text-sm mb-1">
                <ShieldCheck className="w-4 h-4" />
                AI Portfolio Advisor
              </div>
              <p className="text-xs text-slate-300">
                Instant Cap Rate, Cash-on-Cash, DSCR, and 1031 exchange harvest recommendations.
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-400 flex items-center justify-between">
          <span>Propensity Real Estate Dashboard &bull; Beta Preview</span>
          <span>Powered by Supabase &amp; FRED</span>
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="lg:w-1/2 flex items-center justify-center p-6 sm:p-12 bg-white lg:rounded-l-3xl shadow-2xl">
        <div className="w-full max-w-md space-y-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">Welcome back</h2>
            <p className="text-sm text-gray-600 mt-1">
              Sign in to your investor account or launch the instant beta sandbox.
            </p>
          </div>

          {/* Instant Beta Tester Callout */}
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-700 bg-blue-100 px-2.5 py-0.5 rounded-full mb-1.5">
                  <Sparkles className="w-3 h-3" />
                  External Beta Tester?
                </span>
                <p className="text-xs text-gray-700 leading-relaxed">
                  Explore the 3-property sample portfolio without creating an account.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleBetaDemo}
              className="mt-3 w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm py-2.5 px-4 rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              Launch Instant Beta Demo
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-gray-200" />
            <span className="flex-shrink mx-4 text-xs uppercase text-gray-400 font-semibold">
              Or sign in with email
            </span>
            <div className="flex-grow border-t border-gray-200" />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm space-y-2.5">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <span className="font-semibold block">{error}</span>
                  {error.toLowerCase().includes('confirm') && (
                    <p className="text-xs text-red-600">
                      Your account exists in Supabase, but email confirmation hasn&apos;t completed yet. You can resend the confirmation email or paste the confirmation link below.
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleResendConfirmation}
                  disabled={resending}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-gray-50 border border-red-200 text-gray-800 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                  {resending ? 'Sending...' : 'Resend Confirmation Email'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowLinkVerifier(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  Paste Confirmation Link
                </button>
              </div>
            </div>
          )}

          {infoMessage && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl p-3.5 text-xs flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
              <span className="leading-relaxed">{infoMessage}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-5 h-5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-11 pr-4 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 text-sm"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-medium text-gray-700">
                  Password
                </label>
                <button
                  type="button"
                  onClick={handleResetPassword}
                  disabled={resettingPassword}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                >
                  {resettingPassword ? 'Sending reset...' : 'Forgot password?'}
                </button>
              </div>
              <div className="relative">
                <Lock className="w-5 h-5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-11 pr-4 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gray-900 hover:bg-gray-800 disabled:opacity-50 text-white font-semibold py-3 px-4 rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              {loading ? 'Signing in...' : 'Sign In'}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          {/* Manual Confirmation Link / Token Verifier */}
          <div className="border-t border-gray-100 pt-4">
            <button
              type="button"
              onClick={() => setShowLinkVerifier(!showLinkVerifier)}
              className="text-xs font-semibold text-gray-500 hover:text-gray-800 flex items-center gap-1.5 mx-auto cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              {showLinkVerifier
                ? 'Hide Confirmation Link Verifier'
                : 'Trouble with the "Confirm your sign up" email link? Click here'}
            </button>

            {showLinkVerifier && (
              <div className="mt-3 p-4 bg-gray-50 border border-gray-200 rounded-2xl space-y-3">
                <div className="text-xs text-gray-600 leading-relaxed space-y-1.5">
                  <p>
                    <strong>1. Check your Spam or Junk folder:</strong> Confirmation and password reset emails are sent from <strong>Propensity (propensity@pdfsignme.com)</strong>. If you don&apos;t see the email within a minute, check Spam/Junk or click below to resend it.
                  </p>
                  <p>
                    <strong>2. Link didn&apos;t redirect properly?</strong> Right-click the confirmation button in your email, choose <strong>Copy Link Address</strong>, and paste it below:
                  </p>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={pastedLinkOrCode}
                    onChange={(e) => setPastedLinkOrCode(e.target.value)}
                    placeholder="Paste confirmation URL or 6-digit code..."
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-xl text-xs text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    onClick={handleVerifyPastedLinkOrOtp}
                    disabled={verifyingLink || !pastedLinkOrCode.trim()}
                    className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold rounded-xl text-xs cursor-pointer shrink-0"
                  >
                    {verifyingLink ? 'Verifying...' : 'Verify'}
                  </button>
                </div>
                <div className="pt-1 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={handleResendConfirmation}
                    disabled={resending}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                    {resending ? 'Sending fresh email...' : 'Resend Confirmation Email'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <p className="text-center text-sm text-gray-600">
            Don&apos;t have an investor account?{' '}
            <Link href="/signup" className="font-semibold text-blue-600 hover:text-blue-700">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
