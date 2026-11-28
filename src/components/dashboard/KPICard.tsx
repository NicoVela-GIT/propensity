'use client';

import { TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import MetricInfoTooltip from '@/components/ui/metric-info-tooltip';

interface KPICardProps {
  title: string;
  value: string;
  trend?: number;
  trendLabel?: string;
  icon: React.ReactNode;
  iconBgColor?: string;
  subtitle?: string;
  tooltip?: {
    title: string;
    formula?: string;
    description: string;
    align?: 'left' | 'center' | 'right';
  };
}

export default function KPICard({
  title,
  value,
  trend,
  trendLabel = 'vs last month',
  icon,
  iconBgColor = 'bg-green-500',
  subtitle,
  tooltip,
}: KPICardProps) {
  const isPositive = trend !== undefined && trend > 0;
  const isNegative = trend !== undefined && trend < 0;
  const showTrend = trend !== undefined;

  return (
    <div className="bg-white rounded-xl p-4 sm:p-5 shadow-xs border border-gray-100 h-full min-h-[140px] flex flex-col justify-between transition-all duration-200">
      {/* Top Row: Title + Info Tooltip + Icon Badge */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5 flex-1 min-w-0">
          <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider leading-tight">
            {title}
          </span>
          {tooltip && (
            <MetricInfoTooltip
              title={tooltip.title}
              formula={tooltip.formula}
              description={tooltip.description}
              align={tooltip.align || 'left'}
            />
          )}
        </div>
        <div
          className={cn(
            'w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center flex-shrink-0',
            iconBgColor
          )}
        >
          <div className="text-white scale-75 sm:scale-85 flex items-center justify-center">{icon}</div>
        </div>
      </div>

      {/* Middle: Full-width Value */}
      <div className="my-1">
        <p className="text-xl sm:text-2xl xl:text-3xl font-extrabold text-gray-900 tracking-tight whitespace-nowrap">
          {value}
        </p>
        {subtitle && (
          <p className="text-[11px] text-gray-500 mt-0.5 truncate">{subtitle}</p>
        )}
      </div>

      {/* Bottom: Trend Indicator */}
      <div className="mt-2 pt-2 border-t border-gray-100 flex items-center justify-between gap-1.5 flex-wrap text-xs">
        <div className="flex items-center gap-1.5">
          {showTrend ? (
            <>
              <div className="flex items-center gap-1">
                {isPositive && (
                  <TrendingUp className="w-3.5 h-3.5 text-green-600 flex-shrink-0" />
                )}
                {isNegative && (
                  <TrendingDown className="w-3.5 h-3.5 text-red-600 flex-shrink-0" />
                )}
                <span
                  className={cn(
                    'font-semibold',
                    isPositive && 'text-green-600',
                    isNegative && 'text-red-600',
                    !isPositive && !isNegative && 'text-gray-500'
                  )}
                >
                  {isPositive && '+'}
                  {trend}%
                </span>
              </div>
              <span className="text-gray-400 text-[11px] sm:text-xs truncate">{trendLabel}</span>
            </>
          ) : (
            <span className="text-gray-400 text-[11px]">Stable</span>
          )}
        </div>
      </div>
    </div>
  );
}
