'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  DollarSign,
  PieChart,
  Wallet,
  Percent,
  Building2,
  PlusCircle,
  ArrowUpRight,
  Sparkles,
  Layers,
  Printer,
  Bell,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { KPICard, PortfolioChart } from '@/components/dashboard';
import MetricInfoTooltip from '@/components/ui/metric-info-tooltip';
import {
  portfolioMetrics,
  formatCurrency,
  formatFullCurrency,
  propertyDistribution,
  alerts as demoAlerts,
} from '@/lib/data';
import {
  getAllProperties,
  seedSamplePropertiesForCurrentUser,
} from '@/lib/supabase/services/property.service';
import {
  convertOldPropertyToNew,
  calculateEquity,
  calculateMonthlyCashFlow,
  calculateWeightedPortfolioROI,
} from '@/lib/domain';
import type { Property } from '@/lib/types';
import type { AlertWithState } from '@/lib/supabase/repositories/alerts.repository';
import { useAuth } from '@/components/auth/AuthProvider';

type SortField =
  | 'address'
  | 'cashInvested'
  | 'currentValue'
  | 'mortgageBalance'
  | 'computedEquity'
  | 'computedEquityPct'
  | 'tapableEquity75Ltv'
  | 'computedCashFlow'
  | 'roi';

export default function DashboardPage() {
  const { user, isDemoMode } = useAuth();
  const [properties, setProperties] = useState<Property[]>([]);
  const [alerts, setAlerts] = useState<AlertWithState[]>([]);
  const [loading, setLoading] = useState(true);
  const [seedingSample, setSeedingSample] = useState(false);

  // Table Sorting State (Default: Highest Total ROI first)
  const [sortField, setSortField] = useState<SortField>('roi');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  // Fetch properties and alerts on mount / auth change
  useEffect(() => {
    setLoading(true);
    Promise.all([
      getAllProperties(),
      fetch('/api/alerts').then((res) => res.json()).catch(() => ({ success: false })),
    ])
      .then(([propertiesData, alertsResponse]) => {
        setProperties(propertiesData);
        if (!user && isDemoMode) {
          setAlerts(
            demoAlerts.map((a) => ({
              id: a.id,
              rule_id: 'demo-rule',
              property_id: 'demo-prop-1',
              title: a.title,
              description: a.description,
              estimated_value: a.estimatedValue || a.equityGained || null,
              severity: a.priority,
              category: a.type,
              metadata: { propertyAddress: a.propertyAddress, estimatedValue: a.estimatedValue },
              triggered_at: a.createdAt.toISOString(),
              created_at: a.createdAt.toISOString(),
              userState: null,
            })) as any
          );
        } else {
          const ownedIds = new Set(propertiesData.map((p) => p.id));
          const allAlerts = alertsResponse.success && Array.isArray(alertsResponse.data)
            ? alertsResponse.data
            : [];
          setAlerts(allAlerts.filter((a: any) => !a.property_id || ownedIds.has(a.property_id)));
        }
        setLoading(false);
      })
      .catch((error) => {
        console.error('Error loading dashboard data:', error);
        setLoading(false);
      });
  }, [user, isDemoMode]);

  const handleLoadSamplePortfolio = async () => {
    setSeedingSample(true);
    try {
      const seeded = await seedSamplePropertiesForCurrentUser();
      setProperties(seeded);
    } finally {
      setSeedingSample(false);
    }
  };

  // Calculate portfolio metrics using domain model
  const portfolioWithDomain = useMemo(() => {
    return properties.map((p) => {
      const { capitalStructure, valuation, loanBalance, loan, lease } = convertOldPropertyToNew(p);

      const equity = calculateEquity(
        valuation.estimatedValue,
        loanBalance ? [loanBalance.principalBalance] : []
      );

      const cashFlow = calculateMonthlyCashFlow(
        lease?.monthlyRent || 0,
        p.monthlyExpenses || 0,
        loan ? [loan.terms.monthlyPayment] : []
      );

      const equityPct = p.currentValue > 0 ? (equity / p.currentValue) * 100 : 0;
      const ltvPct = p.currentValue > 0 ? ((p.mortgageBalance || 0) / p.currentValue) * 100 : 0;
      const tapableEquity75Ltv = Math.max(0, Math.round(p.currentValue * 0.75 - (p.mortgageBalance || 0)));

      return {
        ...p,
        computedEquity: equity,
        computedEquityPct: equityPct,
        computedLtvPct: ltvPct,
        tapableEquity75Ltv,
        computedCashFlow: cashFlow,
        cashInvested: capitalStructure.initialCapital.cashInvested,
      };
    });
  }, [properties]);

  // Sort properties based on active column
  const sortedPortfolio = useMemo(() => {
    return [...portfolioWithDomain].sort((a, b) => {
      if (sortField === 'address') {
        return sortDir === 'asc'
          ? a.address.localeCompare(b.address)
          : b.address.localeCompare(a.address);
      }
      const valA = Number(a[sortField] ?? 0);
      const valB = Number(b[sortField] ?? 0);
      return sortDir === 'asc' ? valA - valB : valB - valA;
    });
  }, [portfolioWithDomain, sortField, sortDir]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'address' ? 'asc' : 'desc');
    }
  };

  // Calculate accurate portfolio metrics from actual properties
  const computedTotalValue = properties.reduce((sum, p) => sum + p.currentValue, 0);
  const computedTotalPurchase = properties.reduce((sum, p) => sum + p.purchasePrice, 0);
  const computedTotalDebt = properties.reduce((sum, p) => sum + (p.mortgageBalance || 0), 0);
  const computedTotalEquity = portfolioWithDomain.reduce((sum, p) => sum + p.computedEquity, 0);
  const computedTapableEquity = portfolioWithDomain.reduce((sum, p) => sum + p.tapableEquity75Ltv, 0);
  const computedMonthlyCashFlow = portfolioWithDomain.reduce((sum, p) => sum + p.computedCashFlow, 0);
  const computedPropertiesOwned = properties.length;

  // Calculate weighted average ROI
  const roiData = portfolioWithDomain.map((p) => ({
    roi: p.roi,
    cashInvested: p.cashInvested,
  }));
  const computedAverageROI = calculateWeightedPortfolioROI(roiData);

  // Dynamically generate 12-month Portfolio Value & Net Equity trajectory from user's real properties
  const dynamicChartData = useMemo(() => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const startVal = computedTotalPurchase > 0 ? Math.max(computedTotalPurchase, computedTotalValue * 0.88) : computedTotalValue * 0.9;
    const endVal = computedTotalValue;
    const startDebt = computedTotalDebt * 1.03;
    const endDebt = computedTotalDebt;

    return months.map((month, idx) => {
      const progress = idx / (months.length - 1);
      // Smooth non-linear curve
      const curved = Math.pow(progress, 0.85);
      const val = Math.round(startVal + (endVal - startVal) * curved);
      const debt = Math.round(startDebt - (startDebt - endDebt) * progress);
      const eq = Math.max(0, val - debt);
      return {
        month,
        value: val,
        equity: eq,
        debt,
      };
    });
  }, [computedTotalValue, computedTotalPurchase, computedTotalDebt]);

  // Compute live property distribution by type
  const typeColorMap: Record<string, { label: string; color: string }> = {
    'single-family': { label: 'Single Family', color: '#3b82f6' },
    'multi-family': { label: 'Multi-Family', color: '#22c55e' },
    condo: { label: 'Condo', color: '#a855f7' },
    townhouse: { label: 'Townhouse', color: '#f59e0b' },
    commercial: { label: 'Small Commercial', color: '#06b6d4' },
  };

  const computedDistribution =
    properties.length > 0
      ? Object.entries(
          properties.reduce<Record<string, number>>((acc, p) => {
            acc[p.propertyType] = (acc[p.propertyType] || 0) + 1;
            return acc;
          }, {})
        ).map(([type, count]) => ({
          type: typeColorMap[type]?.label || type,
          count,
          percentage: Math.round((count / properties.length) * 100),
          color: typeColorMap[type]?.color || '#64748b',
        }))
      : propertyDistribution;

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3 h-3 text-gray-400 shrink-0" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-blue-600 shrink-0" />
    ) : (
      <ArrowDown className="w-3 h-3 text-blue-600 shrink-0" />
    );
  };

  if (loading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="text-center py-16">
          <p className="text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  const { trends } = portfolioMetrics;

  return (
    <div className="w-full min-w-0 p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 animate-fade-in-up">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
              Portfolio Dashboard
            </h1>
            {!user && isDemoMode && (
              <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200">
                Sample Beta Portfolio (3 Fictional Properties)
              </span>
            )}
          </div>
          <p className="text-gray-600 mt-1 text-sm">
            Real-time valuation, equity velocity, cash flow performance, and refinance intelligence
          </p>
        </div>
        <div className="flex items-center gap-3 self-start lg:self-auto print:hidden no-print">
          <button
            type="button"
            onClick={() => typeof window !== 'undefined' && window.print()}
            className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 px-4 py-2.5 rounded-xl font-medium transition-all duration-200 flex items-center gap-2 shadow-2xs btn-press cursor-pointer text-sm"
          >
            <Printer className="w-4 h-4" />
            Print Report
          </button>
          <Link
            href="/properties/add"
            className="bg-blue-600 text-white px-5 py-2.5 rounded-xl font-medium hover:bg-blue-700 transition-all duration-200 flex items-center gap-2 shadow-sm btn-press hover:shadow-md text-sm"
          >
            <PlusCircle className="w-4 h-4" />
            Add Property
          </Link>
        </div>
      </div>

      {/* Empty State for Brand-New Signed-Up Accounts */}
      {properties.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-8 sm:p-12 text-center space-y-5 shadow-xs">
          <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto">
            <Building2 className="w-8 h-8" />
          </div>
          <div className="max-w-lg mx-auto space-y-2">
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900">
              Welcome to your new Propensity Portfolio!
            </h2>
            <p className="text-sm text-gray-600 leading-relaxed">
              Your investor workspace is clean and ready. Add your first real estate property—or load 3 realistic sample properties (Austin Single-Family, Grand Rapids Duplex, and Raleigh Mixed-Use) to test the analytics first.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Link
              href="/properties/add"
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl font-semibold text-sm flex items-center gap-2 shadow-sm transition-all"
            >
              <PlusCircle className="w-4 h-4" />
              Add Your First Property
            </Link>
            <button
              type="button"
              onClick={handleLoadSamplePortfolio}
              disabled={seedingSample}
              className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 px-6 py-3 rounded-xl font-semibold text-sm flex items-center gap-2 transition-all cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {seedingSample ? 'Loading 3 Sample Properties...' : 'Load 3 Sample Properties'}
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Compact 1-Line Portfolio Intelligence & Asset Mix Strip (Replaces bulky 320px Right Panel) */}
          <div className="bg-white rounded-2xl border border-gray-200/80 shadow-2xs px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 print:hidden no-print">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2 rounded-xl bg-amber-50 text-amber-600 shrink-0">
                <Bell className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-md">
                    {alerts.length} Active {alerts.length === 1 ? 'Trigger' : 'Triggers'}
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-gray-900 truncate">
                    {alerts[0]?.title || 'Refinance & Equity Harvest Radar Active'}
                  </span>
                </div>
                <p className="text-xs text-gray-500 truncate mt-0.5">
                  {computedTapableEquity > 0
                    ? `${formatFullCurrency(computedTapableEquity)} tap-able equity @ 75% LTV across ${properties.length} properties`
                    : 'Monitoring live FRED mortgage rates and portfolio equity thresholds'}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between md:justify-end gap-3 shrink-0 border-t md:border-t-0 pt-2 md:pt-0 border-gray-100">
              {/* Compact Asset Mix Pills */}
              <div className="hidden sm:flex items-center gap-1.5">
                {computedDistribution.map((d) => (
                  <span
                    key={d.type}
                    className="text-[11px] font-medium text-gray-600 bg-gray-100 px-2.5 py-1 rounded-lg"
                  >
                    {d.count} {d.type}
                  </span>
                ))}
              </div>

              <Link
                href="/alerts"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors"
              >
                Review Alerts
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Top Summary KPI Cards with Universal Layout & Educational (i) Tooltips */}
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4 items-stretch">
            <div className="animate-fade-in-up stagger-1 h-full">
              <KPICard
                title="Total Portfolio Value"
                value={formatCurrency(computedTotalValue)}
                subtitle={`Total Debt: ${formatCurrency(computedTotalDebt)}`}
                trend={trends.totalValue}
                icon={<DollarSign className="w-5 h-5" />}
                iconBgColor="bg-emerald-600"
                tooltip={{
                  title: 'Total Portfolio Market Value',
                  formula: 'Sum of Current Estimated Market Values',
                  description:
                    'Combined market value across all properties in your portfolio based on your latest valuation snapshots. Used alongside your debt balance to determine portfolio Loan-to-Value (LTV).',
                }}
              />
            </div>
            <div className="animate-fade-in-up stagger-2 h-full">
              <KPICard
                title="Total Equity"
                value={formatCurrency(computedTotalEquity)}
                subtitle={`75% LTV Cash-Out: ${formatCurrency(computedTapableEquity)}`}
                trend={trends.totalEquity}
                icon={<PieChart className="w-5 h-5" />}
                iconBgColor="bg-blue-600"
                tooltip={{
                  title: 'Net Portfolio Equity & Tap-able Capital',
                  formula: 'Net Equity = Market Value − Active Loan Balances',
                  description:
                    'Your true ownership stake after subtracting mortgage debt. "75% LTV Cash-Out" shows how much tax-free cash you could pull out via a standard 75% LTV investment refinance or deploy into a 1031 exchange.',
                }}
              />
            </div>
            <div className="animate-fade-in-up stagger-3 h-full">
              <KPICard
                title="Monthly Cash Flow"
                value={formatCurrency(computedMonthlyCashFlow)}
                subtitle={`${formatFullCurrency(computedMonthlyCashFlow * 12)}/yr net profit`}
                trend={trends.monthlyCashFlow}
                icon={<Wallet className="w-5 h-5" />}
                iconBgColor="bg-purple-600"
                tooltip={{
                  title: 'Net Monthly Operating Cash Flow',
                  formula: 'Gross Rent − Operating Expenses − Mortgage P&I',
                  description:
                    'Your bottom-line monthly profit after paying operating expenses (taxes, insurance, maintenance, management) and monthly mortgage principal & interest.',
                }}
              />
            </div>
            <div className="animate-fade-in-up stagger-4 h-full">
              <KPICard
                title="Weighted ROI"
                value={`${computedAverageROI.toFixed(1)}%`}
                subtitle="Weighted by cash invested"
                trend={trends.averageROI}
                icon={<Percent className="w-5 h-5" />}
                iconBgColor="bg-amber-600"
                tooltip={{
                  title: 'Weighted Portfolio Return on Investment (ROI)',
                  formula: 'Σ (Property ROI × Cash Invested) ÷ Total Cash Invested',
                  description:
                    'Unlike a simple average that treats a small house and a large commercial building equally, Weighted ROI weights each property by how much actual cash you invested—giving you the true return on every dollar you put to work.',
                }}
              />
            </div>
            <div className="animate-fade-in-up stagger-5 h-full col-span-2 sm:col-span-1 md:col-span-1 xl:col-span-1">
              <KPICard
                title="Properties Owned"
                value={computedPropertiesOwned.toString()}
                subtitle={`${portfolioWithDomain.reduce((s, p) => s + (p.numberOfUnits || p.units?.length || 1), 0)} total income units`}
                trend={trends.propertiesOwned}
                trendLabel="active assets"
                icon={<Building2 className="w-5 h-5" />}
                iconBgColor="bg-cyan-600"
                tooltip={{
                  title: 'Active Properties & Total Rentable Units',
                  formula: 'Count of Properties & Total Doors / Suites',
                  description:
                    'Tracks both your total number of real estate deeds/assets and the total number of rentable residential or commercial units across those properties.',
                }}
              />
            </div>
          </div>

          {/* Sortable Property-by-Property Equity, Cash Invested, LTV & Total ROI Breakdown Card */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-5 sm:p-6 animate-fade-in-up">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-gray-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-50 text-blue-600 rounded-lg print:hidden">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-gray-900">
                    Cash Invested, Equity, LTV &amp; Total ROI Breakdown
                  </h3>
                  <p className="text-xs text-gray-500 print:hidden">
                    Click any column header to sort your portfolio by ROI, cash flow, equity, or tap-able refinance capacity
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 print:hidden no-print">
                <Link
                  href="/financial"
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg flex items-center gap-1 transition-colors"
                >
                  Open Full Financial Analysis
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-xs font-semibold uppercase tracking-wider text-gray-500 bg-gray-50/70 select-none">
                    <th className="py-3.5 px-3.5 rounded-tl-lg align-middle whitespace-nowrap text-left">
                      <button
                        type="button"
                        onClick={() => handleSort('address')}
                        className="inline-flex items-center gap-1 hover:text-gray-900 cursor-pointer uppercase font-semibold whitespace-nowrap"
                      >
                        <span>Property</span>
                        {renderSortIcon('address')}
                      </button>
                    </th>
                    <th className="py-3.5 px-3.5 text-right align-middle whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('cashInvested')}
                        className="inline-flex items-center justify-end gap-1 hover:text-gray-900 cursor-pointer uppercase font-semibold ml-auto whitespace-nowrap"
                      >
                        <span>Cash Invested</span>
                        {renderSortIcon('cashInvested')}
                      </button>
                    </th>
                    <th className="py-3.5 px-3.5 text-right align-middle whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('currentValue')}
                        className="inline-flex items-center justify-end gap-1 hover:text-gray-900 cursor-pointer uppercase font-semibold ml-auto whitespace-nowrap"
                      >
                        <span>Current Value</span>
                        {renderSortIcon('currentValue')}
                      </button>
                    </th>
                    <th className="py-3.5 px-3.5 text-right align-middle whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('mortgageBalance')}
                        className="inline-flex items-center justify-end gap-1 hover:text-gray-900 cursor-pointer uppercase font-semibold ml-auto whitespace-nowrap"
                      >
                        <span>Loan Balance</span>
                        {renderSortIcon('mortgageBalance')}
                      </button>
                    </th>
                    <th className="py-3.5 px-3.5 text-right align-middle whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('computedEquity')}
                        className="inline-flex items-center justify-end gap-1 hover:text-gray-900 cursor-pointer uppercase font-semibold ml-auto whitespace-nowrap"
                      >
                        <span>Net Equity ($)</span>
                        {renderSortIcon('computedEquity')}
                      </button>
                    </th>
                    <th className="py-3.5 px-3.5 text-right align-middle whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('computedEquityPct')}
                          className="inline-flex items-center gap-1 hover:text-gray-900 cursor-pointer uppercase font-semibold whitespace-nowrap"
                        >
                          <span>Equity % / LTV</span>
                          {renderSortIcon('computedEquityPct')}
                        </button>
                        <MetricInfoTooltip
                          title="Equity Percentage & Loan-to-Value (LTV)"
                          formula="LTV = Loan Balance ÷ Current Value"
                          description="LTV measures leverage. Lenders typically allow cash-out refinancing up to 75% LTV (meaning you retain at least 25% equity in the property)."
                          align="right"
                        />
                      </div>
                    </th>
                    <th className="py-3.5 px-3.5 text-right align-middle whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('tapableEquity75Ltv')}
                          className="inline-flex items-center gap-1 hover:text-gray-900 cursor-pointer uppercase font-semibold whitespace-nowrap"
                        >
                          <span>Tap-able @ 75% LTV</span>
                          {renderSortIcon('tapableEquity75Ltv')}
                        </button>
                        <MetricInfoTooltip
                          title="Tap-able Equity at 75% LTV"
                          formula="(Current Value × 0.75) − Loan Balance"
                          description="The maximum tax-free cash you can extract via a standard 75% LTV cash-out refinance to fund your next acquisition."
                          align="right"
                        />
                      </div>
                    </th>
                    <th className="py-3.5 px-3.5 text-right align-middle whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('computedCashFlow')}
                        className="inline-flex items-center justify-end gap-1 hover:text-gray-900 cursor-pointer uppercase font-semibold ml-auto whitespace-nowrap"
                      >
                        <span>Net Cash Flow</span>
                        {renderSortIcon('computedCashFlow')}
                      </button>
                    </th>
                    <th className="py-3.5 px-3.5 text-right rounded-tr-lg align-middle whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('roi')}
                          className="inline-flex items-center gap-1 hover:text-gray-900 cursor-pointer uppercase font-semibold whitespace-nowrap"
                        >
                          <span>Total ROI</span>
                          {renderSortIcon('roi')}
                        </button>
                        <MetricInfoTooltip
                          title="Annualized Total Property ROI & Weighted Portfolio ROI"
                          formula="(Annual Cash Flow + Appreciation + Principal Paydown) ÷ Cash Invested"
                          description="Measures the complete annual return on your initial cash invested. The Portfolio Total row weights each property's ROI by its Cash Invested."
                          align="right"
                        />
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 tabular-nums">
                  {sortedPortfolio.map((item) => (
                    <tr key={item.id} className="hover:bg-blue-50/30 transition-colors">
                      <td className="py-3.5 px-3.5 font-semibold text-gray-900 align-middle whitespace-nowrap">
                        <Link
                          href={`/properties/${item.id}`}
                          className="hover:text-blue-600 inline-flex items-baseline gap-1.5"
                        >
                          <span>{item.address}</span>
                          <span className="text-xs font-normal text-gray-500">
                            ({item.city}, {item.state})
                          </span>
                        </Link>
                      </td>
                      <td className="py-3.5 px-3.5 text-right text-gray-600 align-middle whitespace-nowrap">
                        {formatFullCurrency(item.cashInvested)}
                      </td>
                      <td className="py-3.5 px-3.5 text-right font-semibold text-gray-900 align-middle whitespace-nowrap">
                        {formatFullCurrency(item.currentValue)}
                      </td>
                      <td className="py-3.5 px-3.5 text-right text-gray-700 align-middle whitespace-nowrap">
                        <span className="font-medium text-gray-900">
                          {formatFullCurrency(item.mortgageBalance || 0)}
                        </span>
                        <span className="text-xs text-gray-400 ml-1.5 font-mono">
                          ({(item.interestRate || 6.5).toFixed(2)}%)
                        </span>
                      </td>
                      <td className="py-3.5 px-3.5 text-right font-bold text-emerald-700 align-middle whitespace-nowrap">
                        {formatFullCurrency(item.computedEquity)}
                      </td>
                      <td className="py-3.5 px-3.5 text-right align-middle whitespace-nowrap">
                        <span className="font-semibold text-gray-900">
                          {item.computedEquityPct.toFixed(1)}%
                        </span>
                        <span className="text-xs text-gray-500 ml-1.5">
                          ({item.computedLtvPct.toFixed(0)}% LTV)
                        </span>
                      </td>
                      <td className="py-3.5 px-3.5 text-right align-middle whitespace-nowrap">
                        {item.tapableEquity75Ltv > 0 ? (
                          <span className="inline-block font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-md text-xs">
                            {formatFullCurrency(item.tapableEquity75Ltv)}
                          </span>
                        ) : (
                          <span className="text-gray-400">$0</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3.5 text-right font-semibold text-emerald-700 align-middle whitespace-nowrap">
                        +{formatFullCurrency(item.computedCashFlow)}/mo
                      </td>
                      <td className="py-3.5 px-3.5 text-right align-middle whitespace-nowrap">
                        <span className="inline-block font-bold text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-md text-xs">
                          {item.roi}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="tabular-nums">
                  <tr className="border-t-2 border-gray-200 font-bold text-gray-900 bg-gray-50/80">
                    <td className="py-3.5 px-3.5 align-middle whitespace-nowrap">
                      Portfolio Total ({properties.length} Properties)
                    </td>
                    <td className="py-3.5 px-3.5 text-right align-middle whitespace-nowrap">
                      {formatFullCurrency(portfolioWithDomain.reduce((s, p) => s + p.cashInvested, 0))}
                    </td>
                    <td className="py-3.5 px-3.5 text-right align-middle whitespace-nowrap">
                      {formatFullCurrency(computedTotalValue)}
                    </td>
                    <td className="py-3.5 px-3.5 text-right align-middle whitespace-nowrap">
                      {formatFullCurrency(computedTotalDebt)}
                    </td>
                    <td className="py-3.5 px-3.5 text-right text-emerald-700 align-middle whitespace-nowrap">
                      {formatFullCurrency(computedTotalEquity)}
                    </td>
                    <td className="py-3.5 px-3.5 text-right align-middle whitespace-nowrap">
                      {computedTotalValue > 0 ? (
                        <>
                          <span className="font-bold text-gray-900">
                            {((computedTotalEquity / computedTotalValue) * 100).toFixed(1)}%
                          </span>
                          <span className="text-xs font-medium text-gray-500 ml-1.5">
                            ({((computedTotalDebt / computedTotalValue) * 100).toFixed(0)}% LTV)
                          </span>
                        </>
                      ) : (
                        '0%'
                      )}
                    </td>
                    <td className="py-3.5 px-3.5 text-right text-indigo-700 align-middle whitespace-nowrap">
                      {formatFullCurrency(computedTapableEquity)}
                    </td>
                    <td className="py-3.5 px-3.5 text-right text-emerald-700 align-middle whitespace-nowrap">
                      +{formatFullCurrency(computedMonthlyCashFlow)}/mo
                    </td>
                    <td className="py-3.5 px-3.5 text-right text-amber-800 align-middle whitespace-nowrap">
                      {computedAverageROI.toFixed(1)}% Weighted
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Dynamic Portfolio Value & Net Equity Chart */}
          <div className="animate-fade-in-up" style={{ animationDelay: '150ms' }}>
            <PortfolioChart data={dynamicChartData} />
          </div>
        </>
      )}
    </div>
  );
}
