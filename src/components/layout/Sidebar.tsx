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
  DollarSign,
  BarChart3,
  Settings,
  MessageSquarePlus,
  LogIn,
  LogOut,
} from 'lucide-react';
import { getAllProperties } from '@/lib/supabase/services/property.service';
import { convertOldPropertyToNew, calculateWeightedPortfolioROI } from '@/lib/domain';
import { formatCurrency } from '@/lib/data';
import { useAuth } from '@/components/auth/AuthProvider';
import FeedbackModal from '@/components/feedback/FeedbackModal';

const navigation = [
  {
    section: 'PORTFOLIO MANAGEMENT',
    items: [
      { name: 'Dashboard', href: '/', icon: LayoutDashboard },
      { name: 'Properties', href: '/properties', icon: Building2 },
      { name: 'Add Property', href: '/properties/add', icon: PlusCircle },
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

interface SidebarProps {
  alertCount?: number;
  portfolioValue?: string;
  monthlyROI?: string;
}

export default function Sidebar({
  alertCount: initialAlertCount = 2,
  portfolioValue: initialPortfolioValue = '$2.33M',
  monthlyROI: initialMonthlyROI = '13%',
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isDemoMode, signOut } = useAuth();

  const [liveAlertCount, setLiveAlertCount] = useState<number>(initialAlertCount);
  const [livePortfolioValue, setLivePortfolioValue] = useState<string>(initialPortfolioValue);
  const [liveROI, setLiveROI] = useState<string>(initialMonthlyROI);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [displayName, setDisplayName] = useState('Real Estate Investor');

  useEffect(() => {
    let mounted = true;

    async function loadLiveSidebarStats() {
      try {
        const [props, alertsRes] = await Promise.all([
          getAllProperties(),
          fetch('/api/alerts').then((r) => r.json()).catch(() => ({ success: false })),
        ]);

        if (!mounted) return;

        if (props && props.length > 0) {
          const totalVal = props.reduce((sum, p) => sum + p.currentValue, 0);
          const roiInputs = props.map((p) => {
            const { capitalStructure } = convertOldPropertyToNew(p);
            return {
              roi: p.roi,
              cashInvested: capitalStructure.initialCapital.cashInvested,
            };
          });
          const weightedROI = calculateWeightedPortfolioROI(roiInputs);
          setLivePortfolioValue(formatCurrency(totalVal));
          setLiveROI(`${weightedROI.toFixed(1)}%`);
        }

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

  const initials = displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'RE';

  return (
    <>
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col h-screen sticky top-0">
        {/* Brand Header */}
        <div className="p-6 border-b border-gray-200">
          <Link href="/" className="flex items-center gap-3">
            <div className="bg-blue-600 p-2.5 rounded-xl shadow-xs">
              <Building2 className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-900 leading-tight">Propensity</h1>
              <p className="text-xs text-gray-500 leading-tight">Investment Portfolio</p>
              <p className="text-xs text-gray-500 leading-tight">Intelligence</p>
            </div>
          </Link>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-6 overflow-y-auto">
          {navigation.map((section) => (
            <div key={section.section}>
              <p className="text-xs font-semibold text-gray-400 mb-3 tracking-wide">
                {section.section}
              </p>
              <div className="space-y-1">
                {section.items.map((item) => {
                  const isActive = pathname === item.href;
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      className={cn(
                        'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
                        isActive
                          ? 'bg-blue-50 text-blue-700 font-semibold'
                          : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                      )}
                    >
                      <Icon className={cn('w-5 h-5', isActive ? 'text-blue-600' : 'text-gray-400')} />
                      {item.name}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Alerts with Badge */}
          <div>
            <Link
              href="/alerts"
              className={cn(
                'flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
                pathname === '/alerts'
                  ? 'bg-blue-50 text-blue-700 font-semibold'
                  : 'text-gray-600 hover:bg-gray-50'
              )}
            >
              <div className="flex items-center gap-3">
                <Bell className={cn('w-5 h-5', pathname === '/alerts' ? 'text-blue-600' : 'text-gray-400')} />
                Alerts
              </div>
              {liveAlertCount > 0 && (
                <span className="bg-emerald-500 text-white text-xs font-bold min-w-[20px] h-5 flex items-center justify-center rounded-full px-1.5 shadow-2xs">
                  {liveAlertCount}
                </span>
              )}
            </Link>
          </div>

          {/* Beta Feedback Action */}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setIsFeedbackOpen(true)}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200/80 transition-all cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <MessageSquarePlus className="w-4 h-4 text-indigo-600" />
                Give Beta Feedback
              </span>
              <span className="text-[10px] uppercase tracking-wider bg-indigo-600 text-white px-1.5 py-0.5 rounded-md">
                Beta
              </span>
            </button>
          </div>
        </nav>

        {/* Quick Stats Section */}
        <div className="p-4 border-t border-gray-200 space-y-3">
          <p className="text-xs font-semibold text-gray-400 tracking-wide">LIVE PORTFOLIO STATS</p>

          {/* Portfolio Value Card */}
          <div className="bg-green-50 rounded-xl p-3.5">
            <div className="flex items-center gap-3">
              <div className="bg-green-100 p-2 rounded-lg">
                <DollarSign className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="text-xs text-gray-600">Portfolio Value</p>
                <p className="text-lg font-bold text-gray-900">{livePortfolioValue}</p>
              </div>
            </div>
          </div>

          {/* Weighted ROI Card */}
          <div className="bg-blue-50 rounded-xl p-3.5">
            <div className="flex items-center gap-3">
              <div className="bg-blue-100 p-2 rounded-lg">
                <BarChart3 className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-xs text-gray-600">Weighted ROI</p>
                <p className="text-lg font-bold text-gray-900">{liveROI}</p>
              </div>
            </div>
          </div>
        </div>

        {/* User / Auth & Pro Section */}
        <div className="p-4 border-t border-gray-200 space-y-2">
          <Link
            href="/pro"
            className="bg-gray-50 hover:bg-blue-50/70 rounded-xl p-2.5 flex items-center justify-between transition-all duration-200 group border border-transparent hover:border-blue-200 shadow-2xs btn-press"
            title="Explore Propensity Pro Features"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="bg-gray-700 group-hover:bg-blue-600 text-white text-xs font-bold w-8 h-8 flex items-center justify-center rounded-lg transition-colors flex-shrink-0">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-gray-900 truncate">{displayName}</p>
                <p className="text-[11px] text-gray-500 group-hover:text-blue-600 transition-colors">
                  {user ? 'Authenticated' : 'Pro Tier Preview'}
                </p>
              </div>
            </div>
            <span className="bg-yellow-400 text-yellow-950 text-[10px] font-extrabold px-2 py-0.5 rounded-md shadow-2xs group-hover:scale-105 transition-transform flex-shrink-0">
              PRO
            </span>
          </Link>

          {user || isDemoMode ? (
            <button
              type="button"
              onClick={async () => {
                await signOut();
                router.push('/login');
              }}
              className="w-full flex items-center justify-center gap-1.5 text-xs font-medium text-gray-500 hover:text-gray-900 py-1.5 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              {user ? 'Sign Out' : 'Exit Demo / Sign In'}
            </button>
          ) : (
            <Link
              href="/login"
              className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 py-1.5 rounded-lg bg-blue-50/60 hover:bg-blue-50 transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In / Beta Login
            </Link>
          )}
        </div>
      </aside>

      <FeedbackModal isOpen={isFeedbackOpen} onClose={() => setIsFeedbackOpen(false)} />
    </>
  );
}
