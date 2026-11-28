'use client';

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import { ChartDataPoint } from '@/lib/types';

export interface PortfolioTrajectoryPoint extends ChartDataPoint {
  equity?: number;
  debt?: number;
}

interface PortfolioChartProps {
  data: PortfolioTrajectoryPoint[];
  title?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    value: number;
    name: string;
    dataKey: string;
    color: string;
  }>;
  label?: string;
}

function CustomTooltip({ active, payload, label }: CustomTooltipProps) {
  if (active && payload && payload.length) {
    const valItem = payload.find((p) => p.dataKey === 'value') || payload[0];
    const eqItem = payload.find((p) => p.dataKey === 'equity');
    return (
      <div className="bg-slate-900 text-white border border-slate-700 rounded-xl shadow-xl p-3 text-xs space-y-1.5">
        <p className="font-semibold text-slate-300 border-b border-slate-700 pb-1">{label}</p>
        {valItem && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-blue-300">Market Value:</span>
            <span className="font-bold tabular-nums">${valItem.value?.toLocaleString()}</span>
          </div>
        )}
        {eqItem && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-emerald-300">Net Equity:</span>
            <span className="font-bold tabular-nums">${eqItem.value?.toLocaleString()}</span>
          </div>
        )}
      </div>
    );
  }
  return null;
}

export default function PortfolioChart({
  data,
  title = 'Portfolio Value & Net Equity Trajectory (Last 12 Months)',
}: PortfolioChartProps) {
  const formatYAxis = (value: number) => {
    if (value >= 1000000) {
      return `$${(value / 1000000).toFixed(2)}M`;
    }
    return `$${(value / 1000).toFixed(0)}K`;
  };

  const hasEquitySeries = data.some((d) => d.equity !== undefined);

  return (
    <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-xs border border-gray-100">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-gray-900">{title}</h2>
            <p className="text-xs text-gray-500">
              Dynamic trajectory computed from your active property acquisitions, valuations, and loan balances
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-blue-600 inline-block" />
            <span className="text-gray-600 font-medium">Market Value</span>
          </div>
          {hasEquitySeries && (
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-emerald-500 inline-block" />
              <span className="text-gray-600 font-medium">Net Equity</span>
            </div>
          )}
        </div>
      </div>

      <div className="h-[280px] w-full min-h-[280px]">
        <ResponsiveContainer width="100%" height="100%" minWidth={280} minHeight={280}>
          <AreaChart data={data} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis
              dataKey="month"
              stroke="#94a3b8"
              fontSize={12}
              tickLine={false}
              axisLine={{ stroke: '#e2e8f0' }}
            />
            <YAxis
              stroke="#94a3b8"
              fontSize={12}
              tickFormatter={formatYAxis}
              tickLine={false}
              axisLine={{ stroke: '#e2e8f0' }}
            />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey="value"
              stroke="#2563eb"
              strokeWidth={2.5}
              fill="#93c5fd"
              fillOpacity={0.2}
            />
            {hasEquitySeries && (
              <Area
                type="monotone"
                dataKey="equity"
                stroke="#10b981"
                strokeWidth={2.5}
                fill="#6ee7b7"
                fillOpacity={0.25}
              />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
