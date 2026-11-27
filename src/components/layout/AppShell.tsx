'use client';

import { usePathname } from 'next/navigation';
import { Sidebar } from '@/components/layout';
import BottomNav from '@/components/layout/BottomNav';
import AIChatDrawer from '@/components/ai/AIChatDrawer';
import { alerts, formatCurrency, portfolioMetrics } from '@/lib/data';

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAuthRoute = pathname === '/login' || pathname === '/signup';

  if (isAuthRoute) {
    return <main className="min-h-screen">{children}</main>;
  }

  return (
    <>
      <div className="flex min-h-screen">
        {/* Left Sidebar - Hidden on mobile/tablet */}
        <div className="hidden lg:block flex-shrink-0">
          <Sidebar
            alertCount={alerts.length}
            portfolioValue={formatCurrency(portfolioMetrics.totalValue)}
            monthlyROI={`${portfolioMetrics.averageROI}%`}
          />
        </div>

        {/* Main Content */}
        <main className="flex-1 overflow-auto pb-20 lg:pb-0 min-w-0">
          {children}
        </main>
      </div>

      {/* AI Chat Drawer & Floating Advisor Trigger */}
      <AIChatDrawer />

      {/* Bottom Navigation - Shown on mobile/tablet only */}
      <BottomNav />
    </>
  );
}
