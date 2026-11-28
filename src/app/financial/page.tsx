'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  Wallet,
  Calculator,
  LineChart,
  PieChart,
  Download,
  Printer,
  DollarSign,
  TrendingUp,
  Percent,
  Building,
  ShieldCheck,
  ArrowDownRight,
  ArrowUpRight,
  Sliders,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { getAllProperties } from '@/lib/supabase/services/property.service';
import { formatCurrency, formatFullCurrency } from '@/lib/data';
import { useAuth } from '@/components/auth/AuthProvider';
import type { Property } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { KPICard } from '@/components/dashboard';
import MetricInfoTooltip from '@/components/ui/metric-info-tooltip';

// Format values >= $1M as $X.XXM, otherwise $XK
const formatMilestoneValue = (val: number): string => {
  if (val >= 1_000_000) {
    const inMillions = val / 1_000_000;
    return `$${inMillions.toFixed(2).replace(/\.00$/, '')}M`;
  }
  return `$${Math.round(val / 1_000)}K`;
};

export default function FinancialAnalysisPage() {
  const { user, displayName } = useAuth();
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'cashflow' | 'calculator' | 'growth' | 'sensitivity' | 'allocation'>('cashflow');

  // Calculator State
  const [calcPrice, setCalcPrice] = useState<number>(100000);
  const [calcDownPaymentPct, setCalcDownPaymentPct] = useState<number>(0);
  const [calcInterestRate, setCalcInterestRate] = useState<number>(6.5);
  const [calcLoanTermYears, setCalcLoanTermYears] = useState<number>(30);
  const [calcMonthlyRent, setCalcMonthlyRent] = useState<number>(1700);
  const [calcMonthlyExpenses, setCalcMonthlyExpenses] = useState<number>(150);

  // Property Selector for Interest Rate Shock & Refinance Sensitivity
  const [selectedSensitivityPropId, setSelectedSensitivityPropId] = useState<string>('all');

  useEffect(() => {
    getAllProperties()
      .then(data => {
        setProperties(data);
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to load properties:', err);
        setLoading(false);
      });
  }, []);

  // Aggregate Portfolio Financials
  const financials = useMemo(() => {
    const totalValue = properties.reduce((sum, p) => sum + p.currentValue, 0);
    const totalDebt = properties.reduce((sum, p) => sum + (p.mortgageBalance || 0), 0);
    const totalEquity = totalValue - totalDebt;
    const totalCashInvested = properties.reduce((sum, p) => sum + (p.downPayment || (p.purchasePrice - (p.mortgageBalance || 0))), 0);

    const monthlyGrossRent = properties.reduce((sum, p) => sum + (p.monthlyIncome || 0), 0);
    const monthlyExpenses = properties.reduce((sum, p) => sum + (p.monthlyExpenses || 0), 0);
    const monthlyDebtService = properties.reduce((sum, p) => sum + (p.mortgagePayment || 0), 0);
    const monthlyNetCashFlow = monthlyGrossRent - monthlyExpenses - monthlyDebtService;

    const annualGrossRent = monthlyGrossRent * 12;
    const annualExpenses = monthlyExpenses * 12;
    const annualDebtService = monthlyDebtService * 12;
    const annualNOI = annualGrossRent - annualExpenses;
    const annualNetCashFlow = monthlyNetCashFlow * 12;

    const capRate = totalValue > 0 ? (annualNOI / totalValue) * 100 : 0;
    const cashOnCash = totalCashInvested > 0 ? (annualNetCashFlow / totalCashInvested) * 100 : 0;
    const isInfinitePortfolioCoC = totalCashInvested === 0 && annualNetCashFlow > 0;
    const dscr = annualDebtService > 0 ? annualNOI / annualDebtService : 0;
    const ltv = totalValue > 0 ? (totalDebt / totalValue) * 100 : 0;

    const weightedRoiNumerator = properties.reduce((sum, p) => {
      const cashInv = p.downPayment || (p.purchasePrice - (p.mortgageBalance || 0));
      return sum + (p.roi || 0) * Math.max(0, cashInv);
    }, 0);
    const weightedROI =
      totalCashInvested > 0
        ? weightedRoiNumerator / totalCashInvested
        : properties.length > 0
        ? properties.reduce((sum, p) => sum + (p.roi || 0), 0) / properties.length
        : 0;

    return {
      totalValue,
      totalDebt,
      totalEquity,
      totalCashInvested,
      monthlyGrossRent,
      monthlyExpenses,
      monthlyDebtService,
      monthlyNetCashFlow,
      annualGrossRent,
      annualExpenses,
      annualDebtService,
      annualNOI,
      annualNetCashFlow,
      capRate,
      cashOnCash,
      isInfinitePortfolioCoC,
      dscr,
      ltv,
      weightedROI,
    };
  }, [properties]);

  // Calculator Outputs
  const calculatorResults = useMemo(() => {
    const downPayment = (calcPrice * calcDownPaymentPct) / 100;
    const loanAmount = Math.max(0, calcPrice - downPayment);
    const monthlyRate = calcInterestRate > 0 ? calcInterestRate / 100 / 12 : 0;
    const totalPayments = calcLoanTermYears * 12;

    let monthlyMortgage = 0;
    if (loanAmount > 0 && monthlyRate > 0) {
      monthlyMortgage = (loanAmount * monthlyRate * Math.pow(1 + monthlyRate, totalPayments)) / (Math.pow(1 + monthlyRate, totalPayments) - 1);
    } else if (loanAmount > 0 && totalPayments > 0) {
      monthlyMortgage = loanAmount / totalPayments;
    }

    const netMonthlyCashFlow = calcMonthlyRent - calcMonthlyExpenses - monthlyMortgage;
    const annualCashFlow = netMonthlyCashFlow * 12;
    const annualNOI = (calcMonthlyRent - calcMonthlyExpenses) * 12;
    const capRate = calcPrice > 0 ? (annualNOI / calcPrice) * 100 : 0;
    
    // Financial logic for 0% down / $0 invested cash
    const isInfiniteCoC = downPayment === 0 && annualCashFlow > 0;
    const isNegativeInfiniteCoC = downPayment === 0 && annualCashFlow < 0;
    const cashOnCash = downPayment > 0 ? (annualCashFlow / downPayment) * 100 : 0;

    const dscr = monthlyMortgage > 0 ? (calcMonthlyRent - calcMonthlyExpenses) / monthlyMortgage : 0;

    return {
      downPayment,
      loanAmount,
      monthlyMortgage,
      netMonthlyCashFlow,
      annualCashFlow,
      annualNOI,
      capRate,
      cashOnCash,
      isInfiniteCoC,
      isNegativeInfiniteCoC,
      dscr,
    };
  }, [calcPrice, calcDownPaymentPct, calcInterestRate, calcLoanTermYears, calcMonthlyRent, calcMonthlyExpenses]);

  // 30-Year Equity Growth Projection Data using real amortization formulas
  const growthProjectionData = useMemo(() => {
    const appreciationRate = 0.035; // 3.5% conservative annual growth
    const years = [0, 1, 3, 5, 10, 15, 20, 25, 30];

    return years.map(yr => {
      let projectedValue = 0;
      let projectedDebt = 0;

      if (properties.length > 0) {
        properties.forEach(p => {
          // Compound appreciation
          const val = p.currentValue * Math.pow(1 + appreciationRate, yr);
          projectedValue += val;

          // Standard loan amortization calculation
          const bal = p.mortgageBalance || 0;
          if (bal > 0) {
            const annualRate = (p.interestRate || 6.5) / 100;
            const monthlyRate = annualRate / 12;
            const totalMonths = 360; // 30-year amortization schedule
            const elapsedMonths = yr * 12;

            if (elapsedMonths >= totalMonths) {
              projectedDebt += 0;
            } else if (monthlyRate > 0) {
              const remaining = bal * (Math.pow(1 + monthlyRate, totalMonths) - Math.pow(1 + monthlyRate, elapsedMonths)) / (Math.pow(1 + monthlyRate, totalMonths) - 1);
              projectedDebt += Math.max(0, remaining);
            } else {
              projectedDebt += Math.max(0, bal * (1 - elapsedMonths / totalMonths));
            }
          }
        });
      } else {
        const startVal = financials.totalValue || 1100000;
        const startDebt = financials.totalDebt || 500000;
        projectedValue = startVal * Math.pow(1 + appreciationRate, yr);
        const monthlyRate = 0.065 / 12;
        const elapsedMonths = yr * 12;
        if (elapsedMonths >= 360) {
          projectedDebt = 0;
        } else {
          projectedDebt = Math.max(0, startDebt * (Math.pow(1 + monthlyRate, 360) - Math.pow(1 + monthlyRate, elapsedMonths)) / (Math.pow(1 + monthlyRate, 360) - 1));
        }
      }

      const valueRounded = Math.round(projectedValue);
      const debtRounded = Math.round(projectedDebt);
      const equityRounded = valueRounded - debtRounded;

      return {
        year: `Yr ${yr}`,
        value: valueRounded,
        debt: debtRounded,
        equity: equityRounded,
      };
    });
  }, [properties, financials.totalValue, financials.totalDebt]);

  // Interest Rate Shock & Refinance Sensitivity (Scoped to Selected Property or Full Portfolio)
  const sensitivityContext = useMemo(() => {
    const scopedProps =
      selectedSensitivityPropId === 'all'
        ? properties
        : properties.filter(p => p.id === selectedSensitivityPropId);

    const scopedDebt = scopedProps.reduce((sum, p) => sum + (p.mortgageBalance || 0), 0);
    const scopedValue = scopedProps.reduce((sum, p) => sum + p.currentValue, 0);
    const scopedMonthlyRent = scopedProps.reduce((sum, p) => sum + (p.monthlyIncome || 0), 0);
    const scopedMonthlyExp = scopedProps.reduce((sum, p) => sum + (p.monthlyExpenses || 0), 0);
    const scopedCurrentMonthlyDebt = scopedProps.reduce((sum, p) => sum + (p.mortgagePayment || 0), 0);
    const scopedAnnualNOI = (scopedMonthlyRent - scopedMonthlyExp) * 12;
    const scopedCurrentAnnualCashFlow = (scopedMonthlyRent - scopedMonthlyExp - scopedCurrentMonthlyDebt) * 12;

    // Compute weighted average interest rate across scoped loans
    const weightedRateNumerator = scopedProps.reduce(
      (sum, p) => sum + (p.mortgageBalance || 0) * (p.interestRate || 6.5),
      0
    );
    const baseRate = scopedDebt > 0 ? weightedRateNumerator / scopedDebt : 6.5;

    const rateDeltas = [
      { delta: -1.25, label: '-125 bps ( Aggressive Refi )' },
      { delta: -0.75, label: '-75 bps ( Target Refi Trigger )' },
      { delta: -0.5, label: '-50 bps ( Mild Rate Drop )' },
      { delta: 0.0, label: 'Current Baseline Loan APR' },
      { delta: 0.5, label: '+50 bps ( ARM / Refi Rate Hike )' },
      { delta: 1.0, label: '+100 bps ( Moderate Shock )' },
      { delta: 2.0, label: '+200 bps ( Severe Stress Test )' },
    ];

    const scenarios = rateDeltas.map(({ delta, label }) => {
      const newRate = Math.max(0.1, baseRate + delta);
      const monthlyRate = newRate / 100 / 12;
      const n = 360;

      const newMonthlyPmt =
        delta === 0 && scopedCurrentMonthlyDebt > 0
          ? scopedCurrentMonthlyDebt
          : scopedDebt > 0
          ? (scopedDebt * monthlyRate * Math.pow(1 + monthlyRate, n)) / (Math.pow(1 + monthlyRate, n) - 1)
          : 0;

      const newAnnualDebt = newMonthlyPmt * 12;
      const newCashFlow = scopedAnnualNOI - newAnnualDebt;
      const newDSCR = newAnnualDebt > 0 ? scopedAnnualNOI / newAnnualDebt : 0;
      const baselineCashFlow = scopedAnnualNOI - (scopedCurrentMonthlyDebt > 0 ? scopedCurrentMonthlyDebt * 12 : newAnnualDebt);
      const cashFlowDelta = delta === 0 ? 0 : newCashFlow - baselineCashFlow;
      const monthlyDelta = cashFlowDelta / 12;

      return {
        delta,
        label,
        rate: newRate,
        monthlyDebt: newMonthlyPmt,
        annualDebt: newAnnualDebt,
        annualCashFlow: newCashFlow,
        dscr: newDSCR,
        cashFlowDelta,
        monthlyDelta,
      };
    });

    return {
      scopedProps,
      scopedDebt,
      scopedValue,
      scopedAnnualNOI,
      scopedCurrentMonthlyDebt,
      baseRate,
      scenarios,
    };
  }, [properties, selectedSensitivityPropId]);

  // Export CSV Functionality (Blob download with UTF-8 BOM & Portfolio Totals row)
  const handleExportCSV = () => {
    if (properties.length === 0) return;

    const escapeCsv = (val: string | number) => {
      const str = String(val ?? '');
      return `"${str.replace(/"/g, '""')}"`;
    };

    const headers = [
      'Address',
      'City',
      'State',
      'Property Type',
      'Current Value ($)',
      'Purchase Price ($)',
      'Mortgage Balance ($)',
      'Interest Rate (%)',
      'Net Equity ($)',
      'LTV (%)',
      'Tap-able Equity @ 75% LTV ($)',
      'Monthly Gross Rent ($)',
      'Monthly Operating Expenses ($)',
      'Monthly Mortgage P&I ($)',
      'Net Monthly Cash Flow ($)',
      'Annual NOI ($)',
      'Cap Rate (%)',
      'Cash on Cash ROI (%)',
    ];

    const rows = properties.map(p => {
      const debtBal = p.mortgageBalance || 0;
      const equity = p.currentValue - debtBal;
      const ltv = p.currentValue > 0 ? ((debtBal / p.currentValue) * 100).toFixed(1) : '0.0';
      const tap75 = Math.max(0, Math.round(p.currentValue * 0.75 - debtBal));
      const rent = p.monthlyIncome || 0;
      const exp = p.monthlyExpenses || 0;
      const debtPmt = p.mortgagePayment || 0;
      const netMonthly = rent - exp - debtPmt;
      const noi = (rent - exp) * 12;
      const capRate = p.currentValue > 0 ? ((noi / p.currentValue) * 100).toFixed(2) : '0.00';
      const initialCash = p.downPayment || (p.purchasePrice - debtBal);
      const coc = initialCash > 0
        ? (((netMonthly * 12) / initialCash) * 100).toFixed(2)
        : netMonthly > 0 ? 'Infinite (100% Financed)' : '0.00';

      return [
        escapeCsv(p.address),
        escapeCsv(p.city),
        escapeCsv(p.state),
        escapeCsv(p.propertyType),
        p.currentValue,
        p.purchasePrice,
        debtBal,
        (p.interestRate || 6.5).toFixed(2),
        equity,
        ltv,
        tap75,
        rent,
        exp,
        debtPmt,
        netMonthly,
        noi,
        capRate,
        escapeCsv(coc),
      ].join(',');
    });

    const totalPurchase = properties.reduce((s, p) => s + p.purchasePrice, 0);
    const totalTap75 = properties.reduce(
      (s, p) => s + Math.max(0, Math.round(p.currentValue * 0.75 - (p.mortgageBalance || 0))),
      0
    );

    const totalsRow = [
      escapeCsv('PORTFOLIO TOTAL / WEIGHTED AVG'),
      escapeCsv(`${properties.length} Properties`),
      escapeCsv('-'),
      escapeCsv('All Assets'),
      financials.totalValue,
      totalPurchase,
      financials.totalDebt,
      sensitivityContext.baseRate.toFixed(2),
      financials.totalEquity,
      financials.ltv.toFixed(1),
      totalTap75,
      financials.monthlyGrossRent,
      financials.monthlyExpenses,
      financials.monthlyDebtService,
      financials.monthlyNetCashFlow,
      financials.annualNOI,
      financials.capRate.toFixed(2),
      escapeCsv(
        financials.isInfinitePortfolioCoC
          ? 'Infinite (100% Financed)'
          : financials.cashOnCash.toFixed(2)
      ),
    ].join(',');

    const csvString = '\uFEFF' + [headers.join(','), ...rows, totalsRow].join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `propensity_financial_sreo_report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center py-24">
        <p className="text-gray-500">Calculating portfolio financials...</p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-8 print:p-0 print:space-y-6">
      {/* Interactive Screen Layout (Hidden during PDF Print) */}
      <div className="space-y-8 print:hidden no-print">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-fade-in-up">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
            Financial Performance & Projections
          </h1>
          <p className="text-gray-600 mt-1">
            Comprehensive cash flow waterfalls, valuation metrics, and scenario modeling
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={handleExportCSV}
            className="flex items-center gap-2 border-gray-200 text-gray-700 hover:bg-gray-50 btn-press shadow-sm cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </Button>
          <Button
            variant="outline"
            onClick={handlePrint}
            className="flex items-center gap-2 border-gray-200 text-gray-700 hover:bg-gray-50 btn-press shadow-sm cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print Report
          </Button>
        </div>
      </div>

      {/* KPI Ribbon - Universal KPICard layout matching Dashboard & Market pages */}
      <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4 items-stretch">
        <KPICard
          title="Net Cash Flow"
          value={`${formatFullCurrency(financials.monthlyNetCashFlow)}/mo`}
          subtitle={`${formatFullCurrency(financials.annualNetCashFlow)}/year net`}
          footerText="Monthly Operating Profit"
          footerTextColor="text-emerald-600"
          icon={<Wallet className="w-5 h-5" />}
          iconBgColor="bg-emerald-600"
          tooltip={{
            title: 'Net Operating Cash Flow',
            formula: 'Gross Rent − Operating Expenses − Mortgage P&I',
            description:
              'Your net spendable profit after all property operating costs and monthly debt payments are satisfied.',
          }}
        />

        <KPICard
          title="Annual NOI"
          value={formatFullCurrency(financials.annualNOI)}
          subtitle="Pre-debt operating income"
          footerText={`${formatFullCurrency(financials.monthlyGrossRent - financials.monthlyExpenses)}/mo NOI`}
          footerTextColor="text-blue-600"
          icon={<DollarSign className="w-5 h-5" />}
          iconBgColor="bg-blue-600"
          tooltip={{
            title: 'Net Operating Income (NOI)',
            formula: '(Monthly Gross Rent − Operating Expenses) × 12',
            description:
              'Pre-debt annual operating income before mortgage payments. Commercial lenders and appraisers use NOI to determine property valuation and DSCR.',
          }}
        />

        <KPICard
          title="Cap Rate"
          value={`${financials.capRate.toFixed(2)}%`}
          subtitle="Annual NOI / Portfolio Value"
          footerText="Unlevered Asset Yield"
          footerTextColor="text-purple-600"
          icon={<Percent className="w-5 h-5" />}
          iconBgColor="bg-purple-600"
          tooltip={{
            title: 'Capitalization Rate (Cap Rate)',
            formula: '(Annual NOI ÷ Current Market Value) × 100',
            description:
              'Measures the unlevered yield of your real estate assets independent of debt financing—allowing you to compare properties apples-to-apples.',
          }}
        />

        <KPICard
          title="Cash-on-Cash"
          value={
            financials.isInfinitePortfolioCoC
              ? '∞ (Infinite)'
              : `${financials.cashOnCash.toFixed(1)}%`
          }
          subtitle={`Weighted ROI: ${financials.weightedROI.toFixed(1)}%`}
          footerText={
            financials.isInfinitePortfolioCoC
              ? '100% Financed ($0 Down)'
              : 'Annual Cash Flow / Cash'
          }
          footerTextColor="text-amber-700"
          icon={<TrendingUp className="w-5 h-5" />}
          iconBgColor="bg-amber-600"
          tooltip={{
            title: 'Cash-on-Cash Return & Weighted ROI',
            formula:
              'CoC = Annual Cash Flow ÷ Cash Invested | Weighted ROI = Σ(ROI × Cash) ÷ Total Cash',
            description:
              'Cash-on-Cash measures annual cash yield on your down payment. Weighted ROI includes appreciation and loan paydown weighted by the capital deployed in each asset.',
          }}
        />

        <div className="col-span-2 sm:col-span-1 md:col-span-1 xl:col-span-1 h-full">
          <KPICard
            title="DSCR Coverage"
            value={`${financials.dscr.toFixed(2)}x`}
            subtitle="Annual NOI / Debt Service"
            footerText={financials.dscr >= 1.25 ? 'Strong Lender Coverage' : 'Watch Coverage Margin'}
            footerTextColor={financials.dscr >= 1.25 ? 'text-cyan-700' : 'text-amber-700'}
            badgeText="Min 1.25x"
            icon={<ShieldCheck className="w-5 h-5" />}
            iconBgColor="bg-cyan-600"
            tooltip={{
              title: 'Debt Service Coverage Ratio (DSCR)',
              formula: 'Annual NOI ÷ Annual Mortgage Debt Service',
              description:
                'Lenders use DSCR to verify that rental income comfortably covers mortgage payments. Most commercial lenders require at least 1.20x–1.25x DSCR to underwrite a loan.',
            }}
          />
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-gray-200 pb-2 overflow-x-auto">
        {[
          { key: 'cashflow', label: 'Cash Flow Waterfall & Breakdown', icon: Wallet },
          { key: 'calculator', label: 'Interactive Deal Calculator', icon: Calculator },
          { key: 'sensitivity', label: 'Interest Rate Shock Sensitivity', icon: Sliders },
          { key: 'growth', label: '30-Year Wealth Projection', icon: LineChart },
          { key: 'allocation', label: 'Portfolio Asset & Debt Allocation', icon: PieChart },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className={cn(
              'flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 whitespace-nowrap btn-press',
              activeTab === tab.key
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
            )}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Cash Flow Waterfall */}
      {activeTab === 'cashflow' && (
        <div className="space-y-6 animate-fade-in-up">
          {/* Monthly Waterfall Summary */}
          <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm">
            <h2 className="text-lg font-bold text-gray-900 mb-4">Monthly Income & Expense Waterfall</h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                <span className="text-xs font-semibold text-gray-500 uppercase">Gross Rental Income</span>
                <p className="text-xl font-bold text-gray-900 mt-1">{formatFullCurrency(financials.monthlyGrossRent)}</p>
                <span className="text-xs text-gray-500">100% of top-line rent</span>
              </div>

              <div className="p-4 bg-red-50/60 rounded-xl border border-red-100">
                <div className="flex items-center gap-1 text-red-600">
                  <ArrowDownRight className="w-4 h-4" />
                  <span className="text-xs font-semibold uppercase">Operating Expenses</span>
                </div>
                <p className="text-xl font-bold text-red-600 mt-1">-{formatFullCurrency(financials.monthlyExpenses)}</p>
                <span className="text-xs text-red-600/80">
                  {financials.monthlyGrossRent > 0 ? ((financials.monthlyExpenses / financials.monthlyGrossRent) * 100).toFixed(1) : 0}% expense ratio
                </span>
              </div>

              <div className="p-4 bg-orange-50/60 rounded-xl border border-orange-100">
                <div className="flex items-center gap-1 text-orange-600">
                  <ArrowDownRight className="w-4 h-4" />
                  <span className="text-xs font-semibold uppercase">Debt Service (P&I)</span>
                </div>
                <p className="text-xl font-bold text-orange-600 mt-1">-{formatFullCurrency(financials.monthlyDebtService)}</p>
                <span className="text-xs text-orange-600/80">
                  {financials.monthlyGrossRent > 0 ? ((financials.monthlyDebtService / financials.monthlyGrossRent) * 100).toFixed(1) : 0}% mortgage burden
                </span>
              </div>

              <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-100">
                <div className="flex items-center gap-1 text-emerald-700">
                  <ArrowUpRight className="w-4 h-4" />
                  <span className="text-xs font-semibold uppercase">Net Monthly Profit</span>
                </div>
                <p className="text-xl font-bold text-emerald-700 mt-1">+{formatFullCurrency(financials.monthlyNetCashFlow)}</p>
                <span className="text-xs text-emerald-700 font-medium">
                  {financials.monthlyGrossRent > 0 ? ((financials.monthlyNetCashFlow / financials.monthlyGrossRent) * 100).toFixed(1) : 0}% profit margin
                </span>
              </div>
            </div>
          </div>

          {/* Properties Performance Table */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">Property-by-Property Financial Performance</h2>
              <p className="text-sm text-gray-500 mt-0.5">Individual unit breakdown of revenue, expenses, and investment yield</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-gray-50/75 border-b border-gray-100 text-xs uppercase text-gray-500 font-semibold tracking-wider">
                    <th className="py-3.5 px-4 align-middle whitespace-nowrap text-left">Property</th>
                    <th className="py-3.5 px-4 align-middle whitespace-nowrap text-right">Current Value</th>
                    <th className="py-3.5 px-4 align-middle whitespace-nowrap text-right">Monthly Rent</th>
                    <th className="py-3.5 px-4 align-middle whitespace-nowrap text-right">Expenses</th>
                    <th className="py-3.5 px-4 align-middle whitespace-nowrap text-right">Debt Pmt</th>
                    <th className="py-3.5 px-4 align-middle whitespace-nowrap text-right">Net Cash Flow</th>
                    <th className="py-3.5 px-4 align-middle whitespace-nowrap text-right">Cap Rate</th>
                    <th className="py-3.5 px-4 align-middle whitespace-nowrap text-right">CoC Return</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 tabular-nums">
                  {properties.map(p => {
                    const rent = p.monthlyIncome || 0;
                    const exp = p.monthlyExpenses || 0;
                    const debt = p.mortgagePayment || 0;
                    const netFlow = rent - exp - debt;
                    const annualNOI = (rent - exp) * 12;
                    const capRate = p.currentValue > 0 ? (annualNOI / p.currentValue) * 100 : 0;
                    const invested = p.downPayment || (p.purchasePrice - (p.mortgageBalance || 0));
                    const coc = invested > 0 ? ((netFlow * 12) / invested) * 100 : 0;
                    const isInfinite = invested === 0 && netFlow > 0;
                    const isNegativeZero = invested === 0 && netFlow < 0;

                    return (
                      <tr key={p.id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="py-3.5 px-4 align-middle whitespace-nowrap font-semibold text-gray-900">
                          <span>{p.address}</span>
                          <span className="text-xs font-normal text-gray-500 ml-1.5">
                            ({p.city}, {p.state})
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap font-medium text-gray-900">
                          ${p.currentValue.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap text-gray-900">
                          ${rent.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap text-red-600">
                          -${exp.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap text-orange-600">
                          -${debt.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap">
                          <span className={cn('font-bold', netFlow >= 0 ? 'text-emerald-600' : 'text-red-600')}>
                            {netFlow >= 0 ? '+' : ''}${netFlow.toLocaleString()}/mo
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap text-gray-700 font-medium">
                          {capRate.toFixed(2)}%
                        </td>
                        <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap">
                          <span className={cn('font-semibold', isInfinite || coc >= 0 ? 'text-emerald-700' : 'text-red-600')}>
                            {isInfinite ? '∞ (100% Financed)' : isNegativeZero ? '-∞' : `${coc.toFixed(1)}%`}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="tabular-nums">
                  <tr className="border-t-2 border-gray-200 font-bold text-gray-900 bg-gray-50/80">
                    <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                      Portfolio Total ({properties.length} Properties)
                    </td>
                    <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap">
                      ${financials.totalValue.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap">
                      ${financials.monthlyGrossRent.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap text-red-600">
                      -${financials.monthlyExpenses.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap text-orange-600">
                      -${financials.monthlyDebtService.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap text-emerald-700">
                      +{financials.monthlyNetCashFlow.toLocaleString()}/mo
                    </td>
                    <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap text-gray-900">
                      {financials.capRate.toFixed(2)}%
                    </td>
                    <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap text-emerald-700">
                      {financials.isInfinitePortfolioCoC ? '∞ (100% Financed)' : `${financials.cashOnCash.toFixed(1)}%`}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Deal & ROI Calculator */}
      {activeTab === 'calculator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-fade-in-up">
          {/* Inputs Column */}
          <div className="lg:col-span-6 bg-white p-6 rounded-xl border border-gray-100 shadow-sm space-y-5">
            <h2 className="text-lg font-bold text-gray-900 border-b border-gray-100 pb-3 flex items-center gap-2">
              <Calculator className="w-5 h-5 text-blue-600" />
              Scenario Deal Assumptions
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="c-price" className="text-sm text-gray-700">Purchase Price ($)</Label>
                <Input
                  id="c-price"
                  type="number"
                  value={calcPrice}
                  onChange={e => setCalcPrice(Number(e.target.value))}
                  className="mt-1.5"
                />
              </div>
              <div>
                <Label htmlFor="c-dp" className="text-sm text-gray-700">Down Payment ({calcDownPaymentPct}%)</Label>
                <Input
                  id="c-dp"
                  type="number"
                  value={calcDownPaymentPct}
                  onChange={e => setCalcDownPaymentPct(Number(e.target.value))}
                  className="mt-1.5"
                />
                <p className="text-xs text-gray-500 mt-1">
                  ${((calcPrice * calcDownPaymentPct) / 100).toLocaleString()} cash to close
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="c-rate" className="text-sm text-gray-700">Interest Rate (APR %)</Label>
                <Input
                  id="c-rate"
                  type="number"
                  step="0.125"
                  value={calcInterestRate}
                  onChange={e => setCalcInterestRate(Number(e.target.value))}
                  className="mt-1.5"
                />
              </div>
              <div>
                <Label htmlFor="c-term" className="text-sm text-gray-700">Loan Term (Years)</Label>
                <Input
                  id="c-term"
                  type="number"
                  value={calcLoanTermYears}
                  onChange={e => setCalcLoanTermYears(Number(e.target.value))}
                  className="mt-1.5"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="c-rent" className="text-sm text-gray-700">Projected Monthly Rent ($)</Label>
                <Input
                  id="c-rent"
                  type="number"
                  value={calcMonthlyRent}
                  onChange={e => setCalcMonthlyRent(Number(e.target.value))}
                  className="mt-1.5"
                />
              </div>
              <div>
                <Label htmlFor="c-exp" className="text-sm text-gray-700">Monthly Expenses (Taxes, Ins, Ops $)</Label>
                <Input
                  id="c-exp"
                  type="number"
                  value={calcMonthlyExpenses}
                  onChange={e => setCalcMonthlyExpenses(Number(e.target.value))}
                  className="mt-1.5"
                />
              </div>
            </div>
          </div>

          {/* Results Column */}
          <div className="lg:col-span-6 space-y-4">
            <div className="bg-gradient-to-br from-blue-600 to-indigo-700 text-white p-6 rounded-xl shadow-md">
              <span className="text-xs uppercase tracking-wider text-blue-200 font-semibold">Net Cash Flow Projected</span>
              <h3 className="text-4xl font-extrabold mt-1">${Math.round(calculatorResults.netMonthlyCashFlow).toLocaleString()}/mo</h3>
              <p className="text-sm text-blue-100 mt-1">${Math.round(calculatorResults.annualCashFlow).toLocaleString()} net cash return per year</p>

              <div className="grid grid-cols-3 gap-3 mt-6 pt-6 border-t border-blue-400/30">
                <div>
                  <span className="text-xs text-blue-200">Cash on Cash</span>
                  <p className="text-xl font-bold">
                    {calculatorResults.isInfiniteCoC
                      ? '∞ (Infinite)'
                      : calculatorResults.isNegativeInfiniteCoC
                      ? '-∞'
                      : `${calculatorResults.cashOnCash.toFixed(1)}%`}
                  </p>
                  {calculatorResults.isInfiniteCoC && (
                    <span className="text-[10px] text-blue-100 font-medium block">
                      100% Financed ($0 down)
                    </span>
                  )}
                </div>
                <div>
                  <span className="text-xs text-blue-200">Cap Rate</span>
                  <p className="text-xl font-bold">{calculatorResults.capRate.toFixed(2)}%</p>
                </div>
                <div>
                  <span className="text-xs text-blue-200">DSCR</span>
                  <p className="text-xl font-bold">{calculatorResults.dscr.toFixed(2)}x</p>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm space-y-3">
              <h4 className="font-semibold text-gray-900 text-sm">Financing & Operating Breakdown</h4>
              <div className="flex justify-between py-2 border-b border-gray-100 text-sm">
                <span className="text-gray-500">Loan Principal</span>
                <span className="font-medium text-gray-900">${Math.round(calculatorResults.loanAmount).toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-gray-100 text-sm">
                <span className="text-gray-500">Estimated Monthly Mortgage (P&I)</span>
                <span className="font-medium text-red-600">-${Math.round(calculatorResults.monthlyMortgage).toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-gray-100 text-sm">
                <span className="text-gray-500">Operating Expenses</span>
                <span className="font-medium text-red-600">-${calcMonthlyExpenses.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-2 text-sm font-semibold">
                <span className="text-gray-900">Total Monthly Outflow</span>
                <span className="text-red-700">-${Math.round(calculatorResults.monthlyMortgage + calcMonthlyExpenses).toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Rate Shock Sensitivity */}
      {activeTab === 'sensitivity' && (
        <div className="space-y-6 animate-fade-in-up">
          <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-gray-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  Property &amp; Portfolio Interest Rate Shock / Refinance Simulator
                </h2>
                <p className="text-sm text-gray-500 mt-0.5">
                  Select your entire portfolio or any specific property to model refinancing into lower rates or stress-testing debt resets.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Label className="text-xs font-semibold uppercase tracking-wider text-gray-500 whitespace-nowrap">
                  Target Scope:
                </Label>
                <select
                  value={selectedSensitivityPropId}
                  onChange={(e) => setSelectedSensitivityPropId(e.target.value)}
                  className="h-10 rounded-xl border border-gray-300 bg-white px-3.5 text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">
                    Entire Portfolio ({properties.length} Properties &bull; ${financials.totalDebt.toLocaleString()} Debt)
                  </option>
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.address} ({p.city}) — ${(p.mortgageBalance || 0).toLocaleString()} @ {p.interestRate || 6.5}%
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Scoped Baseline Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 bg-gray-50 rounded-xl border border-gray-100">
                <span className="text-xs text-gray-500 block">Active Loan Principal</span>
                <span className="text-lg font-bold text-gray-900">
                  ${sensitivityContext.scopedDebt.toLocaleString()}
                </span>
              </div>
              <div className="p-3.5 bg-blue-50/60 rounded-xl border border-blue-100">
                <span className="text-xs text-gray-500 block">Current Baseline APR</span>
                <span className="text-lg font-bold text-blue-700">
                  {sensitivityContext.baseRate.toFixed(2)}%
                </span>
              </div>
              <div className="p-3.5 bg-orange-50/60 rounded-xl border border-orange-100">
                <span className="text-xs text-gray-500 block">Current Debt Service</span>
                <span className="text-lg font-bold text-orange-700">
                  ${Math.round(sensitivityContext.scopedCurrentMonthlyDebt).toLocaleString()}/mo
                </span>
              </div>
              <div className="p-3.5 bg-emerald-50/60 rounded-xl border border-emerald-100">
                <span className="text-xs text-gray-500 block">Annual Operating NOI</span>
                <span className="text-lg font-bold text-emerald-700">
                  ${Math.round(sensitivityContext.scopedAnnualNOI).toLocaleString()}/yr
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-gray-50/75 border-b border-gray-100 text-xs uppercase text-gray-500 font-semibold tracking-wider">
                    <th className="py-3.5 px-4 align-middle whitespace-nowrap text-left">Rate Scenario</th>
                    <th className="py-3.5 px-4 align-middle whitespace-nowrap text-right">Simulated APR</th>
                    <th className="py-3.5 px-4 align-middle whitespace-nowrap text-right">New 30Y Monthly P&amp;I</th>
                    <th className="py-3.5 px-4 align-middle whitespace-nowrap text-right">Annual Net Cash Flow</th>
                    <th className="py-3.5 px-4 align-middle whitespace-nowrap text-right">Lender DSCR</th>
                    <th className="py-3.5 px-4 align-middle whitespace-nowrap text-right">Monthly / Annual Impact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 tabular-nums">
                  {sensitivityContext.scenarios.map((s) => {
                    const isBase = s.delta === 0;
                    return (
                      <tr
                        key={s.delta}
                        className={cn(
                          'transition-colors',
                          isBase ? 'bg-blue-50/50 font-semibold' : 'hover:bg-gray-50/50'
                        )}
                      >
                        <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                          <span
                            className={cn(
                              'px-2.5 py-1 rounded-md text-xs font-semibold inline-block',
                              isBase
                                ? 'bg-blue-100 text-blue-800'
                                : s.delta < 0
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-red-100 text-red-800'
                            )}
                          >
                            {s.label}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap font-mono font-semibold text-gray-900">
                          {s.rate.toFixed(2)}%
                        </td>
                        <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap text-orange-600">
                          -${Math.round(s.monthlyDebt).toLocaleString()}/mo
                        </td>
                        <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap font-medium text-gray-900">
                          ${Math.round(s.annualCashFlow).toLocaleString()}/yr
                        </td>
                        <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap">
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded text-xs font-bold inline-block',
                              s.dscr >= 1.25
                                ? 'text-emerald-700 bg-emerald-50'
                                : 'text-amber-700 bg-amber-50'
                            )}
                          >
                            {s.dscr.toFixed(2)}x
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap">
                          {isBase ? (
                            <span className="text-gray-400 text-xs">Current Baseline</span>
                          ) : (
                            <span
                              className={cn(
                                'font-bold',
                                s.cashFlowDelta > 0 ? 'text-emerald-600' : 'text-red-600'
                              )}
                            >
                              {s.monthlyDelta > 0 ? '+' : ''}${Math.round(s.monthlyDelta).toLocaleString()}/mo (
                              {s.cashFlowDelta > 0 ? '+' : ''}${Math.round(s.cashFlowDelta).toLocaleString()}/yr)
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Property-by-Property Rate & Refinance Comparison Table */}
          <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm space-y-4">
            <div>
              <h3 className="text-base font-bold text-gray-900">
                Property-by-Property Loan Rate &amp; Refinance Savings Breakdown
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Direct comparison of each property&apos;s active mortgage against a 5.75% target refinance rate vs. a +1.00% rate reset
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-gray-50/75 border-b border-gray-100 text-xs uppercase text-gray-500 font-semibold">
                    <th className="py-3.5 px-4 align-middle whitespace-nowrap text-left">Property</th>
                    <th className="py-3.5 px-4 text-right align-middle whitespace-nowrap">Loan Balance</th>
                    <th className="py-3.5 px-4 text-right align-middle whitespace-nowrap">Current APR</th>
                    <th className="py-3.5 px-4 text-right align-middle whitespace-nowrap">Current P&amp;I</th>
                    <th className="py-3.5 px-4 text-right align-middle whitespace-nowrap">P&amp;I @ 5.75% Refi</th>
                    <th className="py-3.5 px-4 text-right align-middle whitespace-nowrap">Monthly Refi Savings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 tabular-nums">
                  {properties.map((p) => {
                    const bal = p.mortgageBalance || 0;
                    const rate = p.interestRate || 6.5;
                    const curPmt = p.mortgagePayment || 0;
                    const rRefi = 0.0575 / 12;
                    const refiPmt =
                      bal > 0
                        ? Math.round((bal * rRefi * Math.pow(1 + rRefi, 360)) / (Math.pow(1 + rRefi, 360) - 1))
                        : 0;
                    const savingsMo = curPmt - refiPmt;

                    return (
                      <tr
                        key={p.id}
                        onClick={() => setSelectedSensitivityPropId(p.id)}
                        className="hover:bg-blue-50/30 cursor-pointer transition-colors"
                      >
                        <td className="py-3.5 px-4 font-semibold text-gray-900 align-middle whitespace-nowrap">
                          <span>{p.address}</span>
                          <span className="text-xs font-normal text-gray-500 ml-1.5">({p.city})</span>
                        </td>
                        <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap">${bal.toLocaleString()}</td>
                        <td className="py-3.5 px-4 text-right font-mono align-middle whitespace-nowrap">{rate.toFixed(2)}%</td>
                        <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap">${curPmt.toLocaleString()}/mo</td>
                        <td className="py-3.5 px-4 text-right font-medium text-blue-600 align-middle whitespace-nowrap">${refiPmt.toLocaleString()}/mo</td>
                        <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap">
                          <span className={cn('font-bold', savingsMo > 0 ? 'text-emerald-600' : 'text-gray-500')}>
                            {savingsMo > 0 ? `+$${savingsMo.toLocaleString()}/mo saved` : 'Keep Current Loan'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Wealth & Equity Growth Projections */}
      {activeTab === 'growth' && (
        <div className="space-y-6 animate-fade-in-up">
          <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="text-lg font-bold text-gray-900">30-Year Wealth &amp; Equity Buildup</h2>
                <p className="text-sm text-gray-500 mt-0.5">Model assumes 3.5% average annual asset appreciation and scheduled 30-year loan amortization paydown</p>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 bg-emerald-500 rounded-sm" />
                  <span className="text-gray-600">Net Equity</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 bg-blue-500 rounded-sm" />
                  <span className="text-gray-600">Property Value</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 bg-red-400 rounded-sm" />
                  <span className="text-gray-600">Remaining Debt</span>
                </div>
              </div>
            </div>

            <div className="h-[340px] w-full min-h-[340px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={growthProjectionData} margin={{ top: 10, right: 30, left: 20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                  <XAxis dataKey="year" stroke="#9ca3af" fontSize={12} />
                  <YAxis
                    stroke="#9ca3af"
                    fontSize={12}
                    tickFormatter={(val: number) => `$${(val / 1000000).toFixed(1)}M`}
                  />
                  <Tooltip
                    formatter={(val: number | undefined) => [val !== undefined ? `$${val.toLocaleString()}` : '$0', '']}
                    contentStyle={{ borderRadius: '0.75rem', border: '1px solid #e5e7eb' }}
                  />
                  <Area type="monotone" dataKey="value" stroke="#3b82f6" fill="#93c5fd" fillOpacity={0.25} />
                  <Area type="monotone" dataKey="equity" stroke="#10b981" fill="#a7f3d0" fillOpacity={0.35} />
                  <Area type="monotone" dataKey="debt" stroke="#f87171" fill="#fca5a5" fillOpacity={0.2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Growth Milestones Table */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
            <h3 className="font-bold text-gray-900 text-sm mb-3">Portfolio Milestone Projections</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-8 gap-3">
              {growthProjectionData.slice(1).map(milestone => (
                <div key={milestone.year} className="p-3 bg-gray-50 rounded-lg text-center border border-gray-100">
                  <span className="text-xs font-semibold text-gray-500">{milestone.year}</span>
                  <p className="text-base font-bold text-emerald-700 mt-1">
                    {formatMilestoneValue(milestone.equity)}
                  </p>
                  <span className="text-[11px] text-gray-400">Equity</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 5: Portfolio Allocation & Individual Property Equity Breakdown */}
      {activeTab === 'allocation' && (
        <div className="space-y-6 animate-fade-in-up">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Equity vs Debt Bar */}
            <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm">
              <h2 className="text-lg font-bold text-gray-900 mb-2">Capital Structure (LTV vs Equity)</h2>
              <p className="text-sm text-gray-500 mb-6">Overall leverage position across your full portfolio</p>

              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-1.5">
                    <span className="font-medium text-gray-700">Net Equity ({((financials.totalEquity / (financials.totalValue || 1)) * 100).toFixed(1)}%)</span>
                    <span className="font-bold text-emerald-600">${financials.totalEquity.toLocaleString()}</span>
                  </div>
                  <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full"
                      style={{ width: `${Math.min(100, Math.max(0, (financials.totalEquity / (financials.totalValue || 1)) * 100))}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-sm mb-1.5">
                    <span className="font-medium text-gray-700">Total Debt / Mortgage ({financials.ltv.toFixed(1)}% LTV)</span>
                    <span className="font-bold text-red-600">${financials.totalDebt.toLocaleString()}</span>
                  </div>
                  <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-red-500 rounded-full"
                      style={{ width: `${Math.min(100, Math.max(0, financials.ltv))}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-8 p-4 bg-blue-50 rounded-xl border border-blue-100 text-sm text-blue-800">
                <p className="font-semibold mb-1">Portfolio Risk Assessment</p>
                <p className="text-blue-700 text-xs leading-relaxed">
                  Your portfolio leverage ratio is {financials.ltv.toFixed(1)}%, which is below the 75% threshold commonly required by lenders for investment property cash-out refinances.
                </p>
              </div>
            </div>

            {/* Asset Distribution by Type */}
            <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm">
              <h2 className="text-lg font-bold text-gray-900 mb-2">Property Distribution by Type</h2>
              <p className="text-sm text-gray-500 mb-6">Unit count and asset allocation across categories</p>

              <div className="space-y-3">
                {['single-family', 'multi-family', 'commercial', 'condo'].map(type => {
                  const count = properties.filter(p => p.propertyType === type).length;
                  const value = properties.filter(p => p.propertyType === type).reduce((sum, p) => sum + p.currentValue, 0);
                  const pct = financials.totalValue > 0 ? (value / financials.totalValue) * 100 : 0;

                  if (count === 0 && type !== 'single-family') return null;

                  return (
                    <div key={type} className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-white rounded-lg border border-gray-200">
                          <Building className="w-4 h-4 text-blue-600" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-gray-900 capitalize">{type.replace('-', ' ')}</p>
                          <span className="text-xs text-gray-500">{count} {count === 1 ? 'Property' : 'Properties'}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-gray-900">${value.toLocaleString()}</p>
                        <span className="text-xs text-gray-500">{pct.toFixed(1)}% of value</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Individual Property Equity & LTV Breakdown Table */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">Individual Property Equity, LTV &amp; Cash-Out Capacity</h2>
              <p className="text-sm text-gray-500 mt-0.5">
                Detailed breakdown of trapped equity, loan-to-value ratio, and tap-able capital at 75% LTV for every asset
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-gray-50/75 border-b border-gray-100 text-xs uppercase text-gray-500 font-semibold">
                    <th className="py-3.5 px-4 align-middle whitespace-nowrap text-left">Property</th>
                    <th className="py-3.5 px-4 text-right align-middle whitespace-nowrap">Purchase Price</th>
                    <th className="py-3.5 px-4 text-right align-middle whitespace-nowrap">Current Value</th>
                    <th className="py-3.5 px-4 text-right align-middle whitespace-nowrap">Mortgage Balance</th>
                    <th className="py-3.5 px-4 text-right align-middle whitespace-nowrap">Net Equity ($)</th>
                    <th className="py-3.5 px-4 text-right align-middle whitespace-nowrap">Equity % / LTV</th>
                    <th className="py-3.5 px-4 text-right align-middle whitespace-nowrap">Tap-able @ 75% LTV</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 tabular-nums">
                  {properties.map((p) => {
                    const debt = p.mortgageBalance || 0;
                    const eq = p.currentValue - debt;
                    const eqPct = p.currentValue > 0 ? (eq / p.currentValue) * 100 : 0;
                    const ltv = p.currentValue > 0 ? (debt / p.currentValue) * 100 : 0;
                    const tap75 = Math.max(0, Math.round(p.currentValue * 0.75 - debt));

                    return (
                      <tr key={p.id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-gray-900 align-middle whitespace-nowrap">
                          <span>{p.address}</span>
                          <span className="text-xs font-normal text-gray-500 ml-1.5">
                            ({p.city}, {p.state})
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right text-gray-600 align-middle whitespace-nowrap">
                          ${p.purchasePrice.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 text-right font-semibold text-gray-900 align-middle whitespace-nowrap">
                          ${p.currentValue.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 text-right text-red-600 align-middle whitespace-nowrap">
                          ${debt.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-emerald-600 align-middle whitespace-nowrap">
                          ${eq.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap">
                          <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded text-xs inline-block">
                            {eqPct.toFixed(1)}%
                          </span>
                          <span className="text-xs text-gray-500 ml-1.5">({ltv.toFixed(0)}% LTV)</span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-indigo-600 align-middle whitespace-nowrap">
                          ${tap75.toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="tabular-nums">
                  <tr className="border-t-2 border-gray-200 font-bold text-gray-900 bg-gray-50/80">
                    <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                      Portfolio Total ({properties.length} Properties)
                    </td>
                    <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap text-gray-700">
                      ${properties.reduce((s, p) => s + p.purchasePrice, 0).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap">
                      ${financials.totalValue.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap text-red-600">
                      ${financials.totalDebt.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap text-emerald-700">
                      ${financials.totalEquity.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap">
                      <span className="font-bold text-gray-900">
                        {(100 - financials.ltv).toFixed(1)}%
                      </span>
                      <span className="text-xs font-medium text-gray-500 ml-1.5">
                        ({financials.ltv.toFixed(0)}% LTV)
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap text-indigo-700">
                      $
                      {properties
                        .reduce((s, p) => s + Math.max(0, Math.round(p.currentValue * 0.75 - (p.mortgageBalance || 0))), 0)
                        .toLocaleString()}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}
      </div>

      {/* =====================================================================
          INSTITUTIONAL LENDER-READY PRINT / PDF REPORT (Visible in @media print)
          ===================================================================== */}
      <div className="hidden print:block space-y-5 text-slate-900 text-xs">
        {/* Letterhead Header */}
        <div className="border-b-2 border-slate-900 pb-3 flex items-end justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-blue-700">
              Propensity Real Estate Intelligence &bull; Institutional Underwriting Packet
            </p>
            <h1 className="text-xl font-extrabold text-slate-900 mt-0.5">
              Schedule of Real Estate Owned (SREO) &amp; Financial Performance Report
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              Prepared For: <strong className="text-slate-900">{displayName}</strong>
              {user?.user_metadata?.company ? ` (${user.user_metadata.company})` : ''} &bull; Active Assets:{' '}
              <strong className="text-slate-900">{properties.length} Properties</strong>
            </p>
          </div>
          <div className="text-right text-[11px] text-slate-600">
            <p className="font-semibold text-slate-900">
              Date: {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
            </p>
            <p>Currency: USD ($)</p>
          </div>
        </div>

        {/* Executive Portfolio Summary Grid (6 columns) */}
        <div className="grid grid-cols-6 gap-2 print-avoid-break">
          <div className="border border-slate-300 rounded-lg p-2.5 bg-slate-50">
            <span className="text-[10px] font-bold uppercase text-slate-500 block">Portfolio Value</span>
            <span className="text-sm font-extrabold text-slate-900 block mt-0.5">
              ${financials.totalValue.toLocaleString()}
            </span>
            <span className="text-[10px] text-slate-500">{properties.length} Active Assets</span>
          </div>
          <div className="border border-slate-300 rounded-lg p-2.5 bg-slate-50">
            <span className="text-[10px] font-bold uppercase text-slate-500 block">Total Equity</span>
            <span className="text-sm font-extrabold text-emerald-700 block mt-0.5">
              ${financials.totalEquity.toLocaleString()}
            </span>
            <span className="text-[10px] text-slate-500">
              {(100 - financials.ltv).toFixed(1)}% Equity Ratio
            </span>
          </div>
          <div className="border border-slate-300 rounded-lg p-2.5 bg-slate-50">
            <span className="text-[10px] font-bold uppercase text-slate-500 block">Total Debt / LTV</span>
            <span className="text-sm font-extrabold text-slate-900 block mt-0.5">
              ${financials.totalDebt.toLocaleString()}
            </span>
            <span className="text-[10px] text-slate-500">{financials.ltv.toFixed(1)}% Portfolio LTV</span>
          </div>
          <div className="border border-slate-300 rounded-lg p-2.5 bg-slate-50">
            <span className="text-[10px] font-bold uppercase text-slate-500 block">Annual NOI</span>
            <span className="text-sm font-extrabold text-slate-900 block mt-0.5">
              ${financials.annualNOI.toLocaleString()}/yr
            </span>
            <span className="text-[10px] text-slate-500">
              ${(financials.monthlyGrossRent - financials.monthlyExpenses).toLocaleString()}/mo pre-debt
            </span>
          </div>
          <div className="border border-slate-300 rounded-lg p-2.5 bg-slate-50">
            <span className="text-[10px] font-bold uppercase text-slate-500 block">Net Cash Flow</span>
            <span className="text-sm font-extrabold text-emerald-700 block mt-0.5">
              ${financials.monthlyNetCashFlow.toLocaleString()}/mo
            </span>
            <span className="text-[10px] text-slate-500">
              ${financials.annualNetCashFlow.toLocaleString()}/yr net
            </span>
          </div>
          <div className="border border-slate-300 rounded-lg p-2.5 bg-slate-50">
            <span className="text-[10px] font-bold uppercase text-slate-500 block">Cap Rate &amp; DSCR</span>
            <span className="text-sm font-extrabold text-blue-800 block mt-0.5">
              {financials.capRate.toFixed(2)}% / {financials.dscr.toFixed(2)}x
            </span>
            <span className="text-[10px] text-slate-500">
              CoC: {financials.isInfinitePortfolioCoC ? '∞' : `${financials.cashOnCash.toFixed(1)}%`}
            </span>
          </div>
        </div>

        {/* Section 1: Schedule of Real Estate Owned (SREO) - Operating Performance & Valuation */}
        <div className="print-avoid-break">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-1.5 border-b border-slate-300 pb-1">
            1. Schedule of Real Estate Owned (SREO) — Valuation, Debt, Equity &amp; Monthly Operating Cash Flow
          </h2>
          <table className="w-full border border-slate-300 text-[11px]">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-left font-bold text-slate-700">
                <th className="py-1.5 px-2">Property Address</th>
                <th className="py-1.5 px-2">Type</th>
                <th className="py-1.5 px-2 text-right">Market Value</th>
                <th className="py-1.5 px-2 text-right">Loan Balance</th>
                <th className="py-1.5 px-2 text-right">Net Equity (LTV)</th>
                <th className="py-1.5 px-2 text-right">75% Cash-Out</th>
                <th className="py-1.5 px-2 text-right">Gross Rent</th>
                <th className="py-1.5 px-2 text-right">OpEx</th>
                <th className="py-1.5 px-2 text-right">Debt P&amp;I</th>
                <th className="py-1.5 px-2 text-right">Net Flow/Mo</th>
                <th className="py-1.5 px-2 text-right">Cap / CoC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {properties.map((p) => {
                const debtBal = p.mortgageBalance || 0;
                const eq = p.currentValue - debtBal;
                const ltv = p.currentValue > 0 ? (debtBal / p.currentValue) * 100 : 0;
                const tap75 = Math.max(0, Math.round(p.currentValue * 0.75 - debtBal));
                const rent = p.monthlyIncome || 0;
                const exp = p.monthlyExpenses || 0;
                const debtPmt = p.mortgagePayment || 0;
                const netMo = rent - exp - debtPmt;
                const noiYr = (rent - exp) * 12;
                const cap = p.currentValue > 0 ? (noiYr / p.currentValue) * 100 : 0;
                const invested = p.downPayment || (p.purchasePrice - debtBal);
                const coc = invested > 0 ? ((netMo * 12) / invested) * 100 : 0;
                const isInf = invested === 0 && netMo > 0;

                return (
                  <tr key={p.id}>
                    <td className="py-1.5 px-2 font-semibold text-slate-900">
                      {p.address}{' '}
                      <span className="font-normal text-slate-500">
                        ({p.city}, {p.state})
                      </span>
                    </td>
                    <td className="py-1.5 px-2 capitalize text-slate-700">{p.propertyType}</td>
                    <td className="py-1.5 px-2 text-right font-medium">${p.currentValue.toLocaleString()}</td>
                    <td className="py-1.5 px-2 text-right text-slate-700">
                      ${debtBal.toLocaleString()}{' '}
                      <span className="text-[10px] text-slate-500">({(p.interestRate || 6.5).toFixed(2)}%)</span>
                    </td>
                    <td className="py-1.5 px-2 text-right font-semibold text-emerald-800">
                      ${eq.toLocaleString()} <span className="text-[10px] text-slate-500">({ltv.toFixed(0)}%)</span>
                    </td>
                    <td className="py-1.5 px-2 text-right font-medium text-blue-800">${tap75.toLocaleString()}</td>
                    <td className="py-1.5 px-2 text-right">${rent.toLocaleString()}</td>
                    <td className="py-1.5 px-2 text-right text-red-700">-${exp.toLocaleString()}</td>
                    <td className="py-1.5 px-2 text-right text-orange-800">-${debtPmt.toLocaleString()}</td>
                    <td className="py-1.5 px-2 text-right font-bold text-emerald-800">
                      {netMo >= 0 ? '+' : ''}${netMo.toLocaleString()}
                    </td>
                    <td className="py-1.5 px-2 text-right">
                      {cap.toFixed(1)}% / {isInf ? '∞' : `${coc.toFixed(1)}%`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 border-t-2 border-slate-400 font-bold text-slate-900">
                <td className="py-2 px-2">PORTFOLIO TOTALS ({properties.length} Assets)</td>
                <td className="py-2 px-2">All</td>
                <td className="py-2 px-2 text-right">${financials.totalValue.toLocaleString()}</td>
                <td className="py-2 px-2 text-right">
                  ${financials.totalDebt.toLocaleString()} ({sensitivityContext.baseRate.toFixed(2)}%)
                </td>
                <td className="py-2 px-2 text-right text-emerald-800">
                  ${financials.totalEquity.toLocaleString()} ({financials.ltv.toFixed(0)}% LTV)
                </td>
                <td className="py-2 px-2 text-right text-blue-800">
                  $
                  {properties
                    .reduce((s, p) => s + Math.max(0, Math.round(p.currentValue * 0.75 - (p.mortgageBalance || 0))), 0)
                    .toLocaleString()}
                </td>
                <td className="py-2 px-2 text-right">${financials.monthlyGrossRent.toLocaleString()}</td>
                <td className="py-2 px-2 text-right text-red-700">-${financials.monthlyExpenses.toLocaleString()}</td>
                <td className="py-2 px-2 text-right text-orange-800">
                  -${financials.monthlyDebtService.toLocaleString()}
                </td>
                <td className="py-2 px-2 text-right text-emerald-800">
                  +${financials.monthlyNetCashFlow.toLocaleString()}/mo
                </td>
                <td className="py-2 px-2 text-right">
                  {financials.capRate.toFixed(1)}% /{' '}
                  {financials.isInfinitePortfolioCoC ? '∞' : `${financials.cashOnCash.toFixed(1)}%`}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Section 2: Interest Rate Shock & Refinance Sensitivity Schedule */}
        <div className="print-avoid-break">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-1.5 border-b border-slate-300 pb-1">
            2. Interest Rate Shock &amp; Refinance Sensitivity Matrix (Active Debt: ${sensitivityContext.scopedDebt.toLocaleString()} @ {sensitivityContext.baseRate.toFixed(2)}% Baseline APR)
          </h2>
          <table className="w-full border border-slate-300 text-[11px]">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-left font-bold text-slate-700">
                <th className="py-1.5 px-2.5">Rate Scenario</th>
                <th className="py-1.5 px-2.5 text-right">Simulated APR</th>
                <th className="py-1.5 px-2.5 text-right">New 30Y Monthly P&amp;I</th>
                <th className="py-1.5 px-2.5 text-right">Annual Debt Service</th>
                <th className="py-1.5 px-2.5 text-right">Annual Net Cash Flow</th>
                <th className="py-1.5 px-2.5 text-right">Lender DSCR</th>
                <th className="py-1.5 px-2.5 text-right">Monthly / Annual Cash Flow Delta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {sensitivityContext.scenarios.map((s) => (
                <tr key={s.delta} className={s.delta === 0 ? 'bg-slate-50 font-bold' : ''}>
                  <td className="py-1.5 px-2.5">{s.label}</td>
                  <td className="py-1.5 px-2.5 text-right font-mono">{s.rate.toFixed(2)}%</td>
                  <td className="py-1.5 px-2.5 text-right">-${Math.round(s.monthlyDebt).toLocaleString()}/mo</td>
                  <td className="py-1.5 px-2.5 text-right">-${Math.round(s.annualDebt).toLocaleString()}/yr</td>
                  <td className="py-1.5 px-2.5 text-right">${Math.round(s.annualCashFlow).toLocaleString()}/yr</td>
                  <td className="py-1.5 px-2.5 text-right font-semibold">{s.dscr.toFixed(2)}x</td>
                  <td className="py-1.5 px-2.5 text-right font-semibold">
                    {s.delta === 0
                      ? 'Current Baseline'
                      : `${s.monthlyDelta > 0 ? '+' : ''}$${Math.round(s.monthlyDelta).toLocaleString()}/mo (${s.cashFlowDelta > 0 ? '+' : ''}$${Math.round(s.cashFlowDelta).toLocaleString()}/yr)`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Section 3: 30-Year Amortization & Equity Growth Projection Milestones */}
        <div className="print-avoid-break">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-1.5 border-b border-slate-300 pb-1">
            3. 30-Year Portfolio Amortization &amp; Wealth Buildup Schedule (3.5% Annual Appreciation Assumption)
          </h2>
          <div className="grid grid-cols-9 gap-1.5">
            {growthProjectionData.map((m) => (
              <div key={m.year} className="border border-slate-300 rounded p-2 text-center bg-slate-50">
                <span className="text-[10px] font-bold uppercase text-slate-500 block">{m.year}</span>
                <span className="text-xs font-extrabold text-emerald-800 block mt-0.5">
                  {formatMilestoneValue(m.equity)}
                </span>
                <span className="text-[9px] text-slate-500 block">
                  Val: {formatMilestoneValue(m.value)}
                </span>
                <span className="text-[9px] text-slate-500 block">
                  Debt: {formatMilestoneValue(m.debt)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Lender Certification Footer */}
        <div className="pt-2 border-t border-slate-300 flex items-center justify-between text-[10px] text-slate-500">
          <span>
            Generated by Propensity Real Estate Intelligence &bull; Verified Portfolio Schedule of Real Estate Owned (SREO)
          </span>
          <span>Confidential Lender &amp; Partner Underwriting Document</span>
        </div>
      </div>
    </div>
  );
}
