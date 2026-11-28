'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Eye,
  Bell,
  BarChart3,
  DollarSign,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { PropertyDistribution } from '@/lib/types';
import type { AlertWithState } from '@/lib/supabase/repositories/alerts.repository';

interface AlertCardProps {
  alert: AlertWithState;
}

function AlertCard({ alert }: AlertCardProps) {
  const priorityColors = {
    critical: 'bg-red-100 text-red-700',
    high: 'bg-orange-100 text-orange-700',
    medium: 'bg-yellow-100 text-yellow-700',
    low: 'bg-blue-100 text-blue-700',
  };

  const isUnread = !alert.user_state?.is_read;
  const severityColor =
    priorityColors[alert.severity as keyof typeof priorityColors] || priorityColors.medium;

  return (
    <div
      className={cn(
        'bg-white rounded-xl p-3.5 border border-gray-100 hover:border-gray-200 hover:shadow-xs transition-all duration-200',
        isUnread && 'ring-1 ring-blue-200'
      )}
    >
      <div className="flex items-start gap-2.5">
        <div className="shrink-0 mt-0.5">
          <DollarSign className="w-4 h-4 text-green-600" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <h4 className="font-semibold text-gray-900 text-xs leading-tight">
              {alert.title}
              {isUnread && (
                <span className="ml-1.5 inline-block w-1.5 h-1.5 bg-blue-600 rounded-full" />
              )}
            </h4>
            <span
              className={cn(
                'text-[10px] font-semibold px-1.5 py-0.5 rounded capitalize shrink-0',
                severityColor
              )}
            >
              {alert.severity}
            </span>
          </div>
          <p className="text-xs text-gray-600 line-clamp-2 mb-1.5">{alert.description}</p>
          {alert.estimated_value && (
            <div className="text-xs font-semibold text-green-600">
              Est. Value: ${alert.estimated_value.toLocaleString()}/year
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface PropertyDistributionProps {
  data: PropertyDistribution[];
}

function PropertyDistributionCard({ data }: PropertyDistributionProps) {
  return (
    <div className="bg-white rounded-xl p-4 border border-gray-100">
      <div className="flex items-center gap-2 mb-3">
        <BarChart3 className="w-4 h-4 text-blue-600" />
        <h3 className="text-sm font-bold text-gray-900">Property Distribution</h3>
      </div>
      <div className="space-y-2">
        {data.map((item) => (
          <div key={item.type} className="flex items-center justify-between">
            <span className="text-xs text-gray-700">{item.type}</span>
            <span className="bg-gray-100 text-gray-700 text-xs font-semibold px-2 py-0.5 rounded-md">
              {item.count}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

interface RightPanelProps {
  alerts: AlertWithState[];
  propertyDistribution: PropertyDistribution[];
}

const RIGHT_PANEL_KEY = 'propensity_right_panel_collapsed';

export default function RightPanel({ alerts, propertyDistribution }: RightPanelProps) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(RIGHT_PANEL_KEY);
      if (saved === 'true') setCollapsed(true);
    } catch {}
  }, []);

  const toggleCollapsed = (next: boolean) => {
    setCollapsed(next);
    try {
      localStorage.setItem(RIGHT_PANEL_KEY, String(next));
    } catch {}
  };

  if (collapsed) {
    return (
      <div className="sticky top-4 z-20 p-2">
        <button
          type="button"
          onClick={() => toggleCollapsed(false)}
          className="bg-white hover:bg-blue-50 text-gray-700 hover:text-blue-600 border border-gray-200 shadow-sm rounded-xl p-2.5 flex flex-col items-center gap-2 transition-all cursor-pointer"
          title="Open Alerts & Distribution Panel"
        >
          <PanelRightOpen className="w-4 h-4 text-blue-600" />
          <div className="relative">
            <Bell className="w-4 h-4 text-yellow-500" />
            {alerts.length > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-emerald-500 text-white text-[9px] font-bold w-3.5 h-3.5 rounded-full flex items-center justify-center">
                {alerts.length}
              </span>
            )}
          </div>
        </button>
      </div>
    );
  }

  return (
    <aside className="w-76 bg-gray-50 border-l border-gray-200 p-4 h-screen sticky top-0 flex flex-col justify-between overflow-y-auto">
      <div className="space-y-5">
        {/* Recent Alerts Section */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-yellow-500" />
              <h2 className="text-sm font-bold text-gray-900">Recent Alerts</h2>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/alerts"
                className="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                <Eye className="w-3.5 h-3.5" />
                View All ({alerts.length})
              </Link>
              <button
                type="button"
                onClick={() => toggleCollapsed(true)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-800 hover:bg-gray-200/70 transition-colors cursor-pointer"
                title="Minimize right panel"
                aria-label="Minimize right panel"
              >
                <PanelRightClose className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="space-y-2.5">
            {alerts.slice(0, 3).map((alert) => (
              <AlertCard key={alert.id} alert={alert} />
            ))}
          </div>
        </div>

        {/* Property Distribution */}
        <div>
          <PropertyDistributionCard data={propertyDistribution} />
        </div>
      </div>
    </aside>
  );
}
