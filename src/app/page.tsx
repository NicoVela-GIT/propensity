'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  DollarSign,
  PieChart,
  Wallet,
  Percent,
  Building2,
  PlusCircle,
  X,
  ArrowUpRight,
  Sparkles,
  Layers,
  Printer,
} from 'lucide-react';
import { KPICard, PortfolioChart, TopPerformingProperties } from '@/components/dashboard';
import RightPanel from '@/components/layout/RightPanel';
import MetricInfoTooltip from '@/components/ui/metric-info-tooltip';
import {
  portfolioMetrics,
  portfolioChartData,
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

type DrillDownMetric = 'value' | 'equity' | 'cashflow' | 'roi' | 'properties' | null;

export default function DashboardPage() {
  const { user, isDemoMode } = useAuth();
  const [properties, setProperties] = useState<Property[]>([]);
  const [alerts, setAlerts] = useState<AlertWithState[]>([]);
  const [loading, setLoading] = useState(true);
  const [seedingSample, setSeedingSample] = useState(false);
  const [selectedMetric, setSelectedMetric] = useState<DrillDownMetric>('equity');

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
          // In Demo Mode, show demo alerts for the 3 fictional properties
          setAlerts(
            demoAlerts.map((a) => ({
              id: a.id,
              rule_id: 'demo-rule',
              property_id: 'demo-prop-1',
              title: a.title,
              message: a.description,
              severity: a.priority,
              category: a.type,
              metadata: { propertyAddress: a.propertyAddress, estimatedValue: a.estimatedValue },
              triggered_at: a.createdAt.toISOString(),
              created_at: a.createdAt.toISOString(),
              userState: null,
            })) as any
          );
        } else {
          setAlerts(alertsResponse.success ? alertsResponse.data : []);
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

  if (loading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="text-center py-16">
          <p className="text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  // Calculate portfolio metrics using domain model
  const portfolioWithDomain = properties.map((p) => {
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

  // Calculate accurate portfolio metrics from actual properties
  const computedTotalValue = properties.reduce((sum, p) => sum + p.currentValue, 0);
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

  const { trends } = portfolioMetrics;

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

  const toggleMetric = (metric: Exclude<DrillDownMetric, null>) => {
    setSelectedMetric((prev) => (prev === metric ? null : metric));
  };

  return (
    <div className="flex w-full min-w-0">
      {/* Main Dashboard Content */}
      <div className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-8 animate-fade-in-up">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900">
                Portfolio Dashboard
              </h1>
              {!user && isDemoMode && (
                <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200">
                  Sample Beta Portfolio (3 Fictional Properties)
                </span>
              )}
            </div>
            <p className="text-gray-600 mt-1">
              Real-time valuation, equity velocity, cash flow performance, and refinance intelligence
            </p>
          </div>
          <div className="flex items-center gap-3 self-start lg:self-auto print:hidden no-print">
            <button
              type="button"
              onClick={() => typeof window !== 'undefined' && window.print()}
              className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 px-4 py-3 rounded-xl font-medium transition-all duration-200 flex items-center gap-2 shadow-xs btn-press cursor-pointer text-sm"
            >
              <Printer className="w-4 h-4" />
              Print Report
            </button>
            <Link
              href="/properties/add"
              className="bg-blue-600 text-white px-5 py-3 rounded-xl font-medium hover:bg-blue-700 transition-all duration-200 flex items-center gap-2 shadow-sm btn-press hover:shadow-md text-sm"
            >
              <PlusCircle className="w-5 h-5" />
              Add Property
            </Link>
          </div>
        </div>

        {/* Empty State for Brand-New Signed-Up Accounts */}
        {properties.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-8 sm:p-12 text-center space-y-5 mb-8 shadow-xs">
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
            {/* Top Summary KPI Cards with Educational (i) Tooltips */}
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-5 gap-3 sm:gap-4 lg:gap-5 mb-6 items-stretch">
              <div className="animate-fade-in-up stagger-1 h-full">
                <KPICard
                  title="Total Portfolio Value"
                  value={formatCurrency(computedTotalValue)}
                  subtitle={`Debt: ${formatCurrency(computedTotalDebt)}`}
                  trend={trends.totalValue}
                  icon={<DollarSign className="w-5 h-5" />}
                  iconBgColor="bg-green-500"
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
                  subtitle={`Tap-able @ 75% LTV: ${formatCurrency(computedTapableEquity)}`}
                  trend={trends.totalEquity}
                  icon={<PieChart className="w-5 h-5" />}
                  iconBgColor="bg-blue-500"
                  tooltip={{
                    title: 'Net Portfolio Equity & Tap-able Capital',
                    formula: 'Net Equity = Market Value − Active Loan Balances',
                    description:
                      'Your true ownership stake after subtracting mortgage debt. "Tap-able @ 75% LTV" shows how much tax-free cash you could pull out via a standard 75% LTV investment refinance or deploy into a 1031 exchange.',
                  }}
                />
              </div>
              <div className="animate-fade-in-up stagger-3 h-full">
                <KPICard
                  title="Monthly Cash Flow"
                  value={formatCurrency(computedMonthlyCashFlow)}
                  subtitle={`${formatFullCurrency(computedMonthlyCashFlow * 12)}/yr net`}
                  trend={trends.monthlyCashFlow}
                  icon={<Wallet className="w-5 h-5" />}
                  iconBgColor="bg-purple-500"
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
                  iconBgColor="bg-orange-500"
                  tooltip={{
                    title: 'Weighted Portfolio Return on Investment (ROI)',
                    formula: 'Σ (Property ROI × Cash Invested) ÷ Total Cash Invested',
                    description:
                      'Unlike a simple average that treats a small house and a large commercial building equally, Weighted ROI weights each property by how much actual cash you invested—giving you the true return on every dollar you put to work.',
                    align: 'right',
                  }}
                />
              </div>
              <div className="animate-fade-in-up stagger-5 h-full col-span-2 sm:col-span-1 md:col-span-1 2xl:col-span-1">
                <KPICard
                  title="Properties Owned"
                  value={computedPropertiesOwned.toString()}
                  subtitle={`${portfolioWithDomain.reduce((s, p) => s + (p.numberOfUnits || p.units?.length || 1), 0)} total income units`}
                  trend={trends.propertiesOwned}
                  trendLabel="vs last month"
                  icon={<Building2 className="w-5 h-5" />}
                  iconBgColor="bg-cyan-500"
                />
              </div>
            </div>

            {/* Static Property-by-Property Equity, Cash Invested, LTV & Total ROI Breakdown Card */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-5 sm:p-6 mb-8 animate-fade-in-up">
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
                      Property-by-property breakdown of capital deployed, trapped equity, 75% LTV refinance capacity, and weighted return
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
                    <tr className="border-b border-gray-200 text-xs font-semibold uppercase tracking-wider text-gray-500 bg-gray-50/70">
                      <th className="py-3 px-3 rounded-tl-lg">Property</th>
                      <th className="py-3 px-3 text-right">Cash Invested</th>
                      <th className="py-3 px-3 text-right">Current Value</th>
                      <th className="py-3 px-3 text-right">Loan Balance</th>
                      <th className="py-3 px-3 text-right">Net Equity ($)</th>
                      <th className="py-3 px-3 text-right">
                        <span className="inline-flex items-center justify-end gap-1">
                          Equity % / LTV
                          <MetricInfoTooltip
                            title="Equity Percentage & Loan-to-Value (LTV)"
                            formula="LTV = Loan Balance ÷ Current Value"
                            description="LTV measures leverage. Lenders typically allow cash-out refinancing up to 75% LTV (meaning you retain at least 25% equity in the property)."
                            align="right"
                          />
                        </span>
                      </th>
                      <th className="py-3 px-3 text-right">
                        <span className="inline-flex items-center justify-end gap-1">
                          Tap-able @ 75% LTV
                          <MetricInfoTooltip
                            title="Tap-able Equity at 75% LTV"
                            formula="(Current Value × 0.75) − Loan Balance"
                            description="The maximum tax-free cash you can extract via a standard 75% LTV cash-out refinance to fund your next acquisition."
                            align="right"
                          />
                        </span>
                      </th>
                      <th className="py-3 px-3 text-right">Net Cash Flow</th>
                      <th className="py-3 px-3 text-right rounded-tr-lg">
                        <span className="inline-flex items-center justify-end gap-1">
                          Total ROI
                          <MetricInfoTooltip
                            title="Annualized Total Property ROI & Weighted Portfolio ROI"
                            formula="(Annual Cash Flow + Appreciation + Principal Paydown) ÷ Cash Invested"
                            description="Measures the complete annual return on your initial cash invested. The Portfolio Total row weights each property's ROI by its Cash Invested."
                            align="right"
                          />
                        </span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {portfolioWithDomain.map((item) => (
                      <tr key={item.id} className="hover:bg-blue-50/30 transition-colors">
                        <td className="py-3 px-3 font-semibold text-gray-900">
                          <Link
                            href={`/properties/${item.id}`}
                            className="hover:text-blue-600 flex items-center gap-1.5"
                          >
                            <span>{item.address}</span>
                            <span className="text-xs font-normal text-gray-500">
                              ({item.city}, {item.state})
                            </span>
                          </Link>
                        </td>
                        <td className="py-3 px-3 text-right text-gray-600">
                          {formatFullCurrency(item.cashInvested)}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-gray-900">
                          {formatFullCurrency(item.currentValue)}
                        </td>
                        <td className="py-3 px-3 text-right text-gray-600">
                          {formatFullCurrency(item.mortgageBalance || 0)}
                          <span className="text-[11px] text-gray-400 block font-mono">
                            {item.interestRate ? `${item.interestRate}% APR` : '6.5% APR'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-blue-600">
                          {formatFullCurrency(item.computedEquity)}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded text-xs">
                            {item.computedEquityPct.toFixed(1)}% Eq
                          </span>
                          <span className="text-xs text-gray-400 ml-1">
                            ({item.computedLtvPct.toFixed(0)}% LTV)
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-indigo-600">
                          {item.tapableEquity75Ltv > 0
                            ? formatFullCurrency(item.tapableEquity75Ltv)
                            : '$0'}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-emerald-600">
                          {formatFullCurrency(item.computedCashFlow)}/mo
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-amber-700">
                          {item.roi}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-gray-200 font-bold text-gray-900 bg-gray-50/80">
                      <td className="py-3 px-3">Portfolio Total ({properties.length} Properties)</td>
                      <td className="py-3 px-3 text-right">
                        {formatFullCurrency(portfolioWithDomain.reduce((s, p) => s + p.cashInvested, 0))}
                      </td>
                      <td className="py-3 px-3 text-right">{formatFullCurrency(computedTotalValue)}</td>
                      <td className="py-3 px-3 text-right">{formatFullCurrency(computedTotalDebt)}</td>
                      <td className="py-3 px-3 text-right text-blue-600">
                        {formatFullCurrency(computedTotalEquity)}
                      </td>
                      <td className="py-3 px-3 text-right text-xs">
                        {computedTotalValue > 0
                          ? `${((computedTotalEquity / computedTotalValue) * 100).toFixed(1)}% Eq (${((computedTotalDebt / computedTotalValue) * 100).toFixed(0)}% LTV)`
                          : '0%'}
                      </td>
                      <td className="py-3 px-3 text-right text-indigo-600">
                        {formatFullCurrency(computedTapableEquity)}
                      </td>
                      <td className="py-3 px-3 text-right text-emerald-600">
                        {formatFullCurrency(computedMonthlyCashFlow)}/mo
                      </td>
                      <td className="py-3 px-3 text-right text-amber-700">
                        {computedAverageROI.toFixed(1)}% Weighted
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Portfolio Chart */}
            <div className="mb-8 animate-fade-in-up" style={{ animationDelay: '300ms' }}>
              <PortfolioChart data={portfolioChartData} />
            </div>

            {/* Top Performing Properties */}
            <div className="animate-fade-in-up" style={{ animationDelay: '400ms' }}>
              <TopPerformingProperties properties={properties} maxDisplay={3} />
            </div>
          </>
        )}
      </div>

      {/* Right Panel - Only on Dashboard, Hidden on mobile/tablet/smaller screens and hidden in print */}
      <div className="hidden xl:block print:hidden no-print flex-shrink-0">
        <RightPanel
          alerts={alerts}
          propertyDistribution={computedDistribution}
        />
      </div>
    </div>
  );
}
