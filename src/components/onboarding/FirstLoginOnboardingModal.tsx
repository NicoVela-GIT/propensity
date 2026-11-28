'use client';

import { useState, useEffect } from 'react';
import {
  Building2,
  User,
  Sliders,
  Bell,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { supabase } from '@/lib/supabase/client';

export default function FirstLoginOnboardingModal() {
  const { user, isDemoMode, loading } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1: Investor Profile (no assumed defaults)
  const [fullName, setFullName] = useState('');
  const [company, setCompany] = useState('');
  const [strategy, setStrategy] = useState('');

  // Step 2: Portfolio Parameters (no assumed defaults)
  const [defaultMarket, setDefaultMarket] = useState('');
  const [refiThreshold, setRefiThreshold] = useState('');
  const [minEquityThreshold, setMinEquityThreshold] = useState('');
  const [currency, setCurrency] = useState('USD ($)');

  // Step 3: Alert Triggers
  const [emailDigest, setEmailDigest] = useState(true);
  const [refiAlerts, setRefiAlerts] = useState(true);
  const [leaseReminders, setLeaseReminders] = useState(true);
  const [debtMaturityWarnings, setDebtMaturityWarnings] = useState(true);

  useEffect(() => {
    if (loading || !user || isDemoMode) {
      setIsOpen(false);
      return;
    }

    const onboardedFlag = localStorage.getItem(`propensity_onboarded_${user.id}`);
    if (user.user_metadata?.onboarding_completed === true || onboardedFlag === 'true') {
      setIsOpen(false);
      return;
    }

    // Pre-fill only what the user actually typed during signup (never assumed defaults)
    const metaName = user.user_metadata?.full_name || '';
    const metaCompany =
      user.user_metadata?.company && user.user_metadata?.company !== 'Private Investor'
        ? user.user_metadata.company
        : '';
    const metaStrategy = user.user_metadata?.strategy || '';

    setFullName(metaName);
    setCompany(metaCompany);
    setStrategy(metaStrategy);

    // Check if user already has a saved user_settings row in Supabase
    async function checkExistingSettings() {
      if (!user) return;
      try {
        const { data } = await (supabase as any)
          .from('user_settings')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle();

        if (data) {
          if (data.default_market) setDefaultMarket(data.default_market);
          if (data.refi_spread_threshold !== null && data.refi_spread_threshold !== undefined) {
            setRefiThreshold(String(data.refi_spread_threshold));
          }
          if (data.min_equity_threshold !== null && data.min_equity_threshold !== undefined) {
            setMinEquityThreshold(String(data.min_equity_threshold));
          }
          if (data.currency) setCurrency(data.currency);
        }
      } catch {
        // Ignore if row does not exist yet
      }
      setIsOpen(true);
    }

    checkExistingSettings();
  }, [user, isDemoMode, loading]);

  if (!isOpen || !user) return null;

  const handleNextStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!fullName.trim()) {
      setError('Please enter your Full Name.');
      return;
    }
    if (!company.trim()) {
      setError('Please enter your Portfolio or Entity Name (or "Individual Investor").');
      return;
    }
    if (!strategy.trim()) {
      setError('Please select or enter your Primary Investment Strategy.');
      return;
    }
    setStep(2);
  };

  const handleNextStep2 = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!defaultMarket.trim()) {
      setError('Please enter your Primary Target Market (e.g., Grand Rapids, MI).');
      return;
    }
    const refiNum = Number(refiThreshold);
    if (!refiThreshold.trim() || isNaN(refiNum) || refiNum <= 0) {
      setError('Please enter a valid Refinance Rate Drop Trigger % (e.g., 0.75).');
      return;
    }
    const eqNum = Number(minEquityThreshold);
    if (!minEquityThreshold.trim() || isNaN(eqNum) || eqNum <= 0 || eqNum >= 100) {
      setError('Please enter a valid Minimum Equity Harvest Threshold % between 1 and 99 (e.g., 35).');
      return;
    }
    setStep(3);
  };

  const handleCompleteOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const cleanName = fullName.trim();
      const cleanCompany = company.trim();
      const cleanStrategy = strategy.trim();
      const cleanMarket = defaultMarket.trim();
      const cleanRefi = Number(refiThreshold);
      const cleanEquity = Number(minEquityThreshold);

      // 1. Save to localStorage for instant UI sync
      localStorage.setItem('propensity_user_name', cleanName);
      localStorage.setItem('propensity_company', cleanCompany);
      localStorage.setItem('propensity_user_email', user.email || '');
      localStorage.setItem(`propensity_onboarded_${user.id}`, 'true');

      // 2. Save profile & onboarding_completed flag to Supabase Auth user_metadata
      await supabase.auth.updateUser({
        data: {
          full_name: cleanName,
          company: cleanCompany,
          strategy: cleanStrategy,
          onboarding_completed: true,
        },
      });

      // 3. Upsert per-user Portfolio Parameters & Alert Triggers into Supabase user_settings
      await (supabase as any).from('user_settings').upsert(
        {
          user_id: user.id,
          theme: 'light',
          default_market: cleanMarket,
          refi_spread_threshold: cleanRefi,
          min_equity_threshold: cleanEquity,
          currency,
          notifications: {
            email_digest: emailDigest,
            refi_alerts: refiAlerts,
            lease_reminders: leaseReminders,
            debt_warnings: debtMaturityWarnings,
          },
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('propensity-settings-updated'));
      }

      setIsOpen(false);
    } catch (err: any) {
      setError(err?.message || 'Failed to save your setup preferences. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:hidden no-print">
      <div className="w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden my-8">
        {/* Top Progress Header */}
        <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 p-6 text-white">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="bg-blue-600 p-2 rounded-xl">
                <Building2 className="w-5 h-5 text-white" />
              </div>
              <div>
                <span className="text-base font-bold block leading-tight">Propensity</span>
                <span className="text-[11px] text-blue-300 block">First-Login Account Setup</span>
              </div>
            </div>
            <span className="text-xs font-bold uppercase tracking-wider bg-blue-500/20 border border-blue-400/30 text-blue-200 px-3 py-1 rounded-full">
              Step {step} of 3
            </span>
          </div>

          <h2 className="text-xl sm:text-2xl font-bold">
            {step === 1 && '1. Configure Your Investor Profile'}
            {step === 2 && '2. Set Your Portfolio Parameters'}
            {step === 3 && '3. Customize Your Alert Triggers'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            {step === 1 && 'Confirm your investor identity and primary portfolio strategy.'}
            {step === 2 && 'Define your target market and exact thresholds for refinance and equity harvest alerts.'}
            {step === 3 && 'Choose which automated intelligence notifications you want active for your portfolio.'}
          </p>

          {/* Progress Bar */}
          <div className="grid grid-cols-3 gap-2 mt-5">
            <div className={`h-1.5 rounded-full ${step >= 1 ? 'bg-blue-500' : 'bg-white/20'}`} />
            <div className={`h-1.5 rounded-full ${step >= 2 ? 'bg-blue-500' : 'bg-white/20'}`} />
            <div className={`h-1.5 rounded-full ${step >= 3 ? 'bg-blue-500' : 'bg-white/20'}`} />
          </div>
        </div>

        <div className="p-6 sm:p-8">
          {error && (
            <div className="mb-5 bg-red-50 border border-red-200 text-red-700 rounded-xl p-3.5 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: Investor Profile */}
          {step === 1 && (
            <form onSubmit={handleNextStep1} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-800 mb-1">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="First Last"
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-800 mb-1">
                  Portfolio / Entity Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Your Company Here (or Individual Investor)"
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-800 mb-1">
                  Primary Investment Strategy <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={strategy}
                  onChange={(e) => setStrategy(e.target.value)}
                  placeholder="Select below or type your strategy..."
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {[
                    'Value-Add & Long-Term Cash Flow',
                    'BRRRR & Equity Scaling',
                    'Multi-Family & Commercial Yield',
                    'Appreciation & 1031 Tax Deferral',
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setStrategy(preset)}
                      className={`text-xs px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                        strategy === preset
                          ? 'bg-blue-600 text-white border-blue-600 font-semibold'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 px-6 rounded-xl text-sm flex items-center gap-2 shadow-sm cursor-pointer"
                >
                  Next: Portfolio Parameters
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}

          {/* STEP 2: Portfolio Parameters */}
          {step === 2 && (
            <form onSubmit={handleNextStep2} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-800 mb-1">
                  Primary Target Market (City, State) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={defaultMarket}
                  onChange={(e) => setDefaultMarket(e.target.value)}
                  placeholder="e.g., Grand Rapids, MI or Austin, TX"
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-800 mb-1">
                    Refi Rate Drop Trigger (% Spread) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min="0.1"
                    max="5"
                    required
                    value={refiThreshold}
                    onChange={(e) => setRefiThreshold(e.target.value)}
                    placeholder="e.g., 0.75"
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <div className="flex gap-1.5 mt-1.5">
                    {['0.50', '0.75', '1.00'].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setRefiThreshold(val)}
                        className={`text-[11px] px-2 py-0.5 rounded border cursor-pointer ${
                          refiThreshold === val
                            ? 'bg-blue-600 text-white border-blue-600 font-semibold'
                            : 'bg-gray-50 text-gray-600 border-gray-200'
                        }`}
                      >
                        {val}%
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-800 mb-1">
                    Min. Equity Harvest Alert (%) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="5"
                    max="95"
                    required
                    value={minEquityThreshold}
                    onChange={(e) => setMinEquityThreshold(e.target.value)}
                    placeholder="e.g., 35"
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <div className="flex gap-1.5 mt-1.5">
                    {['30', '35', '45'].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setMinEquityThreshold(val)}
                        className={`text-[11px] px-2 py-0.5 rounded border cursor-pointer ${
                          minEquityThreshold === val
                            ? 'bg-blue-600 text-white border-blue-600 font-semibold'
                            : 'bg-gray-50 text-gray-600 border-gray-200'
                        }`}
                      >
                        {val}% Equity
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-800 mb-1">
                  Reporting Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="USD ($)">USD ($)</option>
                  <option value="CAD ($)">CAD ($)</option>
                  <option value="EUR (€)">EUR (€)</option>
                  <option value="GBP (£)">GBP (£)</option>
                </select>
              </div>

              <div className="pt-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-gray-600 hover:text-gray-900 font-semibold py-2.5 px-4 rounded-xl text-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </button>
                <button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 px-6 rounded-xl text-sm flex items-center gap-2 shadow-sm cursor-pointer"
                >
                  Next: Alert Triggers
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}

          {/* STEP 3: Alert Triggers */}
          {step === 3 && (
            <form onSubmit={handleCompleteOnboarding} className="space-y-4">
              <div className="divide-y divide-gray-100 border border-gray-200 rounded-2xl px-4">
                <label className="py-3.5 flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <span className="text-sm font-semibold text-gray-900 block">
                      Weekly Performance Email Digest
                    </span>
                    <span className="text-xs text-gray-500">
                      Summary of rent collected, loan amortization, and market rate changes
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={emailDigest}
                    onChange={(e) => setEmailDigest(e.target.checked)}
                    className="w-5 h-5 accent-blue-600 rounded cursor-pointer"
                  />
                </label>

                <label className="py-3.5 flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <span className="text-sm font-semibold text-gray-900 block">
                      High-Priority Refinance Notifications
                    </span>
                    <span className="text-xs text-gray-500">
                      Alert when FRED rates drop {refiThreshold || '0.75'}% below any active loan APR
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={refiAlerts}
                    onChange={(e) => setRefiAlerts(e.target.checked)}
                    className="w-5 h-5 accent-blue-600 rounded cursor-pointer"
                  />
                </label>

                <label className="py-3.5 flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <span className="text-sm font-semibold text-gray-900 block">
                      Lease Expiration 60-Day Notice
                    </span>
                    <span className="text-xs text-gray-500">
                      Advance warning to prepare tenant renewals or market rent increases
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={leaseReminders}
                    onChange={(e) => setLeaseReminders(e.target.checked)}
                    className="w-5 h-5 accent-blue-600 rounded cursor-pointer"
                  />
                </label>

                <label className="py-3.5 flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <span className="text-sm font-semibold text-gray-900 block">
                      Debt Maturity &amp; ARM Reset Warnings
                    </span>
                    <span className="text-xs text-gray-500">
                      Alerts 180 days prior to commercial balloon maturities or rate adjustments
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={debtMaturityWarnings}
                    onChange={(e) => setDebtMaturityWarnings(e.target.checked)}
                    className="w-5 h-5 accent-blue-600 rounded cursor-pointer"
                  />
                </label>
              </div>

              <div className="pt-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="text-gray-600 hover:text-gray-900 font-semibold py-2.5 px-4 rounded-xl text-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold py-2.5 px-6 rounded-xl text-sm flex items-center gap-2 shadow-sm cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {saving ? 'Saving Setup...' : 'Save & Launch Dashboard'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
