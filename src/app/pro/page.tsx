'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  Check,
  X,
  ArrowRight,
  TrendingUp,
  FileSpreadsheet,
  Bot,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Crown,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/components/auth/AuthProvider';

export default function ProComingSoonPage() {
  const { user } = useAuth();
  const [email, setEmail] = useState('');
  const [selectedOffer, setSelectedOffer] = useState<'lifetime_149' | 'monthly_1450'>('lifetime_149');
  const [submitting, setSubmitting] = useState(false);
  const [joined, setJoined] = useState(false);

  useEffect(() => {
    if (user?.email) {
      setEmail(user.email);
    }
  }, [user]);

  const handleJoinWaitlist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes('@')) return;
    setSubmitting(true);

    try {
      await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          fullName: user?.user_metadata?.full_name || null,
          company: user?.user_metadata?.company || null,
          offerType: selectedOffer,
          source: 'pro_page_lifetime_offer',
          marketingOptIn: true,
          userId: user?.id || null,
        }),
      });
      setJoined(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-900 via-gray-900 to-blue-950 text-white p-4 sm:p-6 lg:p-10">
      <div className="max-w-5xl mx-auto space-y-12">
        {/* Top Back Nav */}
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="text-gray-400 hover:text-white flex items-center gap-2 text-sm transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </Link>
          <Badge className="bg-yellow-400 text-yellow-950 font-bold px-3 py-1">
            BETA UNLOCKED — ALL PRO FEATURES ACTIVE FOR TESTERS
          </Badge>
        </div>

        {/* Hero Section */}
        <div className="text-center space-y-4 max-w-3xl mx-auto animate-fade-in-up">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-300 text-xs font-semibold mb-2">
            <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" />
            Founding Investor Early Access
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
            Unlock Institutional-Grade Real Estate Intelligence
          </h1>
          <p className="text-gray-300 text-base sm:text-lg leading-relaxed">
            During our open beta period, all Propensity Pro tools are unlocked for testing. Reserve your Founding Member pricing below before public billing begins.
          </p>
        </div>

        {/* Waitlist & Founding Member Offer Capture Card */}
        <div className="bg-white/10 border border-white/15 backdrop-blur-md rounded-2xl p-6 sm:p-8 max-w-2xl mx-auto shadow-2xl animate-fade-in-up space-y-5">
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300 bg-amber-500/20 border border-amber-400/30 px-3 py-1 rounded-full mb-2">
              <Crown className="w-3.5 h-3.5" />
              Limited Founding Member Offer
            </span>
            <h3 className="text-xl sm:text-2xl font-bold">Claim Early Adopter Lifetime Perks</h3>
            <p className="text-xs sm:text-sm text-gray-300 mt-1">
              Lock in our Founding Investor pricing before Propensity Pro moves to $29/month ($290/year).
            </p>
          </div>

          {/* Offer Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setSelectedOffer('lifetime_149')}
              className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                selectedOffer === 'lifetime_149'
                  ? 'bg-blue-600/30 border-blue-400 ring-2 ring-blue-400/40'
                  : 'bg-black/30 border-white/15 hover:bg-black/40'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Best Value &bull; One-Time
                </span>
                <span className="text-xs bg-amber-400 text-gray-950 font-extrabold px-2 py-0.5 rounded">
                  LIFETIME
                </span>
              </div>
              <div className="text-2xl font-extrabold text-white">
                $149 <span className="text-xs font-normal text-gray-300">one-time payment</span>
              </div>
              <p className="text-xs text-gray-300 mt-1">
                Pay once, own Propensity Pro forever with all future updates included.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSelectedOffer('monthly_1450')}
              className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                selectedOffer === 'monthly_1450'
                  ? 'bg-blue-600/30 border-blue-400 ring-2 ring-blue-400/40'
                  : 'bg-black/30 border-white/15 hover:bg-black/40'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-300">
                  50% Off Forever
                </span>
                <span className="text-xs bg-blue-500/40 text-blue-200 font-bold px-2 py-0.5 rounded">
                  MONTHLY
                </span>
              </div>
              <div className="text-2xl font-extrabold text-white">
                $14.50 <span className="text-xs font-normal text-gray-300">/ month for life</span>
              </div>
              <p className="text-xs text-gray-300 mt-1">
                50% off the standard $29/mo Pro rate locked in for the life of your account.
              </p>
            </button>
          </div>

          {!joined ? (
            <form onSubmit={handleJoinWaitlist} className="flex flex-col sm:flex-row gap-3">
              <Input
                type="email"
                placeholder="Enter your investor email address"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                className="bg-black/40 border-white/20 text-white placeholder:text-gray-400 h-12 text-sm"
              />
              <Button
                type="submit"
                disabled={submitting}
                className="bg-blue-600 hover:bg-blue-500 text-white font-bold h-12 px-6 rounded-xl btn-press flex items-center justify-center gap-2 flex-shrink-0 cursor-pointer"
              >
                {submitting
                  ? 'Reserving...'
                  : selectedOffer === 'lifetime_149'
                  ? 'Reserve $149 Lifetime Deal'
                  : 'Reserve $14.50/mo Rate'}
                <ArrowRight className="w-4 h-4" />
              </Button>
            </form>
          ) : (
            <div className="p-4 bg-emerald-500/20 border border-emerald-400/40 rounded-xl text-emerald-200 text-sm font-medium flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-400 flex-shrink-0" />
              <div>
                <p className="font-bold">
                  Your {selectedOffer === 'lifetime_149' ? '$149 One-Time Lifetime Deal' : '$14.50/mo Founding Rate'} is reserved!
                </p>
                <p className="text-xs text-emerald-300">
                  We have saved <strong>{email}</strong> to our Founding Member list and will email your activation link when billing goes live.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Comparison Tier Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4">
          {/* Free Starter Tier */}
          <div className="bg-gray-800/60 border border-gray-700/80 rounded-2xl p-6 sm:p-8 space-y-6 flex flex-col justify-between">
            <div className="space-y-4">
              <div>
                <h3 className="text-xl font-bold text-white">Starter (Free)</h3>
                <p className="text-xs text-gray-400 mt-1">Core tracking for individual residential investors</p>
              </div>
              <div className="text-3xl font-extrabold text-white">
                $0 <span className="text-xs font-normal text-gray-400">/ forever</span>
              </div>
              <p className="text-xs text-gray-300">Great for monitoring your first 1–3 rental properties.</p>

              <div className="space-y-3 pt-4 border-t border-gray-700 text-sm">
                <div className="flex items-center gap-2.5 text-gray-300">
                  <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span>Up to 3 single-family / condo properties</span>
                </div>
                <div className="flex items-center gap-2.5 text-gray-300">
                  <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span>Monthly cash flow & equity calculations</span>
                </div>
                <div className="flex items-center gap-2.5 text-gray-300">
                  <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span>Weekly public FRED mortgage rates</span>
                </div>
                <div className="flex items-center gap-2.5 text-gray-400">
                  <X className="w-4 h-4 text-gray-500 flex-shrink-0" />
                  <span className="line-through">Multi-family & Small Commercial rent rolls</span>
                </div>
                <div className="flex items-center gap-2.5 text-gray-400">
                  <X className="w-4 h-4 text-gray-500 flex-shrink-0" />
                  <span className="line-through">Automated daily refinance & 1031 alerts</span>
                </div>
                <div className="flex items-center gap-2.5 text-gray-400">
                  <X className="w-4 h-4 text-gray-500 flex-shrink-0" />
                  <span className="line-through">AI Deal & Debt Advisor (BYOK / MCP)</span>
                </div>
              </div>
            </div>

            <Button
              variant="outline"
              disabled
              className="w-full border-gray-600 text-gray-300 bg-gray-800/40"
            >
              Included in Free Account
            </Button>
          </div>

          {/* Pro Tier Card */}
          <div className="bg-gradient-to-b from-blue-900/60 to-indigo-950/80 border-2 border-blue-500 rounded-2xl p-6 sm:p-8 space-y-6 flex flex-col justify-between relative shadow-xl">
            <div className="absolute -top-3.5 right-6 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-extrabold px-3 py-1 rounded-full uppercase tracking-wider shadow-md">
              Unlocked During Beta
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-xl font-bold text-white">Propensity Pro</h3>
                  <Badge className="bg-yellow-400 text-yellow-900 text-xs font-bold">PRO</Badge>
                </div>
                <p className="text-xs text-blue-200 mt-1">Unlimited scale & predictive portfolio optimization</p>
              </div>

              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-4xl font-extrabold text-white">$29</span>
                <span className="text-xs text-gray-300">/ month (or $290/year) &bull; </span>
                <span className="text-xs font-bold text-amber-300">$149 Lifetime Early Adopter</span>
              </div>
              <p className="text-xs text-blue-100">100% tax-deductible investment software expense.</p>

              <div className="space-y-3 pt-4 border-t border-blue-500/30 text-sm">
                <div className="flex items-center justify-between gap-2 text-white">
                  <div className="flex items-center gap-2.5">
                    <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                    <span><strong>Unlimited properties & multi-unit rent rolls</strong></span>
                  </div>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 flex-shrink-0">
                    Live Now
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-white">
                  <div className="flex items-center gap-2.5">
                    <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                    <span><strong>Automated Refinance Trigger Scanner</strong> (FRED sync)</span>
                  </div>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 flex-shrink-0">
                    Live Now
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-white">
                  <div className="flex items-center gap-2.5">
                    <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                    <span><strong>AI Investment Advisor</strong> (BYOK + MCP support)</span>
                  </div>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 flex-shrink-0">
                    Live Now
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-white">
                  <div className="flex items-center gap-2.5">
                    <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                    <span><strong>1031 Exchange & Equity Harvest Radar</strong></span>
                  </div>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 flex-shrink-0">
                    Live Now
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-white">
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-amber-300 flex-shrink-0" />
                    <span><strong>Bank-Ready Underwriting & PDF Pitchbook</strong></span>
                  </div>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/30 flex-shrink-0">
                    CSV Live / PDF Soon
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-white">
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-amber-300 flex-shrink-0" />
                    <span><strong>Multi-User Access</strong> (invite CPAs, partners, lenders)</span>
                  </div>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/30 flex-shrink-0">
                    Coming Soon
                  </span>
                </div>
              </div>
            </div>

            <Button
              onClick={() => {
                const inputEl = document.querySelector('input[type="email"]') as HTMLInputElement;
                inputEl?.focus();
              }}
              className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold h-11 rounded-xl btn-press shadow-md cursor-pointer"
            >
              Claim $149 Lifetime Deal Above
            </Button>
          </div>
        </div>

        {/* Feature Deep Dive Grid */}
        <div className="space-y-6 pt-8 border-t border-gray-800">
          <h2 className="text-2xl font-bold text-center">Engineered Specifically For Real Estate Wealth</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="bg-gray-800/40 p-5 rounded-xl border border-gray-700/60 space-y-2">
              <div className="p-2.5 bg-blue-500/20 text-blue-400 rounded-lg w-fit">
                <TrendingUp className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-base">Interest Rate Arbitrage</h4>
              <p className="text-xs text-gray-300 leading-relaxed">
                Never miss an interest rate drop. The automated engine compares your active loans against live Federal Reserve FRED 30Y & 15Y benchmarks.
              </p>
            </div>

            <div className="bg-gray-800/40 p-5 rounded-xl border border-gray-700/60 space-y-2">
              <div className="p-2.5 bg-purple-500/20 text-purple-400 rounded-lg w-fit">
                <Bot className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-base">AI & MCP Deal Advisory</h4>
              <p className="text-xs text-gray-300 leading-relaxed">
                Connect your personal Gemini, OpenAI, or Anthropic API key in Settings—or use the built-in deterministic financial advisor at zero cost.
              </p>
            </div>

            <div className="bg-gray-800/40 p-5 rounded-xl border border-gray-700/60 space-y-2">
              <div className="p-2.5 bg-emerald-500/20 text-emerald-400 rounded-lg w-fit">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-base">Lender Underwriting Packages</h4>
              <p className="text-xs text-gray-300 leading-relaxed">
                Export Schedule E cash flow tables to CSV today, with branded PDF Lender Pitchbooks and CPA Collaboration Portals arriving in Q2.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
