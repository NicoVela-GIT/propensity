'use client';

import { TrendingUp, TrendingDown, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface KPICardProps {
  title: string;
  value: string;
  trend?: number;
  trendLabel?: string;
  icon: React.ReactNode;
  iconBgColor?: string;
  onClick?: () => void;
  isActive?: boolean;
  subtitle?: string;
}

export default function KPICard({
  title,
  value,
  trend,
  trendLabel = 'vs last month',
  icon,
  iconBgColor = 'bg-green-500',
  onClick,
  isActive = false,
  subtitle,
}: KPICardProps) {
  const isPositive = trend !== undefined && trend > 0;
  const isNegative = trend !== undefined && trend < 0;
  const showTrend = trend !== undefined;

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={cn(
        'bg-white rounded-xl p-4 sm:p-5 shadow-xs border h-full min-h-[140px] flex flex-col justify-between transition-all duration-200',
        onClick && 'cursor-pointer card-hover hover:border-blue-300',
        isActive
          ? 'border-blue-600 ring-2 ring-blue-500/20 bg-blue-50/10'
          : 'border-gray-100'
      )}
    >
      {/* Top Row: Title + Icon Badge */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider leading-tight flex-1">
          {title}
        </span>
        <div
          className={cn(
            'w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center flex-shrink-0',
            iconBgColor
          )}
        >
          <div className="text-white scale-75 sm:scale-85 flex items-center justify-center">{icon}</div>
        </div>
      </div>

      {/* Middle: Full-width Value (Never Truncated) */}
      <div className="my-1">
        <p className="text-xl sm:text-2xl xl:text-3xl font-extrabold text-gray-900 tracking-tight whitespace-nowrap">
          {value}
        </p>
        {subtitle && (
          <p className="text-[11px] text-gray-500 mt-0.5 truncate">{subtitle}</p>
        )}
      </div>

      {/* Bottom: Trend Indicator + Click Cue */}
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

        {onClick && (
          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-blue-600">
            Details
            <ChevronDown className={cn('w-3.5 h-3.5 transition-transform', isActive && 'rotate-180')} />
          </span>
        )}
      </div>
    </div>
  );
}
