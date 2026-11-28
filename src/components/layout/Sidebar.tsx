'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  Building2,
  PlusCircle,
  LineChart,
  TrendingUp,
  Bell,
  Settings,
  MessageSquarePlus,
  LogIn,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronLeft,
} from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import FeedbackModal from '@/components/feedback/FeedbackModal';

const navigation = [
  {
    section: 'PORTFOLIO MANAGEMENT',
    items: [
      { name: 'Dashboard', href: '/', icon: LayoutDashboard },
      { name: 'Properties', href: '/properties', icon: Building2 },
      { name: 'Financial Analysis', href: '/financial', icon: LineChart },
      { name: 'Market Insights', href: '/market', icon: TrendingUp },
    ],
  },
  {
    section: 'SYSTEM & PREFERENCES',
    items: [
      { name: 'Settings', href: '/settings', icon: Settings },
    ],
  },
];

export type SidebarMode = 'expanded' | 'minimized' | 'hidden';

interface SidebarProps {
  alertCount?: number;
  portfolioValue?: string;
  monthlyROI?: string;
  mode?: SidebarMode;
  onModeChange?: (mode: SidebarMode) => void;
}

export default function Sidebar({
  alertCount: initialAlertCount = 2,
  mode = 'expanded',
  onModeChange,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isDemoMode, signOut } = useAuth();

  const [liveAlertCount, setLiveAlertCount] = useState<number>(initialAlertCount);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [displayName, setDisplayName] = useState('Real Estate Investor');

  const isMinimized = mode === 'minimized';

  useEffect(() => {
    let mounted = true;

    async function loadLiveSidebarStats() {
      try {
        const alertsRes = await fetch('/api/alerts')
          .then((r) => r.json())
          .catch(() => ({ success: false }));

        if (!mounted) return;

        if (alertsRes?.success && Array.isArray(alertsRes.data)) {
          setLiveAlertCount(alertsRes.data.length);
        }
      } catch {
        // Keep initial fallback values if network fails
      }
    }

    loadLiveSidebarStats();

    const storedName = typeof window !== 'undefined' ? localStorage.getItem('propensity_user_name') : null;
    if (user?.user_metadata?.full_name) {
      setDisplayName(user.user_metadata.full_name);
    } else if (user?.email) {
      setDisplayName(user.email.split('@')[0]);
    } else if (storedName) {
      setDisplayName(storedName);
    } else if (isDemoMode) {
      setDisplayName('Beta Tester (Demo)');
    }

    return () => {
      mounted = false;
    };
  }, [pathname, user, isDemoMode]);

  const initials =
    displayName
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'RE';

  return (
    <>
      <aside
        className={cn(
          'bg-white border-r border-gray-200 flex flex-col h-full select-none transition-all duration-200',
          isMinimized ? 'w-18' : 'w-64'
        )}
      >
        {/* Brand Header + Collapse/Hide Controls */}
        <div
          className={cn(
            'border-b border-gray-200 flex items-center',
            isMinimized ? 'p-3 justify-center flex-col gap-2' : 'px-4 py-3.5 justify-between'
          )}
        >
          <Link
            href="/"
            className="flex items-center gap-2.5 min-w-0"
            title="Propensity Dashboard"
          >
            <div className="bg-blue-600 p-2 rounded-xl shadow-xs shrink-0">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            {!isMinimized && (
              <div className="truncate">
                <h1 className="text-base font-bold text-gray-900 leading-tight">Propensity</h1>
                <p className="text-[11px] text-gray-500 leading-tight truncate">
                  Portfolio Intelligence
                </p>
              </div>
            )}
          </Link>

          {onModeChange && (
            <div className="flex items-center gap-1 shrink-0">
              {isMinimized ? (
                <button
                  type="button"
                  onClick={() => onModeChange('expanded')}
                  className="p-1.5 rounded-lg text-gray-500 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                  title="Expand sidebar"
                  aria-label="Expand sidebar"
                >
                  <PanelLeftOpen className="w-4 h-4" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onModeChange('minimized')}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-gray-800 hover:bg-gray-100 transition-colors cursor-pointer"
                    title="Minimize to icon bar"
                    aria-label="Minimize to icon bar"
                  >
                    <PanelLeftClose className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onModeChange('hidden')}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-gray-800 hover:bg-gray-100 transition-colors cursor-pointer"
                    title="Hide sidebar completely"
                    aria-label="Hide sidebar completely"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* Navigation Links (Compact layout so everything fits without scrolling) */}
        <nav className="flex-1 px-3 py-3 space-y-4 overflow-y-auto">
          {navigation.map((section) => (
            <div key={section.section}>
              {!isMinimized && (
                <p className="px-2 text-[10px] font-bold text-gray-400 mb-1.5 tracking-wider uppercase">
                  {section.section}
                </p>
              )}
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const isActive = pathname === item.href;
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      title={item.name}
                      className={cn(
                        'flex items-center rounded-xl text-sm font-medium transition-all duration-150',
                        isMinimized
                          ? 'justify-center p-2.5'
                          : 'gap-3 px-3 py-2',
                        isActive
                          ? 'bg-blue-50 text-blue-700 font-semibold'
                          : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                      )}
                    >
                      <Icon
                        className={cn(
                          'w-5 h-5 shrink-0',
                          isActive ? 'text-blue-600' : 'text-gray-400'
                        )}
                      />
                      {!isMinimized && <span className="truncate">{item.name}</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Alerts with Badge */}
          <div className="space-y-1.5">
            <Link
              href="/alerts"
              title={`Alerts (${liveAlertCount})`}
              className={cn(
                'flex items-center rounded-xl text-sm font-medium transition-all duration-150 relative',
                isMinimized ? 'justify-center p-2.5' : 'justify-between px-3 py-2',
                pathname === '/alerts'
                  ? 'bg-blue-50 text-blue-700 font-semibold'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              )}
            >
              <div className="flex items-center gap-3">
                <Bell
                  className={cn(
                    'w-5 h-5 shrink-0',
                    pathname === '/alerts' ? 'text-blue-600' : 'text-gray-400'
                  )}
                />
                {!isMinimized && <span>Alerts</span>}
              </div>
              {liveAlertCount > 0 && (
                <span
                  className={cn(
                    'bg-emerald-500 text-white text-[11px] font-bold flex items-center justify-center rounded-full shadow-2xs',
                    isMinimized
                      ? 'absolute top-1 right-1.5 min-w-[16px] h-4 px-1 text-[10px]'
                      : 'min-w-[20px] h-5 px-1.5'
                  )}
                >
                  {liveAlertCount}
                </span>
              )}
            </Link>

            {/* Beta Feedback Action */}
            <button
              type="button"
              onClick={() => setIsFeedbackOpen(true)}
              title="Give Beta Feedback"
              className={cn(
                'w-full flex items-center rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200/80 transition-all cursor-pointer',
                isMinimized ? 'justify-center p-2.5' : 'justify-between px-3 py-2'
              )}
            >
              <span className="flex items-center gap-2">
                <MessageSquarePlus className="w-4 h-4 text-indigo-600 shrink-0" />
                {!isMinimized && <span>Give Beta Feedback</span>}
              </span>
              {!isMinimized && (
                <span className="text-[10px] uppercase tracking-wider bg-indigo-600 text-white px-1.5 py-0.5 rounded-md">
                  Beta
                </span>
              )}
            </button>
          </div>
        </nav>

        {/* User / Auth & Pro Footer Section */}
        <div className="p-3 border-t border-gray-200 space-y-1.5">
          <Link
            href="/pro"
            className={cn(
              'bg-gray-50 hover:bg-blue-50/70 rounded-xl flex items-center transition-all duration-200 group border border-transparent hover:border-blue-200 shadow-2xs btn-press',
              isMinimized ? 'p-2 justify-center' : 'p-2 justify-between'
            )}
            title="Explore Propensity Pro Features"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="bg-gray-700 group-hover:bg-blue-600 text-white text-xs font-bold w-8 h-8 flex items-center justify-center rounded-lg transition-colors shrink-0">
                {initials}
              </div>
              {!isMinimized && (
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-gray-900 truncate">{displayName}</p>
                  <p className="text-[11px] text-gray-500 group-hover:text-blue-600 transition-colors">
                    {user ? 'Authenticated' : 'Pro Tier Preview'}
                  </p>
                </div>
              )}
            </div>
            {!isMinimized && (
              <span className="bg-yellow-400 text-yellow-950 text-[10px] font-extrabold px-2 py-0.5 rounded-md shadow-2xs group-hover:scale-105 transition-transform shrink-0">
                PRO
              </span>
            )}
          </Link>

          {user || isDemoMode ? (
            <button
              type="button"
              onClick={async () => {
                await signOut();
                router.push('/login');
              }}
              title={user ? 'Sign Out' : 'Exit Demo / Sign In'}
              className={cn(
                'w-full flex items-center justify-center gap-1.5 text-xs font-medium text-gray-500 hover:text-gray-900 py-1.5 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer',
                isMinimized && 'p-2'
              )}
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              {!isMinimized && <span>{user ? 'Sign Out' : 'Exit Demo / Sign In'}</span>}
            </button>
          ) : (
            <Link
              href="/login"
              title="Sign In / Beta Login"
              className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 py-1.5 rounded-lg bg-blue-50/60 hover:bg-blue-50 transition-colors"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              {!isMinimized && <span>Sign In / Beta Login</span>}
            </Link>
          )}
        </div>
      </aside>

      <FeedbackModal isOpen={isFeedbackOpen} onClose={() => setIsFeedbackOpen(false)} />
    </>
  );
}
