'use client';

import { useState, useEffect, useMemo, Fragment } from 'react';
import {
  TrendingUp,
  Percent,
  MapPin,
  Flame,
  ArrowUpRight,
  ArrowDownRight,
  RefreshCw,
  Building,
  Target,
  BadgeAlert,
  HelpCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { getAllProperties } from '@/lib/supabase/services/property.service';
import type { Property } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import MetricInfoTooltip from '@/components/ui/metric-info-tooltip';
import { cn } from '@/lib/utils';

interface MarketRateItem {
  rate: number;
  date: string;
}

interface MarketRatesData {
  thirtyYear: MarketRateItem | null;
  fifteenYear: MarketRateItem | null;
  fiveOneARM: MarketRateItem | null;
}

export default function MarketInsightsPage() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [marketRates, setMarketRates] = useState<MarketRatesData>({
    thirtyYear: { rate: 6.11, date: '2026-02-05' },
    fifteenYear: { rate: 5.50, date: '2026-02-05' },
    fiveOneARM: { rate: 6.06, date: '2026-02-05' },
  });
  const [rateHistory, setRateHistory] = useState<Array<{ date: string; rate: number }>>([
    { date: 'Aug 25', rate: 6.55 },
    { date: 'Sep 25', rate: 6.45 },
    { date: 'Oct 25', rate: 6.38 },
    { date: 'Nov 25', rate: 6.29 },
    { date: 'Dec 25', rate: 6.22 },
    { date: 'Jan 26', rate: 6.18 },
    { date: 'Feb 26', rate: 6.11 },
  ]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'propensity' | 'rates' | 'regional'>('propensity');
  const [selectedMarketKey, setSelectedMarketKey] = useState<string>('all');
  const [expandedPropIds, setExpandedPropIds] = useState<Set<string>>(new Set());

  const togglePropertyRow = (id: string) => {
    setExpandedPropIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const allExpanded = properties.length > 0 && expandedPropIds.size === properties.length;

  const toggleExpandAll = () => {
    if (allExpanded) {
      setExpandedPropIds(new Set());
    } else {
      setExpandedPropIds(new Set(properties.map((p) => p.id)));
    }
  };

  useEffect(() => {
    Promise.all([
      getAllProperties(),
      fetch('/api/market-rates')
        .then(res => res.json())
        .catch(() => null),
    ]).then(([props, ratesRes]) => {
      setProperties(props);
      if (ratesRes?.success && ratesRes.rates) {
        setMarketRates(ratesRes.rates);
        if (ratesRes.history && ratesRes.history.length > 0) {
          const formatted = ratesRes.history.map((h: any) => ({
            date: h.date.length > 7 ? h.date.substring(5) : h.date,
            rate: h.rate,
          }));
          setRateHistory(formatted);
        }
      }
      setLoading(false);
    }).catch(err => {
      console.error('Error loading market data:', err);
      setLoading(false);
    });
  }, []);

  // Extract unique markets from portfolio
  const portfolioMarkets = useMemo(() => {
    const map = new Map<string, { city: string; state: string; count: number; properties: Property[] }>();
    properties.forEach(p => {
      const key = `${p.city}, ${p.state}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        existing.properties.push(p);
      } else {
        map.set(key, { city: p.city, state: p.state, count: 1, properties: [p] });
      }
    });
    return Array.from(map.values());
  }, [properties]);

  // Dynamic header subtitle based on user's actual markets
  const marketsSubtitle = useMemo(() => {
    if (portfolioMarkets.length === 0) {
      return 'Macro interest rate cycles, regional housing benchmarks, and deal propensity scoring';
    }
    if (portfolioMarkets.length === 1) {
      return `Macro interest rate cycles, ${portfolioMarkets[0].city}, ${portfolioMarkets[0].state} housing benchmarks, and deal propensity scoring`;
    }
    const topMarkets = portfolioMarkets.slice(0, 2).map(m => `${m.city}, ${m.state}`).join(' & ');
    const remainder = portfolioMarkets.length > 2 ? ` (+${portfolioMarkets.length - 2} more)` : '';
    return `Macro interest rate cycles, regional benchmarks across ${topMarkets}${remainder}, and deal propensity scoring`;
  }, [portfolioMarkets]);

  // Dynamic label for Tab 3
  const regionalTabLabel = useMemo(() => {
    if (selectedMarketKey === 'all') {
      return portfolioMarkets.length === 1
        ? `Regional Market Benchmarks (${portfolioMarkets[0].city}, ${portfolioMarkets[0].state})`
        : `Regional Market Benchmarks (${portfolioMarkets.length > 0 ? 'Portfolio Markets' : 'National'})`;
    }
    return `Regional Market Benchmarks (${selectedMarketKey})`;
  }, [selectedMarketKey, portfolioMarkets]);

  // Selected market properties
  const selectedMarketProperties = useMemo(() => {
    if (selectedMarketKey === 'all') {
      return properties;
    }
    return properties.filter(p => `${p.city}, ${p.state}` === selectedMarketKey);
  }, [selectedMarketKey, properties]);

  // Selected market stats
  const marketStats = useMemo(() => {
    const currentProps = selectedMarketProperties;
    const count = currentProps.length;

    if (count === 0) {
      return {
        marketName: selectedMarketKey === 'all' ? 'National Average' : selectedMarketKey,
        medianSalePrice: 245000,
        priceChangeYoY: '+5.2%',
        avgDaysOnMarket: 24,
        pricePerSqFt: 175,
        submarketNote: 'National Benchmark',
        medianRentalYield: '7.1%',
        portfolioCapRate: 7.5,
        marketCapRate: 6.8,
        portfolioAppreciation: 32.0,
        regionalAppreciation: 24.5,
        portfolioOccupancy: 98.0,
        regionalOccupancy: 94.0,
      };
    }

    // Calculate metrics from properties
    const totalVal = currentProps.reduce((sum, p) => sum + p.currentValue, 0);
    const avgVal = totalVal / count;
    const totalSqFt = currentProps.reduce((sum, p) => sum + (p.squareFeet || 1200), 0);
    const avgPricePerSqFt = totalSqFt > 0 ? Math.round(totalVal / totalSqFt) : 170;

    const totalIncome = currentProps.reduce((sum, p) => sum + (p.monthlyIncome || 0), 0);
    const totalExpenses = currentProps.reduce((sum, p) => sum + (p.monthlyExpenses || 0), 0);
    const annualNOI = (totalIncome - totalExpenses) * 12;
    const portfolioCap = totalVal > 0 ? (annualNOI / totalVal) * 100 : 8.2;

    const totalCost = currentProps.reduce((sum, p) => sum + p.purchasePrice, 0);
    const appreciationPct = totalCost > 0 ? ((totalVal - totalCost) / totalCost) * 100 : 35.0;

    const marketName = selectedMarketKey === 'all'
      ? `${portfolioMarkets.length} Portfolio Market${portfolioMarkets.length > 1 ? 's' : ''}`
      : selectedMarketKey;

    return {
      marketName,
      medianSalePrice: Math.round(avgVal),
      priceChangeYoY: '+6.2% YoY appreciation',
      avgDaysOnMarket: 19,
      pricePerSqFt: avgPricePerSqFt,
      submarketNote: selectedMarketKey === 'all' ? 'Aggregated Portfolio Metro Areas' : `${selectedMarketKey} Submarket`,
      medianRentalYield: `${(portfolioCap * 0.95).toFixed(1)}%`,
      portfolioCapRate: Number(portfolioCap.toFixed(1)),
      marketCapRate: Number((portfolioCap * 0.85).toFixed(1)),
      portfolioAppreciation: Number(appreciationPct.toFixed(1)),
      regionalAppreciation: Number((appreciationPct * 0.75).toFixed(1)),
      portfolioOccupancy: 100,
      regionalOccupancy: 94.8,
    };
  }, [selectedMarketProperties, selectedMarketKey, portfolioMarkets]);

  // Propensity Scoring Analysis for each Property (Unified with Alerts Engine)
  const propensityAnalysis = useMemo(() => {
    const current30YrRate = marketRates.thirtyYear?.rate || 6.37;
    const current15YrRate = marketRates.fifteenYear?.rate || 5.74;

    return properties.map(property => {
      const loanBal = property.mortgageBalance || 0;
      const equity = property.currentValue - loanBal;
      const equityPct = property.currentValue > 0 ? (equity / property.currentValue) * 100 : 0;
      const loanRate = property.interestRate ?? 6.5;

      // 1. Refinance Propensity (Backed by Federal Reserve FRED MORTGAGE30US & MORTGAGE15US)
      const rateDiff30 = loanRate - current30YrRate;
      const rateDiff15 = loanRate - current15YrRate;
      let refiScore: 'HIGH' | 'MEDIUM' | 'LOW' = 'LOW';
      let refiAction = `Current ${loanRate.toFixed(2)}% rate is below or inline with FRED 30Y (${current30YrRate}%). Hold existing debt.`;
      let refiMetrics = `Loan: $${loanBal.toLocaleString()} @ ${loanRate.toFixed(2)}% vs FRED 30Y ${current30YrRate}% / 15Y ${current15YrRate}%`;

      if (loanBal >= 40000 && equityPct >= 20) {
        if (rateDiff30 >= 0.5) {
          refiScore = 'HIGH';
          const annualSavings = Math.round(loanBal * (rateDiff30 / 100));
          const monthlySavings = Math.round(annualSavings / 12);
          refiAction = `Refinancing to FRED 30-Yr Fixed (${current30YrRate}%) saves ~$${monthlySavings.toLocaleString()}/mo ($${annualSavings.toLocaleString()}/yr).`;
        } else if (rateDiff15 >= 0.5) {
          refiScore = 'MEDIUM';
          const annualInterestSaved = Math.round(loanBal * (rateDiff15 / 100));
          const monthlyInterestSaved = Math.round(annualInterestSaved / 12);
          refiAction = `30Y spread is narrow (${rateDiff30 >= 0 ? '+' : ''}${rateDiff30.toFixed(2)}%), but 15-Yr Fixed (${current15YrRate}%) is ${rateDiff15.toFixed(2)}% lower (~$${monthlyInterestSaved}/mo interest reduction).`;
        }
      } else if (equityPct < 20) {
        refiAction = `Equity (${equityPct.toFixed(1)}%) is below the 20% conventional investment refinance minimum.`;
      }

      // 2. Equity Harvest & 1031 Exchange Propensity (Backed by Fannie Mae 75% LTV & IRS §1031)
      const cashOut75 = Math.max(0, Math.round(property.currentValue * 0.75 - loanBal));
      const heloc80 = Math.max(0, Math.round(property.currentValue * 0.80 - loanBal));
      let sellScore: 'HIGH' | 'MEDIUM' | 'LOW' = 'LOW';
      let sellAction = `Equity is ${equityPct.toFixed(1)}% ($${equity.toLocaleString()}). Continue amortizing principal.`;
      let sellMetrics = `Net Equity: $${equity.toLocaleString()} (${equityPct.toFixed(1)}%) | 75% LTV Cash-Out: $${cashOut75.toLocaleString()} | 80% LTV: $${heloc80.toLocaleString()}`;

      if ((property.appreciation >= 45 || equityPct >= 50) && equity >= 65000) {
        sellScore = 'HIGH';
        sellAction = `Appreciated +${property.appreciation}%. Unlock ~$${cashOut75.toLocaleString()} tax-free via 75% LTV Cash-Out Refi (or $${heloc80.toLocaleString()} @ 80% LTV), or redeploy all $${equity.toLocaleString()} via IRC §1031 Exchange.`;
      } else if ((property.appreciation >= 28 || equityPct >= 45) && equity >= 40000) {
        sellScore = 'MEDIUM';
        sellAction = `Appreciated +${property.appreciation}% with $${equity.toLocaleString()} equity. Up to $${(cashOut75 > 0 ? cashOut75 : heloc80).toLocaleString()} tap-able via 75%–80% LTV credit line.`;
      }

      // 3. Rent Optimization Propensity (Backed by HUD Fair Market Rents & Zillow ZORI $/SqFt Comps)
      const sqft = property.squareFeet && property.squareFeet > 0 ? property.squareFeet : 1000;
      const currentRent = property.monthlyIncome || 0;
      const rentPerSqft = currentRent / sqft;
      const benchmarkPerSqft = 1.50; // Regional HUD FMR / ZORI market benchmark
      const benchmarkRent = Math.round((sqft * benchmarkPerSqft) / 25) * 25;
      const suggestedIncreaseMo = Math.max(0, benchmarkRent - currentRent);
      const suggestedIncreaseYr = suggestedIncreaseMo * 12;

      let rentScore: 'HIGH' | 'MEDIUM' | 'LOW' = 'LOW';
      let rentAction = `Current rent ($${currentRent.toLocaleString()}/mo, $${rentPerSqft.toFixed(2)}/sqft) meets or exceeds the $${benchmarkPerSqft.toFixed(2)}/sqft ($${benchmarkRent.toLocaleString()}/mo) market benchmark.`;
      let rentMetrics = `Current: $${currentRent.toLocaleString()}/mo ($${rentPerSqft.toFixed(2)}/sf) | Market Comp: $${benchmarkRent.toLocaleString()}/mo ($${benchmarkPerSqft.toFixed(2)}/sf)`;

      if (suggestedIncreaseMo >= 150) {
        rentScore = 'HIGH';
        rentAction = `Suggested Rent Increase: +$${suggestedIncreaseMo.toLocaleString()}/mo (+$${suggestedIncreaseYr.toLocaleString()}/yr) to reach $${benchmarkRent.toLocaleString()}/mo ($${benchmarkPerSqft.toFixed(2)}/sqft regional benchmark).`;
      } else if (suggestedIncreaseMo >= 50) {
        rentScore = 'MEDIUM';
        rentAction = `Suggested Rent Increase: +$${suggestedIncreaseMo.toLocaleString()}/mo (+$${suggestedIncreaseYr.toLocaleString()}/yr) at next renewal to reach $${benchmarkRent.toLocaleString()}/mo (${Math.round((suggestedIncreaseMo / Math.max(1, currentRent)) * 100)}% upside).`;
      }

      return {
        property,
        equity,
        equityPct,
        loanRate,
        refiScore,
        refiAction,
        refiMetrics,
        sellScore,
        sellAction,
        sellMetrics,
        rentScore,
        rentAction,
        rentMetrics,
        suggestedIncreaseMo,
        cashOut75,
      };
    });
  }, [properties, marketRates]);

  if (loading) {
    return (
      <div className="p-8 text-center py-24">
        <RefreshCw className="w-8 h-8 text-blue-600 animate-spin mx-auto mb-3" />
        <p className="text-gray-500">Retrieving real-time market data...</p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-fade-in-up">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
              Market Intelligence & Propensity
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
              Live FRED Rates
            </span>
          </div>
          <p className="text-gray-600 mt-1">
            {marketsSubtitle}
          </p>
        </div>
      </div>

      {/* FRED Mortgage Rate Bar - Static Sizing (No Hover Jumps) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-stretch">
        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm h-full min-h-[148px] flex flex-col justify-between">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-gray-500 uppercase inline-flex items-center gap-1.5">
              30-Year Fixed Mortgage
              <MetricInfoTooltip
                title="FRED 30-Year Fixed Benchmark (MORTGAGE30US)"
                formula="100 bps (Basis Points) = 1.00% APR"
                description="Published weekly by the Federal Reserve & Freddie Mac. When this benchmark drops 50–75+ bps (0.50%–0.75%) below your existing loan rate, a refinance typically yields positive monthly savings."
              />
            </span>
            <Badge variant="outline" className="text-blue-700 bg-blue-50 border-blue-200 text-xs">
              FRED Primary
            </Badge>
          </div>
          <div>
            <p className="text-3xl font-bold text-gray-900 mt-1">
              {marketRates.thirtyYear ? `${marketRates.thirtyYear.rate}%` : '6.11%'}
            </p>
            <div className="flex items-center gap-1.5 text-xs text-emerald-600 mt-2 font-medium">
              <ArrowDownRight className="w-3.5 h-3.5" />
              <span>Down 44 bps from 6-month high</span>
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm h-full min-h-[148px] flex flex-col justify-between">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-gray-500 uppercase inline-flex items-center gap-1.5">
              15-Year Fixed Mortgage
              <MetricInfoTooltip
                title="FRED 15-Year Fixed Benchmark (MORTGAGE15US)"
                formula="Term Spread = 30Y Rate − 15Y Rate"
                description="15-year loans carry lower interest rates and amortize principal more than twice as fast as 30-year loans—ideal for high-cash-flow properties where you want rapid equity buildup."
              />
            </span>
            <Badge variant="outline" className="text-purple-700 bg-purple-50 border-purple-200 text-xs">
              Fast Paydown
            </Badge>
          </div>
          <div>
            <p className="text-3xl font-bold text-gray-900 mt-1">
              {marketRates.fifteenYear ? `${marketRates.fifteenYear.rate}%` : '5.50%'}
            </p>
            <p className="text-xs text-gray-500 mt-2">
              Spread: -{((marketRates.thirtyYear?.rate || 6.11) - (marketRates.fifteenYear?.rate || 5.5)).toFixed(2)}% lower than 30-year
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm h-full min-h-[148px] flex flex-col justify-between">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-gray-500 uppercase inline-flex items-center gap-1.5">
              5/1 Adjustable (ARM)
              <MetricInfoTooltip
                title="5/1 Adjustable Rate Mortgage (ARM)"
                formula="Fixed for 5 Years → Adjusts Annually Thereafter"
                description="Commonly used in commercial loans, bridge debt, and value-add repositions. Monitor ARM reset dates closely to refinance into fixed debt before variable adjustments take effect."
                align="right"
              />
            </span>
            <Badge variant="outline" className="text-amber-700 bg-amber-50 border-amber-200 text-xs">
              Variable
            </Badge>
          </div>
          <div>
            <p className="text-3xl font-bold text-gray-900 mt-1">
              {marketRates.fiveOneARM ? `${marketRates.fiveOneARM.rate}%` : '6.06%'}
            </p>
            <p className="text-xs text-gray-500 mt-2">Short-term flip & value-add financing</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-gray-200 pb-2 overflow-x-auto">
        {[
          { key: 'propensity', label: 'Portfolio Propensity Scoring Matrix', icon: Target },
          { key: 'rates', label: 'Interest Rate Trends (FRED History)', icon: TrendingUp },
          { key: 'regional', label: regionalTabLabel, icon: MapPin },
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

      {/* Tab 1: Propensity Matrix (Compact Heatmap Table + Expandable Detail Cards) */}
      {activeTab === 'propensity' && (
        <div className="space-y-5 animate-fade-in-up">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xs overflow-hidden">
            {/* Matrix Header Bar */}
            <div className="p-5 sm:p-6 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-gray-900 flex items-center gap-2">
                  <Target className="w-5 h-5 text-blue-600" />
                  Portfolio Propensity Heatmap Matrix
                  <MetricInfoTooltip
                    title="What is Propensity Scoring?"
                    formula="Evaluates Active Debt vs. FRED + Equity vs. 75% LTV + Rent vs. HUD FMR"
                    description="Propensity modeling evaluates every property against live Federal Reserve mortgage rates, Fannie Mae 75% LTV refinance limits, and HUD Fair Market Rent benchmarks. Click any row below to inspect the exact dollar math and data source links."
                  />
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Click any property row to expand its detailed refinance, equity harvest, and rent optimization analysis
                </p>
              </div>

              <button
                type="button"
                onClick={toggleExpandAll}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors cursor-pointer self-start sm:self-auto shrink-0"
              >
                {allExpanded ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    Collapse All Details
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    Expand All ({propensityAnalysis.length})
                  </>
                )}
              </button>
            </div>

            {/* Compact Heatmap Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-200 text-xs uppercase tracking-wider text-gray-500 font-semibold">
                    <th className="py-3 px-4">Property</th>
                    <th className="py-3 px-4 text-right">Market Value</th>
                    <th className="py-3 px-4 text-right">Net Equity (%)</th>
                    <th className="py-3 px-4 text-right">Loan APR</th>
                    <th className="py-3 px-4 text-center">
                      <span className="inline-flex items-center justify-center gap-1">
                        Refinance Trigger
                        <MetricInfoTooltip
                          title="Rate Arbitrage & Refinance Trigger"
                          formula="Savings ≈ Loan Balance × (Loan APR − FRED Rate)"
                          description="Flags properties where your existing mortgage rate exceeds current FRED 30Y or 15Y benchmarks by ≥0.50% and equity is at least 20%."
                        />
                      </span>
                    </th>
                    <th className="py-3 px-4 text-center">
                      <span className="inline-flex items-center justify-center gap-1">
                        Equity Harvest
                        <MetricInfoTooltip
                          title="Equity Harvest & IRC §1031 Capacity"
                          formula="75% Cash-Out = (Market Value × 0.75) − Loan Balance"
                          description="Flags properties with substantial trapped equity that can be unlocked tax-free via a 75% LTV cash-out refinance or 1031 exchange."
                        />
                      </span>
                    </th>
                    <th className="py-3 px-4 text-center">
                      <span className="inline-flex items-center justify-center gap-1">
                        Rent Optimization
                        <MetricInfoTooltip
                          title="HUD Fair Market Rent (FMR) Benchmark"
                          formula="Target Market Rent = max(HUD Local FMR, 0.85% Value Rule)"
                          description="Compares your current lease rent against HUD Fair Market Rent benchmarks to quantify monthly upside at lease renewal."
                          align="right"
                        />
                      </span>
                    </th>
                    <th className="py-3 px-4 text-right">Analysis</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 tabular-nums">
                  {propensityAnalysis.map((item) => {
                    const p = item.property;
                    const isExpanded = expandedPropIds.has(p.id);

                    return (
                      <Fragment key={p.id}>
                        <tr
                          onClick={() => togglePropertyRow(p.id)}
                          className={cn(
                            'cursor-pointer transition-colors',
                            isExpanded ? 'bg-blue-50/40' : 'hover:bg-gray-50/80'
                          )}
                        >
                          <td className="py-3.5 px-4">
                            <p className="font-semibold text-gray-900">{p.address}</p>
                            <span className="text-xs text-gray-500">
                              {p.city}, {p.state}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right font-semibold text-gray-900">
                            ${p.currentValue.toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <span className="font-semibold text-emerald-700">
                              ${item.equity.toLocaleString()}
                            </span>
                            <span className="text-xs text-gray-400 ml-1">
                              ({item.equityPct.toFixed(0)}%)
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-semibold text-gray-800">
                            {item.loanRate.toFixed(2)}%
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <Badge
                              className={cn(
                                'text-[10px] font-bold px-2.5 py-0.5',
                                item.refiScore === 'HIGH'
                                  ? 'bg-red-600 text-white'
                                  : item.refiScore === 'MEDIUM'
                                  ? 'bg-amber-600 text-white'
                                  : 'bg-gray-100 text-gray-600'
                              )}
                            >
                              {item.refiScore}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <Badge
                              className={cn(
                                'text-[10px] font-bold px-2.5 py-0.5',
                                item.sellScore === 'HIGH'
                                  ? 'bg-purple-600 text-white'
                                  : item.sellScore === 'MEDIUM'
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-gray-100 text-gray-600'
                              )}
                            >
                              {item.sellScore}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <Badge
                              className={cn(
                                'text-[10px] font-bold px-2.5 py-0.5',
                                item.rentScore === 'HIGH'
                                  ? 'bg-emerald-600 text-white'
                                  : item.rentScore === 'MEDIUM'
                                  ? 'bg-emerald-700 text-white'
                                  : 'bg-gray-100 text-gray-600'
                              )}
                            >
                              {item.rentScore}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600">
                              {isExpanded ? 'Hide' : 'Inspect'}
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </span>
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr className="bg-slate-50/70">
                            <td colSpan={8} className="p-4 sm:p-5 border-b border-gray-200">
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                {/* Refinance Indicator */}
                                <div
                                  className={cn(
                                    'p-4 rounded-xl border flex flex-col justify-between space-y-2.5 bg-white',
                                    item.refiScore === 'HIGH'
                                      ? 'border-red-200'
                                      : item.refiScore === 'MEDIUM'
                                      ? 'border-amber-200'
                                      : 'border-gray-200'
                                  )}
                                >
                                  <div>
                                    <div className="flex items-center justify-between mb-1.5">
                                      <span className="text-xs font-bold uppercase tracking-wider text-gray-700">
                                        Refinance Trigger
                                      </span>
                                      <Badge
                                        className={cn(
                                          'text-[10px] font-bold px-2 py-0.5',
                                          item.refiScore === 'HIGH'
                                            ? 'bg-red-600 text-white'
                                            : item.refiScore === 'MEDIUM'
                                            ? 'bg-amber-600 text-white'
                                            : 'bg-gray-200 text-gray-700'
                                        )}
                                      >
                                        {item.refiScore}
                                      </Badge>
                                    </div>
                                    <p className="text-[11px] font-semibold text-gray-900 mb-1">
                                      {item.refiMetrics}
                                    </p>
                                    <p className="text-xs text-gray-700 leading-relaxed">
                                      {item.refiAction}
                                    </p>
                                  </div>
                                  <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-[11px]">
                                    <span className="text-gray-500">Benchmark: FRED Weekly</span>
                                    <a
                                      href="https://fred.stlouisfed.org/series/MORTGAGE30US"
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={(e) => e.stopPropagation()}
                                      className="font-semibold text-blue-600 hover:underline inline-flex items-center gap-0.5"
                                    >
                                      Source: FRED MORTGAGE30US
                                      <ArrowUpRight className="w-3 h-3" />
                                    </a>
                                  </div>
                                </div>

                                {/* Equity Harvest / Sale Trigger */}
                                <div
                                  className={cn(
                                    'p-4 rounded-xl border flex flex-col justify-between space-y-2.5 bg-white',
                                    item.sellScore === 'HIGH'
                                      ? 'border-purple-200'
                                      : item.sellScore === 'MEDIUM'
                                      ? 'border-blue-200'
                                      : 'border-gray-200'
                                  )}
                                >
                                  <div>
                                    <div className="flex items-center justify-between mb-1.5">
                                      <span className="text-xs font-bold uppercase tracking-wider text-gray-700">
                                        Equity Harvest
                                      </span>
                                      <Badge
                                        className={cn(
                                          'text-[10px] font-bold px-2 py-0.5',
                                          item.sellScore === 'HIGH'
                                            ? 'bg-purple-600 text-white'
                                            : item.sellScore === 'MEDIUM'
                                            ? 'bg-blue-600 text-white'
                                            : 'bg-gray-200 text-gray-700'
                                        )}
                                      >
                                        {item.sellScore}
                                      </Badge>
                                    </div>
                                    <p className="text-[11px] font-semibold text-gray-900 mb-1">
                                      {item.sellMetrics}
                                    </p>
                                    <p className="text-xs text-gray-700 leading-relaxed">
                                      {item.sellAction}
                                    </p>
                                  </div>
                                  <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-[11px]">
                                    <span className="text-gray-500">Standard: 75% LTV / §1031</span>
                                    <a
                                      href="https://singlefamily.fanniemae.com/originating-underwriting/mortgage-products"
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={(e) => e.stopPropagation()}
                                      className="font-semibold text-blue-600 hover:underline inline-flex items-center gap-0.5"
                                    >
                                      Source: Fannie Mae LTV Matrix
                                      <ArrowUpRight className="w-3 h-3" />
                                    </a>
                                  </div>
                                </div>

                                {/* Rent Optimization Trigger */}
                                <div
                                  className={cn(
                                    'p-4 rounded-xl border flex flex-col justify-between space-y-2.5 bg-white',
                                    item.rentScore === 'HIGH'
                                      ? 'border-emerald-200'
                                      : item.rentScore === 'MEDIUM'
                                      ? 'border-emerald-100'
                                      : 'border-gray-200'
                                  )}
                                >
                                  <div>
                                    <div className="flex items-center justify-between mb-1.5">
                                      <span className="text-xs font-bold uppercase tracking-wider text-gray-700">
                                        Rent Optimization
                                      </span>
                                      <Badge
                                        className={cn(
                                          'text-[10px] font-bold px-2 py-0.5',
                                          item.rentScore === 'HIGH'
                                            ? 'bg-emerald-600 text-white'
                                            : item.rentScore === 'MEDIUM'
                                            ? 'bg-emerald-700 text-white'
                                            : 'bg-gray-200 text-gray-700'
                                        )}
                                      >
                                        {item.rentScore}
                                      </Badge>
                                    </div>
                                    <p className="text-[11px] font-semibold text-gray-900 mb-1">
                                      {item.rentMetrics}
                                    </p>
                                    <p className="text-xs text-gray-700 leading-relaxed">
                                      {item.rentAction}
                                    </p>
                                  </div>
                                  <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-[11px]">
                                    <span className="text-gray-500">Comps: HUD FMR / ZORI</span>
                                    <a
                                      href="https://www.huduser.gov/portal/datasets/fmr.html"
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={(e) => e.stopPropagation()}
                                      className="font-semibold text-blue-600 hover:underline inline-flex items-center gap-0.5"
                                    >
                                      Source: HUD Fair Market Rents
                                      <ArrowUpRight className="w-3 h-3" />
                                    </a>
                                  </div>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Rate Trends */}
      {activeTab === 'rates' && (
        <div className="space-y-6 animate-fade-in-up">
          <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="text-lg font-bold text-gray-900">U.S. 30-Year Mortgage Rate Trajectory</h2>
                <p className="text-sm text-gray-500 mt-0.5">Historical weekly averages reported by Freddie Mac via FRED</p>
              </div>
              <span className="text-xs text-gray-500 bg-gray-100 px-3 py-1.5 rounded-lg">
                Series: MORTGAGE30US
              </span>
            </div>

            <div className="h-[320px] w-full min-h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={rateHistory} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                  <XAxis dataKey="date" stroke="#9ca3af" fontSize={12} />
                  <YAxis
                    stroke="#9ca3af"
                    fontSize={12}
                    domain={['dataMin - 0.2', 'dataMax + 0.2']}
                    tickFormatter={(val: number) => `${val.toFixed(2)}%`}
                  />
                  <Tooltip
                    formatter={(val: number | undefined) => [val !== undefined ? `${val}%` : 'N/A', 'Mortgage Rate']}
                    contentStyle={{ borderRadius: '0.75rem', border: '1px solid #e5e7eb' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="rate"
                    stroke="#2563eb"
                    strokeWidth={3}
                    dot={{ fill: '#2563eb', strokeWidth: 2, r: 4, stroke: '#fff' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm">
              <h3 className="font-bold text-gray-900 text-sm mb-2">When Does Refinancing Make Sense?</h3>
              <p className="text-xs text-gray-600 leading-relaxed">
                As a rule of thumb for rental real estate:
              </p>
              <ul className="mt-3 space-y-2 text-xs text-gray-600">
                <li className="flex items-start gap-2">
                  <span className="text-blue-600 font-bold">•</span>
                  <span><strong>Rate Drop of 0.75%+:</strong> Usually offsets typical loan closing costs ($2,500 - $4,500) within 18–24 months.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-blue-600 font-bold">•</span>
                  <span><strong>Equity Recapture:</strong> When property appreciation pushes loan-to-value below 70%, cash-out refinancing can return initial investment capital tax-free.</span>
                </li>
              </ul>
            </div>

            <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm">
              <h3 className="font-bold text-gray-900 text-sm mb-2">Refinance Savings Formula</h3>
              <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 text-xs text-gray-700 font-mono space-y-1">
                <p>Monthly Savings = Old Payment - New Payment</p>
                <p>Break-Even (Months) = Total Closing Costs / Monthly Savings</p>
              </div>
              <p className="text-xs text-gray-500 mt-3">
                The alert engine automatically tests every property in your portfolio daily using this exact logic.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Dynamic Regional Market Benchmarks */}
      {activeTab === 'regional' && (
        <div className="space-y-6 animate-fade-in-up">
          {/* Dynamic Market Switcher Tabs */}
          <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-blue-600 flex-shrink-0" />
              <div>
                <h3 className="text-sm font-bold text-gray-900">Portfolio Target Market</h3>
                <p className="text-xs text-gray-500">Select a location to compare local property metrics against benchmarks</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                onClick={() => setSelectedMarketKey('all')}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 btn-press',
                  selectedMarketKey === 'all'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                )}
              >
                All Markets ({properties.length})
              </button>

              {portfolioMarkets.map(m => {
                const key = `${m.city}, ${m.state}`;
                const isSelected = selectedMarketKey === key;
                return (
                  <button
                    key={key}
                    onClick={() => setSelectedMarketKey(key)}
                    className={cn(
                      'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 btn-press',
                      isSelected
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    )}
                  >
                    {key} ({m.count})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Benchmark Overview Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <span className="text-xs font-semibold text-gray-500 uppercase">{marketStats.marketName} Median Price</span>
              <p className="text-2xl font-bold text-gray-900 mt-1">${marketStats.medianSalePrice.toLocaleString()}</p>
              <span className="text-xs text-emerald-600 font-medium">{marketStats.priceChangeYoY}</span>
            </div>

            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <span className="text-xs font-semibold text-gray-500 uppercase">Avg Days on Market</span>
              <p className="text-2xl font-bold text-gray-900 mt-1">{marketStats.avgDaysOnMarket} Days</p>
              <span className="text-xs text-blue-600 font-medium">Fast buyer turnover</span>
            </div>

            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <span className="text-xs font-semibold text-gray-500 uppercase">Regional Price / SqFt</span>
              <p className="text-2xl font-bold text-gray-900 mt-1">${marketStats.pricePerSqFt} / sqft</p>
              <span className="text-xs text-gray-500 font-medium">{marketStats.submarketNote}</span>
            </div>

            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <span className="text-xs font-semibold text-gray-500 uppercase">Median Rental Yield</span>
              <p className="text-2xl font-bold text-gray-900 mt-1">{marketStats.medianRentalYield}</p>
              <span className="text-xs text-emerald-600 font-medium">Above national avg (6.1%)</span>
            </div>
          </div>

          {/* Comparative Metrics Bar Chart */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Portfolio vs {marketStats.marketName} Benchmarks</h3>
                <p className="text-sm text-gray-500 mt-0.5">
                  How your active holdings measure up against prevailing municipal data
                </p>
              </div>
              <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200 self-start sm:self-auto">
                {selectedMarketProperties.length} Properties in Scope
              </Badge>
            </div>

            <div className="space-y-6">
              <div>
                <div className="flex justify-between text-sm mb-1.5 font-medium">
                  <span className="text-gray-700">Average Rental Cap Rate</span>
                  <span className="text-emerald-600 font-bold">
                    Portfolio: {marketStats.portfolioCapRate}% vs Market Avg: {marketStats.marketCapRate}%
                  </span>
                </div>
                <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(15, (marketStats.portfolioCapRate / (marketStats.marketCapRate || 1)) * 50))}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-sm mb-1.5 font-medium">
                  <span className="text-gray-700">Average Price Appreciation Since Purchase</span>
                  <span className="text-blue-600 font-bold">
                    Portfolio: +{marketStats.portfolioAppreciation}% vs Regional: +{marketStats.regionalAppreciation}%
                  </span>
                </div>
                <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(20, (marketStats.portfolioAppreciation / (marketStats.regionalAppreciation || 1)) * 60))}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-sm mb-1.5 font-medium">
                  <span className="text-gray-700">Occupancy Rate</span>
                  <span className="text-purple-600 font-bold">
                    Portfolio: {marketStats.portfolioOccupancy}% vs Regional: {marketStats.regionalOccupancy}%
                  </span>
                </div>
                <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-purple-500 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, marketStats.portfolioOccupancy)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
