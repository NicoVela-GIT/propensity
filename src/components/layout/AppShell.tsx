'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Building2,
  Menu,
  X,
  LogIn,
  LogOut,
  Bell,
  MessageSquarePlus,
  Loader2,
  PanelLeftOpen,
} from 'lucide-react';
import Sidebar, { type SidebarMode } from '@/components/layout/Sidebar';
import BottomNav from '@/components/layout/BottomNav';
import AIChatDrawer from '@/components/ai/AIChatDrawer';
import FeedbackModal from '@/components/feedback/FeedbackModal';
import FirstLoginOnboardingModal from '@/components/onboarding/FirstLoginOnboardingModal';
import { useAuth } from '@/components/auth/AuthProvider';
import { alerts, formatCurrency, portfolioMetrics } from '@/lib/data';
import { cn } from '@/lib/utils';

const SIDEBAR_MODE_KEY = 'propensity_sidebar_mode';

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isDemoMode, loading, signOut } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [sidebarMode, setSidebarMode] = useState<SidebarMode>('expanded');

  const isAuthRoute =
    pathname === '/login' ||
    pathname === '/signup' ||
    pathname?.startsWith('/auth/');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SIDEBAR_MODE_KEY) as SidebarMode | null;
      if (saved === 'expanded' || saved === 'minimized' || saved === 'hidden') {
        setSidebarMode(saved);
      }
    } catch {}
  }, []);

  const handleSidebarModeChange = (newMode: SidebarMode) => {
    setSidebarMode(newMode);
    try {
      localStorage.setItem(SIDEBAR_MODE_KEY, newMode);
    } catch {}
  };

  // Close mobile drawer whenever route changes
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  if (isAuthRoute) {
    return <main className="min-h-screen">{children}</main>;
  }

  // Prevent flashing the demo dashboard before AuthProvider finishes checking session or redirects to /login
  if (loading || (!user && !isDemoMode)) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-3 text-white">
        <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
        <p className="text-xs text-slate-400 font-medium">Loading Propensity...</p>
      </div>
    );
  }

  return (
    <>
      {/* Mobile / Foldable / Tablet Sticky Top Bar (Visible on all screens < 1024px) */}
      <header className="lg:hidden print:hidden no-print sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-gray-200 px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 -ml-1 rounded-xl text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors cursor-pointer"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <Link href="/" className="flex items-center gap-2 min-w-0">
            <div className="bg-blue-600 p-1.5 rounded-lg shadow-2xs shrink-0">
              <Building2 className="w-4 h-4 text-white" />
            </div>
            <div className="truncate">
              <span className="text-sm font-bold text-gray-900 block leading-tight truncate">
                Propensity
              </span>
              <span className="text-[10px] font-medium text-gray-500 block leading-tight truncate">
                {user ? user.email : 'Beta Demo Mode'}
              </span>
            </div>
          </Link>
        </div>

        {/* Right Quick Actions: Feedback, Alerts & Always-Visible Sign In / Sign Out */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsFeedbackOpen(true)}
            className="p-2 rounded-xl text-indigo-600 bg-indigo-50 hover:bg-indigo-100 transition-colors cursor-pointer"
            title="Give Beta Feedback"
            aria-label="Give Beta Feedback"
          >
            <MessageSquarePlus className="w-4 h-4" />
          </button>

          <Link
            href="/alerts"
            className="p-2 rounded-xl text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors relative"
            title="Alerts"
            aria-label="Alerts"
          >
            <Bell className="w-4 h-4" />
          </Link>

          {user ? (
            <button
              type="button"
              onClick={async () => {
                await signOut();
                router.push('/login');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={async () => {
                await signOut();
                router.push('/login');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-2xs transition-colors cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </header>

      {/* Mobile / Foldable Slide-Out Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-2xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[85vw] bg-white h-full shadow-2xl flex flex-col">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-3.5 right-3 z-20 p-1.5 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-gray-100 cursor-pointer"
              aria-label="Close navigation menu"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="flex-1 overflow-y-auto">
              <Sidebar
                alertCount={alerts.length}
                portfolioValue={formatCurrency(portfolioMetrics.totalValue)}
                monthlyROI={`${portfolioMetrics.averageROI}%`}
                mode="expanded"
              />
            </div>
          </div>
        </div>
      )}

      {/* Desktop Fixed Left Sidebar (Pinned to viewport so it NEVER scrolls out of view) */}
      {sidebarMode !== 'hidden' && (
        <div className="hidden lg:block print:hidden no-print fixed inset-y-0 left-0 z-30 h-screen">
          <Sidebar
            alertCount={alerts.length}
            portfolioValue={formatCurrency(portfolioMetrics.totalValue)}
            monthlyROI={`${portfolioMetrics.averageROI}%`}
            mode={sidebarMode}
            onModeChange={handleSidebarModeChange}
          />
        </div>
      )}

      {/* Floating Reopen Button when Desktop Sidebar is Completely Hidden */}
      {sidebarMode === 'hidden' && (
        <button
          type="button"
          onClick={() => handleSidebarModeChange('expanded')}
          className="hidden lg:inline-flex print:hidden no-print fixed top-4 left-4 z-40 items-center gap-2 px-3 py-2 rounded-xl bg-white text-gray-800 hover:text-blue-600 border border-gray-200 shadow-md hover:shadow-lg text-xs font-semibold transition-all cursor-pointer"
          title="Reopen navigation sidebar"
        >
          <PanelLeftOpen className="w-4 h-4 text-blue-600" />
          <span>Menu</span>
        </button>
      )}

      <div
        className={cn(
          'min-h-screen transition-all duration-200 print:block print:min-h-0 print:ml-0',
          sidebarMode === 'expanded' && 'lg:ml-64',
          sidebarMode === 'minimized' && 'lg:ml-18',
          sidebarMode === 'hidden' && 'lg:ml-0'
        )}
      >
        {/* Main Content */}
        <main className="w-full pb-20 lg:pb-0 min-w-0 print:overflow-visible print:pb-0 print:w-full">
          {sidebarMode === 'hidden' && (
            <div className="hidden lg:block h-10 print:hidden no-print" />
          )}
          {children}
        </main>
      </div>

      {/* AI Chat Drawer & Floating Advisor Trigger */}
      <div className="print:hidden no-print">
        <AIChatDrawer />
      </div>

      {/* Bottom Navigation - Shown on mobile/tablet only */}
      <div className="print:hidden no-print">
        <BottomNav />
      </div>

      {/* Mobile Feedback Modal */}
      <FeedbackModal isOpen={isFeedbackOpen} onClose={() => setIsFeedbackOpen(false)} />

      {/* First-Login Account & Portfolio Setup Wizard for Authenticated Users */}
      <FirstLoginOnboardingModal />
    </>
  );
}
