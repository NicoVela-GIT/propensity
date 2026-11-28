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
  footerText?: string;
  footerTextColor?: string;
  badgeText?: string;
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
  iconBgColor = 'bg-blue-600',
  subtitle,
  footerText,
  footerTextColor = 'text-gray-500',
  badgeText,
  tooltip,
}: KPICardProps) {
  const isPositive = trend !== undefined && trend > 0;
  const isNegative = trend !== undefined && trend < 0;
  const showTrend = trend !== undefined;

  return (
    <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-xs border border-gray-100 h-full min-h-[148px] flex flex-col justify-between transition-all duration-200">
      {/* Top Row: Fixed Single-Line Title + Info Tooltip on Left, Uniform Icon Badge on Right */}
      <div className="h-8 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 min-w-0">
          <span className="text-xs font-bold text-gray-500 uppercase tracking-wider whitespace-nowrap truncate">
            {title}
          </span>
          {tooltip && (
            <MetricInfoTooltip
              title={tooltip.title}
              formula={tooltip.formula}
              description={tooltip.description}
              align={tooltip.align}
            />
          )}
        </div>
        <div
          className={cn(
            'w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-2xs',
            iconBgColor
          )}
        >
          <div className="text-white scale-75 flex items-center justify-center">{icon}</div>
        </div>
      </div>

      {/* Middle Row: Value + Fixed-Height Subtitle */}
      <div className="my-2">
        <p className="text-2xl sm:text-[26px] font-extrabold text-gray-900 tracking-tight tabular-nums leading-tight whitespace-nowrap">
          {value}
        </p>
        <p className="text-xs text-gray-500 mt-1 truncate h-4 leading-4">
          {subtitle || '\u00A0'}
        </p>
      </div>

      {/* Bottom Row: Uniform Divider & Trend / Status Footer */}
      <div className="pt-2.5 mt-auto border-t border-gray-100 flex items-center justify-between gap-1.5 text-xs min-h-[28px]">
        <div className="flex items-center gap-1.5 min-w-0">
          {showTrend ? (
            <>
              <div className="flex items-center gap-1 shrink-0">
                {isPositive && <TrendingUp className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                {isNegative && <TrendingDown className="w-3.5 h-3.5 text-red-600 shrink-0" />}
                <span
                  className={cn(
                    'font-bold tabular-nums',
                    isPositive && 'text-emerald-600',
                    isNegative && 'text-red-600',
                    !isPositive && !isNegative && 'text-gray-500'
                  )}
                >
                  {isPositive && '+'}
                  {trend}%
                </span>
              </div>
              <span className="text-gray-400 text-[11px] truncate">{trendLabel}</span>
            </>
          ) : footerText ? (
            <span className={cn('text-[11px] font-semibold truncate', footerTextColor)}>
              {footerText}
            </span>
          ) : (
            <span className="text-gray-400 text-[11px]">Active Metric</span>
          )}
        </div>

        {badgeText && (
          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 shrink-0">
            {badgeText}
          </span>
        )}
      </div>
    </div>
  );
}
