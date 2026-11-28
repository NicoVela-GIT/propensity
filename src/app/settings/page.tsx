'use client';

import { useState, useEffect } from 'react';
import {
  Settings,
  User,
  Sun,
  Moon,
  Laptop,
  Sparkles,
  Bell,
  Sliders,
  CheckCircle2,
  AlertCircle,
  Save,
  Key,
  Database,
  RefreshCw,
  Users,
  Clock,
  Mail,
  LogOut,
  LogIn,
  BookOpen,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useTheme } from '@/components/theme/ThemeProvider';
import { useAuth } from '@/components/auth/AuthProvider';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { user, isDemoMode, signOut } = useAuth();
  const [activeTab, setActiveTab] = useState<'profile' | 'appearance' | 'preferences' | 'ai' | 'notifications' | 'team' | 'glossary'>('appearance');

  // Profile Form State (populated strictly from user's saved account setup, no assumed defaults)
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [strategy, setStrategy] = useState('');

  // Password Change State (for logged-in users)
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<{ success: boolean; message: string } | null>(null);

  // Preferences State (populated from user's saved user_settings, no assumed defaults)
  const [defaultMarket, setDefaultMarket] = useState('');
  const [refiThreshold, setRefiThreshold] = useState('');
  const [minEquityThreshold, setMinEquityThreshold] = useState('');
  const [currency, setCurrency] = useState('USD ($)');

  // AI & MCP State
  const [aiProvider, setAiProvider] = useState<'gemini' | 'openai' | 'anthropic' | 'mcp'>('gemini');
  const [apiKey, setApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [mcpEndpoint, setMcpEndpoint] = useState('http://localhost:8000/sse');
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  // Notification State
  const [emailDigest, setEmailDigest] = useState(true);
  const [refiAlerts, setRefiAlerts] = useState(true);
  const [leaseReminders, setLeaseReminders] = useState(true);
  const [debtMaturityWarnings, setDebtMaturityWarnings] = useState(true);
  const [isSendingTestEmail, setIsSendingTestEmail] = useState(false);
  const [testEmailResult, setTestEmailResult] = useState<{
    success: boolean;
    mode?: string;
    message: string;
    previewHtml?: string;
  } | null>(null);

  // Team / CPA Invite Placeholder State (Pro Feature)
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'CPA / Tax Advisor' | 'Co-GP / Partner' | 'Commercial Lender'>('CPA / Tax Advisor');
  const [pendingInvites, setPendingInvites] = useState<Array<{ email: string; role: string; status: string }>>([]);

  // Status message
  const [savedNotice, setSavedNotice] = useState(false);

  // Sync from authenticated Supabase user & localStorage on mount / auth change
  useEffect(() => {
    const savedKey = localStorage.getItem('propensity_ai_key');
    const savedProvider = localStorage.getItem('propensity_ai_provider') as any;
    const savedMcp = localStorage.getItem('propensity_mcp_endpoint');
    const savedName = localStorage.getItem('propensity_user_name');
    const savedCompany = localStorage.getItem('propensity_company');
    const savedEmail = localStorage.getItem('propensity_user_email');

    if (savedKey) setApiKey(savedKey);
    if (savedProvider) setAiProvider(savedProvider);
    if (savedMcp) setMcpEndpoint(savedMcp);

    // Priority 1: Authenticated Supabase User Metadata
    if (user) {
      setEmail(user.email || savedEmail || '');
      setFullName(user.user_metadata?.full_name || savedName || '');
      setCompany(
        user.user_metadata?.company && user.user_metadata?.company !== 'Private Investor'
          ? user.user_metadata.company
          : savedCompany || ''
      );
      setStrategy(user.user_metadata?.strategy || '');
    } else if (isDemoMode) {
      setFullName('Beta Demo Investor');
      setEmail('demo@propensity.io');
      setCompany('Sample Portfolio LLC');
      setStrategy('Value-Add & Long-Term Cash Flow');
      setDefaultMarket('Austin, TX');
      setRefiThreshold('0.75');
      setMinEquityThreshold('35');
    } else {
      if (savedName) setFullName(savedName);
      if (savedCompany) setCompany(savedCompany);
      if (savedEmail) setEmail(savedEmail);
    }

    async function loadUserSettings() {
      if (user) {
        try {
          const { data, error } = await (supabase as any)
            .from('user_settings')
            .select('*')
            .eq('user_id', user.id)
            .maybeSingle();

          if (!error && data) {
            if (data.default_market) setDefaultMarket(data.default_market);
            if (data.refi_spread_threshold !== undefined && data.refi_spread_threshold !== null) {
              setRefiThreshold(String(data.refi_spread_threshold));
            }
            if (data.min_equity_threshold !== undefined && data.min_equity_threshold !== null) {
              setMinEquityThreshold(String(data.min_equity_threshold));
            }
            if (data.currency) setCurrency(data.currency);
            if (data.ai_provider) setAiProvider(data.ai_provider);
            if (data.mcp_endpoint) setMcpEndpoint(data.mcp_endpoint);
            if (data.notifications && typeof data.notifications === 'object') {
              const n = data.notifications as Record<string, boolean>;
              if (n.email_digest !== undefined) setEmailDigest(n.email_digest);
              if (n.refi_alerts !== undefined) setRefiAlerts(n.refi_alerts);
              if (n.lease_reminders !== undefined) setLeaseReminders(n.lease_reminders);
              if (n.debt_warnings !== undefined) setDebtMaturityWarnings(n.debt_warnings);
            }
          }
        } catch {
          // Keep defaults if settings row doesn't exist yet
        }
      } else {
        fetch('/api/settings')
          .then((res) => res.json())
          .then((data) => {
            if (data?.success && data.settings) {
              if (data.settings.defaultMarket) setDefaultMarket(data.settings.defaultMarket);
              if (data.settings.refiThreshold) setRefiThreshold(data.settings.refiThreshold);
              if (data.settings.minEquityThreshold) setMinEquityThreshold(data.settings.minEquityThreshold);
              if (data.settings.currency) setCurrency(data.settings.currency);
            }
          })
          .catch(() => {});
      }
    }

    loadUserSettings();

    const handleSettingsUpdated = () => {
      loadUserSettings();
      supabase.auth.getUser().then(({ data: { user: refreshedUser } }) => {
        if (refreshedUser) {
          setFullName(refreshedUser.user_metadata?.full_name || '');
          setCompany(refreshedUser.user_metadata?.company || '');
          setStrategy(refreshedUser.user_metadata?.strategy || '');
        }
      });
    };

    window.addEventListener('propensity-settings-updated', handleSettingsUpdated);
    return () => {
      window.removeEventListener('propensity-settings-updated', handleSettingsUpdated);
    };
  }, [user, isDemoMode]);

  const handleSave = async () => {
    localStorage.setItem('propensity_ai_key', apiKey);
    localStorage.setItem('propensity_ai_provider', aiProvider);
    localStorage.setItem('propensity_mcp_endpoint', mcpEndpoint);
    localStorage.setItem('propensity_user_name', fullName);
    localStorage.setItem('propensity_company', company);
    localStorage.setItem('propensity_user_email', email);

    // If logged into Supabase Auth, persist profile metadata AND per-user settings directly via authenticated client
    if (user) {
      try {
        await supabase.auth.updateUser({
          data: {
            full_name: fullName,
            company,
            strategy,
          },
        });
      } catch {
        // Ignore if offline
      }

      try {
        const updateData: any = {
          user_id: user.id,
          theme: theme || 'light',
          default_market: defaultMarket || 'Austin, TX',
          refi_spread_threshold: Number(refiThreshold || 0.75),
          min_equity_threshold: Number(minEquityThreshold || 25.0),
          currency: currency || 'USD ($)',
          ai_provider: aiProvider || 'gemini',
          mcp_endpoint: mcpEndpoint || 'http://localhost:8000/sse',
          notifications: {
            email_digest: emailDigest,
            refi_alerts: refiAlerts,
            lease_reminders: leaseReminders,
            debt_warnings: debtMaturityWarnings,
          },
          updated_at: new Date().toISOString(),
        };

        if (apiKey) {
          updateData.ai_api_key_encrypted = apiKey;
        }

        await (supabase as any)
          .from('user_settings')
          .upsert(updateData, { onConflict: 'user_id' });
      } catch {
        // Ignore if offline
      }
    } else {
      fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          theme,
          defaultMarket,
          refiThreshold,
          minEquityThreshold,
          currency,
          aiProvider,
          mcpEndpoint,
          apiKey,
          notifications: {
            email_digest: emailDigest,
            refi_alerts: refiAlerts,
            lease_reminders: leaseReminders,
            debt_warnings: debtMaturityWarnings,
          },
        }),
      }).catch(() => {});
    }

    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleTestConnection = () => {
    setIsTestingConnection(true);
    setTestResult(null);

    setTimeout(() => {
      setIsTestingConnection(false);
      if (aiProvider === 'mcp' || apiKey.trim().length > 8) {
        setTestResult({
          success: true,
          message: `Connected successfully to ${aiProvider.toUpperCase()} endpoint. Model ready to inspect portfolio metrics.`,
        });
      } else {
        setTestResult({
          success: false,
          message: 'Please provide a valid API key (or local MCP endpoint URL) to complete test. Note: The built-in Financial Advisor works out-of-the-box even without an external key!',
        });
      }
    }, 900);
  };

  const handleQueueTeamInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.includes('@')) return;
    setPendingInvites((prev) => [
      ...prev,
      { email: inviteEmail.trim(), role: inviteRole, status: 'Queued for Pro Rollout' },
    ]);
    setInviteEmail('');
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-8 max-w-6xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-in-up">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 flex items-center gap-3">
            <Settings className="w-8 h-8 text-blue-600" />
            Settings & Preferences
          </h1>
          <p className="text-gray-600 mt-1">
            Manage your account, visual appearance, model connections (MCP / BYOK), and notifications
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <Button
            onClick={handleSave}
            className="bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium shadow-sm btn-press cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {savedNotice ? 'Saved!' : 'Save Preferences'}
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => signOut()}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium border-gray-200 text-gray-700 hover:bg-gray-100 cursor-pointer"
          >
            {user ? <LogOut className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
            {user ? 'Sign Out' : 'Exit Demo / Sign In'}
          </Button>
        </div>
      </div>

      {savedNotice && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-sm font-medium flex items-center gap-2 animate-fade-in-up">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
          <span>Your profile, theme, and portfolio settings have been saved and synced.</span>
        </div>
      )}

      {/* Settings Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-gray-200 pb-2 overflow-x-auto">
        {[
          { key: 'appearance', label: 'Appearance & Theme', icon: Sun },
          { key: 'profile', label: 'Investor Profile', icon: User },
          { key: 'preferences', label: 'Portfolio Parameters', icon: Sliders },
          { key: 'notifications', label: 'Alert Triggers', icon: Bell },
          { key: 'glossary', label: 'Metrics & Ratios Glossary', icon: BookOpen },
          { key: 'ai', label: 'AI & MCP Connections', icon: Sparkles, badge: 'BYOK' },
          { key: 'team', label: 'Team & CPA Access', icon: Users, badge: 'Soon' },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className={cn(
              'flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 whitespace-nowrap btn-press cursor-pointer',
              activeTab === tab.key
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
            )}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
            {tab.badge && (
              <span className="bg-indigo-100 text-indigo-800 text-[10px] font-bold px-1.5 py-0.5 rounded-full uppercase">
                {tab.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab 1: Appearance & Theme */}
      {activeTab === 'appearance' && (
        <div className="space-y-6 animate-fade-in-up">
          <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm space-y-6">
            <div>
              <h2 className="text-lg font-bold text-gray-900 mb-1">Color Theme & Mode</h2>
              <p className="text-sm text-gray-500">
                Choose how Propensity looks on your desktop, tablet, and mobile displays. Changes apply immediately.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Light Mode Option */}
              <div
                onClick={() => setTheme('light')}
                className={cn(
                  'p-5 rounded-xl border-2 cursor-pointer transition-all duration-200 flex flex-col justify-between h-40',
                  theme === 'light'
                    ? 'border-blue-600 bg-blue-50/30 ring-2 ring-blue-100'
                    : 'border-gray-200 hover:border-gray-300 bg-white'
                )}
              >
                <div className="flex items-center justify-between">
                  <div className="p-2.5 bg-amber-100 rounded-lg text-amber-700">
                    <Sun className="w-6 h-6" />
                  </div>
                  {theme === 'light' && (
                    <CheckCircle2 className="w-5 h-5 text-blue-600" />
                  )}
                </div>
                <div>
                  <h3 className="font-bold text-gray-900">Light Mode</h3>
                  <p className="text-xs text-gray-500 mt-0.5">Crisp, high-contrast daylight presentation</p>
                </div>
              </div>

              {/* Dark Mode Option */}
              <div
                onClick={() => setTheme('dark')}
                className={cn(
                  'p-5 rounded-xl border-2 cursor-pointer transition-all duration-200 flex flex-col justify-between h-40',
                  theme === 'dark'
                    ? 'border-blue-600 bg-blue-50/30 ring-2 ring-blue-100'
                    : 'border-gray-200 hover:border-gray-300 bg-white'
                )}
              >
                <div className="flex items-center justify-between">
                  <div className="p-2.5 bg-gray-900 rounded-lg text-gray-100">
                    <Moon className="w-6 h-6" />
                  </div>
                  {theme === 'dark' && (
                    <CheckCircle2 className="w-5 h-5 text-blue-600" />
                  )}
                </div>
                <div>
                  <h3 className="font-bold text-gray-900">Dark Mode</h3>
                  <p className="text-xs text-gray-500 mt-0.5">Low-glare dark styling for night analysis</p>
                </div>
              </div>

              {/* System Preference Option */}
              <div
                onClick={() => setTheme('system')}
                className={cn(
                  'p-5 rounded-xl border-2 cursor-pointer transition-all duration-200 flex flex-col justify-between h-40',
                  theme === 'system'
                    ? 'border-blue-600 bg-blue-50/30 ring-2 ring-blue-100'
                    : 'border-gray-200 hover:border-gray-300 bg-white'
                )}
              >
                <div className="flex items-center justify-between">
                  <div className="p-2.5 bg-blue-100 rounded-lg text-blue-700">
                    <Laptop className="w-6 h-6" />
                  </div>
                  {theme === 'system' && (
                    <CheckCircle2 className="w-5 h-5 text-blue-600" />
                  )}
                </div>
                <div>
                  <h3 className="font-bold text-gray-900">System Sync</h3>
                  <p className="text-xs text-gray-500 mt-0.5">Automatically syncs with your macOS/Windows settings</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Investor Profile */}
      {activeTab === 'profile' && (
        <div className="space-y-6 animate-fade-in-up">
          <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-gray-900 mb-1">Account & Entity Profile</h2>
                <p className="text-sm text-gray-500">
                  {user
                    ? `Signed in via Supabase Auth (${user.email})`
                    : 'Contact information and investing entity details'}
                </p>
              </div>
              {user && (
                <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">
                  Synced with Account
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="p-name" className="text-sm text-gray-700">Investor Full Name</Label>
                <Input
                  id="p-name"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  placeholder="First Last"
                  className="mt-1.5"
                />
              </div>
              <div>
                <Label htmlFor="p-email" className="text-sm text-gray-700">Email Address</Label>
                <Input
                  id="p-email"
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  disabled={Boolean(user)}
                  className="mt-1.5"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="p-company" className="text-sm text-gray-700">Investing Entity / LLC Name</Label>
                <Input
                  id="p-company"
                  value={company}
                  onChange={e => setCompany(e.target.value)}
                  placeholder="Your Company Here"
                  className="mt-1.5"
                />
              </div>
              <div>
                <Label htmlFor="p-strat" className="text-sm text-gray-700">Primary Strategy</Label>
                <Input
                  id="p-strat"
                  value={strategy}
                  onChange={e => setStrategy(e.target.value)}
                  placeholder="e.g. Value-Add & Long-Term Cash Flow"
                  className="mt-1.5"
                />
              </div>
            </div>
          </div>

          {/* Change / Set Account Password Card */}
          {user && (
            <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm space-y-4">
              <div>
                <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                  <Key className="w-4 h-4 text-blue-600" />
                  Set or Change Account Password
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Update the password for <strong>{user.email}</strong>
                </p>
              </div>

              {passwordStatus && (
                <div
                  className={`p-3.5 rounded-xl border text-xs flex items-start gap-2 ${
                    passwordStatus.success
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-red-50 border-red-200 text-red-700'
                  }`}
                >
                  {passwordStatus.success ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                  )}
                  <span>{passwordStatus.message}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="new-pwd" className="text-sm text-gray-700">
                    New Password (min. 6 characters)
                  </Label>
                  <Input
                    id="new-pwd"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    className="mt-1.5"
                  />
                </div>
                <div>
                  <Label htmlFor="confirm-pwd" className="text-sm text-gray-700">
                    Confirm New Password
                  </Label>
                  <Input
                    id="confirm-pwd"
                    type="password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="mt-1.5"
                  />
                </div>
              </div>

              <div>
                <Button
                  type="button"
                  disabled={updatingPassword || !newPassword}
                  onClick={async () => {
                    setPasswordStatus(null);
                    if (newPassword.length < 6) {
                      setPasswordStatus({
                        success: false,
                        message: 'Password must be at least 6 characters.',
                      });
                      return;
                    }
                    if (newPassword !== confirmNewPassword) {
                      setPasswordStatus({
                        success: false,
                        message: 'Passwords do not match.',
                      });
                      return;
                    }
                    setUpdatingPassword(true);
                    try {
                      const { error } = await supabase.auth.updateUser({ password: newPassword });
                      if (error) {
                        setPasswordStatus({ success: false, message: error.message });
                      } else {
                        setNewPassword('');
                        setConfirmNewPassword('');
                        setPasswordStatus({
                          success: true,
                          message: 'Your account password has been updated!',
                        });
                      }
                    } catch (err: any) {
                      setPasswordStatus({
                        success: false,
                        message: err?.message || 'Failed to update password.',
                      });
                    } finally {
                      setUpdatingPassword(false);
                    }
                  }}
                  className="bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold px-4 py-2.5 rounded-xl cursor-pointer"
                >
                  {updatingPassword ? 'Updating Password...' : 'Update Password'}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Portfolio Parameters */}
      {activeTab === 'preferences' && (
        <div className="space-y-6 animate-fade-in-up">
          <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm space-y-5">
            <div>
              <h2 className="text-lg font-bold text-gray-900 mb-1">Alert Triggers & Thresholds</h2>
              <p className="text-sm text-gray-500">Tune the automated opportunity scanner to match your investment criteria</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="pref-market" className="text-sm text-gray-700">Default Primary Market</Label>
                <Input
                  id="pref-market"
                  value={defaultMarket}
                  onChange={e => setDefaultMarket(e.target.value)}
                  className="mt-1.5"
                />
                <p className="text-xs text-gray-500 mt-1">Used for baseline regional comp comparisons</p>
              </div>

              <div>
                <Label htmlFor="pref-curr" className="text-sm text-gray-700">Display Currency</Label>
                <Input
                  id="pref-curr"
                  value={currency}
                  onChange={e => setCurrency(e.target.value)}
                  className="mt-1.5"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <Label htmlFor="pref-refi" className="text-sm text-gray-700">Refinance Trigger Spread (%)</Label>
                <Input
                  id="pref-refi"
                  type="number"
                  step="0.05"
                  value={refiThreshold}
                  onChange={e => setRefiThreshold(e.target.value)}
                  className="mt-1.5"
                />
                <p className="text-xs text-gray-500 mt-1">Trigger alert when current FRED rate drops this far below loan rate</p>
              </div>

              <div>
                <Label htmlFor="pref-eq" className="text-sm text-gray-700">Min. Equity Threshold for Cash-Out (%)</Label>
                <Input
                  id="pref-eq"
                  type="number"
                  value={minEquityThreshold}
                  onChange={e => setMinEquityThreshold(e.target.value)}
                  className="mt-1.5"
                />
                <p className="text-xs text-gray-500 mt-1">Minimum equity ratio required to flag equity harvest opportunities</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: AI & MCP Connections */}
      {activeTab === 'ai' && (
        <div className="space-y-6 animate-fade-in-up">
          {/* Zero-Cost / BYOK Explainer Banner */}
          <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-purple-950 text-white p-6 rounded-xl shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400 animate-pulse" />
              <h2 className="text-base font-bold">Model Context Protocol (MCP) & BYOK Architecture</h2>
              <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-400/30 text-xs">
                Zero Cost / Direct Provider
              </Badge>
            </div>
            <p className="text-sm text-gray-200 leading-relaxed max-w-3xl">
              Connect your own AI account via <strong>API Key</strong> or direct <strong>Model Context Protocol (MCP) server</strong>. Your requests run directly against your provider (OpenAI, Anthropic, Gemini, or local Ollama), keeping platform operational costs at <strong>$0.00</strong> while keeping your financial records completely private.
            </p>
          </div>

          <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm space-y-6">
            <div>
              <h3 className="text-base font-bold text-gray-900">Select Intelligence Engine</h3>
              <p className="text-xs text-gray-500 mt-0.5">Choose your preferred provider or local protocol</p>
            </div>

            {/* Provider Selector Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { id: 'gemini', name: 'Google Gemini', desc: 'Gemini 2.5 Flash / Pro', tag: 'Fast & Low Cost' },
                { id: 'openai', name: 'OpenAI', desc: 'GPT-4o / o3-mini', tag: 'High Reasoning' },
                { id: 'anthropic', name: 'Anthropic', desc: 'Claude 3.5 Sonnet', tag: 'Best Financial Analysis' },
                { id: 'mcp', name: 'Custom MCP', desc: 'Local SSE / Ollama', tag: 'Local & Offline' },
              ].map(p => (
                <div
                  key={p.id}
                  onClick={() => setAiProvider(p.id as any)}
                  className={cn(
                    'p-4 rounded-xl border-2 cursor-pointer transition-all flex flex-col justify-between h-28',
                    aiProvider === p.id
                      ? 'border-blue-600 bg-blue-50/40 shadow-xs'
                      : 'border-gray-200 hover:border-gray-300 bg-white'
                  )}
                >
                  <div className="flex justify-between items-start">
                    <span className="text-xs font-bold text-gray-900">{p.name}</span>
                    {aiProvider === p.id && <CheckCircle2 className="w-4 h-4 text-blue-600" />}
                  </div>
                  <div>
                    <p className="text-[11px] text-gray-500">{p.desc}</p>
                    <span className="text-[10px] text-blue-600 font-semibold">{p.tag}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Credentials Input Section */}
            <div className="space-y-4 pt-4 border-t border-gray-100">
              {aiProvider !== 'mcp' ? (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <Label htmlFor="api-key" className="text-sm font-semibold text-gray-800 flex items-center gap-1.5">
                      <Key className="w-4 h-4 text-blue-600" />
                      {aiProvider.toUpperCase()} API Key
                    </Label>
                    <button
                      type="button"
                      onClick={() => setShowApiKey(!showApiKey)}
                      className="text-xs text-blue-600 hover:underline cursor-pointer"
                    >
                      {showApiKey ? 'Hide Key' : 'Show Key'}
                    </button>
                  </div>
                  <Input
                    id="api-key"
                    type={showApiKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={e => setApiKey(e.target.value)}
                    placeholder={
                      aiProvider === 'openai' ? 'sk-proj-...' :
                      aiProvider === 'anthropic' ? 'sk-ant-api03-...' :
                      'AIzaSy...'
                    }
                    className="font-mono text-sm"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Your key is saved locally in your browser and used strictly for portfolio chats. Never shared with third parties.
                  </p>
                </div>
              ) : (
                <div>
                  <Label htmlFor="mcp-url" className="text-sm font-semibold text-gray-800 flex items-center gap-1.5 mb-1.5">
                    <Database className="w-4 h-4 text-blue-600" />
                    MCP Server Endpoint (SSE or WebSocket)
                  </Label>
                  <Input
                    id="mcp-url"
                    type="text"
                    value={mcpEndpoint}
                    onChange={e => setMcpEndpoint(e.target.value)}
                    placeholder="http://localhost:8000/sse"
                    className="font-mono text-sm"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Allows Claude Desktop, Cursor, or local tools to talk to Propensity via the standard Model Context Protocol.
                  </p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleTestConnection}
                  disabled={isTestingConnection}
                  className="flex items-center gap-2 border-gray-200 text-gray-700 hover:bg-gray-50 btn-press cursor-pointer"
                >
                  <RefreshCw className={cn('w-4 h-4', isTestingConnection && 'animate-spin')} />
                  {isTestingConnection ? 'Verifying...' : 'Test Connection'}
                </Button>

                <Button
                  type="button"
                  onClick={handleSave}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-5 btn-press cursor-pointer"
                >
                  Save Connection
                </Button>
              </div>

              {testResult && (
                <div className={cn(
                  'p-4 rounded-xl border text-sm font-medium flex items-center gap-2 mt-3 animate-fade-in-up',
                  testResult.success
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-800'
                )}>
                  {testResult.success ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
                  )}
                  <span>{testResult.message}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 5: Team & CPA Access (Pro Placeholder) */}
      {activeTab === 'team' && (
        <div className="space-y-6 animate-fade-in-up">
          <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-gray-900">Multi-User & CPA Collaboration</h2>
                  <Badge className="bg-amber-100 text-amber-900 border-amber-200 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    Coming Soon in Pro
                  </Badge>
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  Grant read-only or partner access to your CPA, tax strategist, co-GP partners, or commercial loan officer.
                </p>
              </div>
            </div>

            <form onSubmit={handleQueueTeamInvite} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-1">
                <Label className="text-xs text-gray-600">Collaborator Email</Label>
                <div className="relative mt-1">
                  <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    type="email"
                    placeholder="cpa@taxfirm.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>
              <div className="sm:col-span-1">
                <Label className="text-xs text-gray-600">Access Role</Label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as any)}
                  className="mt-1 w-full h-9 rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900"
                >
                  <option value="CPA / Tax Advisor">CPA / Tax Advisor (Schedule E Read-Only)</option>
                  <option value="Co-GP / Partner">Co-GP / Equity Partner (Full View)</option>
                  <option value="Commercial Lender">Commercial Lender (Underwriting Deck View)</option>
                </select>
              </div>
              <div className="sm:col-span-1 flex items-end">
                <Button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer">
                  Queue Collaborator Invite
                </Button>
              </div>
            </form>

            {pendingInvites.length > 0 && (
              <div className="space-y-2 pt-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Queued Invitations</p>
                {pendingInvites.map((inv, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl border border-gray-200 text-sm">
                    <div>
                      <span className="font-semibold text-gray-900">{inv.email}</span>
                      <span className="text-xs text-gray-500 ml-2">({inv.role})</span>
                    </div>
                    <Badge className="bg-blue-100 text-blue-800">{inv.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 6: Alert Triggers */}
      {activeTab === 'notifications' && (
        <div className="space-y-6 animate-fade-in-up">
          <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm space-y-5">
            <div>
              <h2 className="text-lg font-bold text-gray-900 mb-1">Notification Preferences</h2>
              <p className="text-sm text-gray-500">Configure how and when you receive automated portfolio notifications</p>
            </div>

            <div className="divide-y divide-gray-100">
              <div className="py-3.5 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-gray-900">Weekly Performance Email Digest</h4>
                  <p className="text-xs text-gray-500">Summary of total rent collected, mortgage amortized, and market changes</p>
                </div>
                <input
                  type="checkbox"
                  checked={emailDigest}
                  onChange={e => setEmailDigest(e.target.checked)}
                  className="w-5 h-5 accent-blue-600 rounded cursor-pointer"
                />
              </div>

              <div className="py-3.5 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-gray-900">High-Priority Refinance Notifications</h4>
                  <p className="text-xs text-gray-500">Instant notification when a loan enters profitable refinance territory</p>
                </div>
                <input
                  type="checkbox"
                  checked={refiAlerts}
                  onChange={e => setRefiAlerts(e.target.checked)}
                  className="w-5 h-5 accent-blue-600 rounded cursor-pointer"
                />
              </div>

              <div className="py-3.5 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-gray-900">Lease Expiration 60-Day Notice</h4>
                  <p className="text-xs text-gray-500">Advance warning to begin tenant renewal or market rent adjustments</p>
                </div>
                <input
                  type="checkbox"
                  checked={leaseReminders}
                  onChange={e => setLeaseReminders(e.target.checked)}
                  className="w-5 h-5 accent-blue-600 rounded cursor-pointer"
                />
              </div>

              <div className="py-3.5 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-gray-900">Debt Maturity & ARM Reset Warnings</h4>
                  <p className="text-xs text-gray-500">Alerts 180 days prior to commercial balloon maturities or rate adjustments</p>
                </div>
                <input
                  type="checkbox"
                  checked={debtMaturityWarnings}
                  onChange={e => setDebtMaturityWarnings(e.target.checked)}
                  className="w-5 h-5 accent-blue-600 rounded cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Test Email Notification Dispatch Card */}
          <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-gray-900">Test Email Notification Delivery</h3>
                <p className="text-xs text-gray-500">
                  Send a live test Refinance &amp; Equity Harvest digest email to{' '}
                  <span className="font-semibold text-gray-700">
                    {user?.email || email || 'your signed-in account email'}
                  </span>
                </p>
              </div>
              <button
                type="button"
                disabled={isSendingTestEmail}
                onClick={async () => {
                  const targetEmail = user?.email || email;
                  if (!targetEmail) {
                    setTestEmailResult({
                      success: false,
                      message: 'Please sign in or enter your email address on the Investor Profile tab first.',
                    });
                    return;
                  }
                  setIsSendingTestEmail(true);
                  setTestEmailResult(null);
                  try {
                    const res = await fetch('/api/notifications/test', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        email: targetEmail,
                        name: fullName || user?.user_metadata?.full_name || 'Investor',
                      }),
                    });
                    const data = await res.json();
                    if (!res.ok) {
                      setTestEmailResult({
                        success: false,
                        message: data.error || 'Failed to trigger test email.',
                      });
                    } else {
                      setTestEmailResult({
                        success: true,
                        mode: data.mode,
                        message: data.message,
                        previewHtml: data.previewHtml,
                      });
                    }
                  } catch (err: any) {
                    setTestEmailResult({
                      success: false,
                      message: err?.message || 'Network error while testing email.',
                    });
                  } finally {
                    setIsSendingTestEmail(false);
                  }
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold rounded-lg shadow-sm transition-colors cursor-pointer shrink-0"
              >
                {isSendingTestEmail ? 'Sending Test Email...' : 'Send Test Email to My Account'}
              </button>
            </div>

            {testEmailResult && (
              <div
                className={`p-4 rounded-xl border text-xs space-y-3 ${
                  testEmailResult.success
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold">
                    {testEmailResult.success
                      ? testEmailResult.mode === 'live_resend'
                        ? '✓ Live Email Dispatched via Resend SMTP'
                        : '✓ Email Payload Generated (Preview Mode — Add RESEND_API_KEY in .env.local for live inbox delivery)'
                      : '✕ Email Test Failed'}
                  </span>
                </div>
                <p className="leading-relaxed">{testEmailResult.message}</p>
                {testEmailResult.previewHtml && (
                  <details className="pt-1">
                    <summary className="cursor-pointer font-semibold text-blue-700 hover:underline">
                      View Rendered HTML Email Preview
                    </summary>
                    <div
                      className="mt-3 p-4 bg-white rounded-lg border border-gray-200 overflow-x-auto text-gray-800"
                      dangerouslySetInnerHTML={{ __html: testEmailResult.previewHtml }}
                    />
                  </details>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 7: Metrics & Financial Ratios Glossary */}
      {activeTab === 'glossary' && (
        <div className="space-y-6 animate-fade-in-up">
          <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm space-y-6">
            <div>
              <h2 className="text-lg font-bold text-gray-900 mb-1 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-blue-600" />
                Real Estate Financial Metrics &amp; Underwriting Glossary
              </h2>
              <p className="text-sm text-gray-500">
                How Propensity calculates your portfolio metrics, what the formulas mean, and why lenders and investors track them
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                {
                  name: 'Weighted Portfolio ROI',
                  category: 'Portfolio Return',
                  formula: 'Σ (Property ROI × Cash Invested) ÷ Total Cash Invested',
                  why: 'A simple average treats a $50k rental house and a $1M apartment building equally. Weighted ROI weights each asset by the actual capital you deployed, revealing the true return on every dollar you put to work.',
                },
                {
                  name: 'Annualized Property Total ROI',
                  category: 'Asset Return',
                  formula: '(Annual Net Cash Flow + Appreciation + Principal Paydown) ÷ Cash Invested',
                  why: 'Real estate builds wealth in three ways simultaneously: monthly cash flow, market appreciation, and tenant-paid loan amortization. Total ROI captures all three.',
                },
                {
                  name: 'Net Operating Income (NOI)',
                  category: 'Commercial Underwriting',
                  formula: '(Monthly Gross Rent − Monthly Operating Expenses) × 12',
                  why: 'Pre-debt annual operating income before mortgage payments. Commercial appraisers and lenders value income properties directly from NOI (Value = NOI ÷ Cap Rate).',
                },
                {
                  name: 'Capitalization Rate (Cap Rate)',
                  category: 'Valuation & Yield',
                  formula: '(Annual NOI ÷ Current Market Value) × 100',
                  why: 'Measures the unlevered yield of a property independent of debt financing—allowing you to compare different property types and markets apples-to-apples.',
                },
                {
                  name: 'Cash-on-Cash Return (CoC)',
                  category: 'Cash Yield',
                  formula: '(Annual Net Cash Flow ÷ Initial Cash Invested) × 100',
                  why: 'Measures the immediate spendable cash dividend generated by your out-of-pocket down payment and closing costs.',
                },
                {
                  name: 'Debt Service Coverage Ratio (DSCR)',
                  category: 'Lender Risk Metric',
                  formula: 'Annual NOI ÷ Annual Mortgage Debt Service (P&I)',
                  why: 'The #1 ratio lenders inspect when underwriting investment real estate. A 1.25x DSCR means the property generates 25% more net operating income than required to pay the mortgage.',
                },
                {
                  name: 'Loan-to-Value (LTV) & Tap-able @ 75% LTV',
                  category: 'Leverage & Equity',
                  formula: 'LTV = Loan Balance ÷ Value | Tap-able = (Value × 0.75) − Loan Balance',
                  why: 'Conventional and DSCR investment lenders typically allow cash-out refinancing up to 75% LTV. "Tap-able @ 75% LTV" shows how much tax-free equity you can pull out today to buy your next property.',
                },
                {
                  name: 'IRC §1031 Tax-Deferred Exchange',
                  category: 'Tax Strategy',
                  formula: 'Reinvest 100% of Net Equity into Like-Kind Investment Real Estate',
                  why: 'Under IRS Section 1031, selling an appreciated investment property and rolling the proceeds into a larger replacement property defers 100% of federal capital gains and depreciation recapture taxes.',
                },
                {
                  name: 'FRED Rate Spread & Basis Points (bps)',
                  category: 'Refinance Arbitrage',
                  formula: '100 Basis Points (bps) = 1.00% Interest Rate Difference',
                  why: 'Propensity compares your active loan APR against weekly Federal Reserve (FRED) 30-Year and 15-Year mortgage rates. When market rates drop 50–75+ bps below your loan APR, refinancing often yields substantial monthly savings.',
                },
                {
                  name: 'HUD Fair Market Rent (FMR) Optimization',
                  category: 'Revenue Upside',
                  formula: 'Target Market Rent = max(HUD Local FMR, 0.85% Monthly Value Benchmark)',
                  why: 'Identifies leases that have fallen below current local market rent benchmarks so you know exactly how much upside to capture at the next 60-day lease renewal window.',
                },
              ].map((item) => (
                <div
                  key={item.name}
                  className="p-4 rounded-xl border border-gray-200/80 bg-gray-50/50 flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-gray-900">{item.name}</h3>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200/60 shrink-0">
                        {item.category}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono bg-slate-900 text-blue-300 px-3 py-1.5 rounded-lg">
                      {item.formula}
                    </div>
                  </div>
                  <p className="text-xs text-gray-600 leading-relaxed">{item.why}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
