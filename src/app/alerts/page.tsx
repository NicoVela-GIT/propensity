'use client';

import { useState, useMemo, useEffect, useCallback } from 'react';
import { 
  Bell, 
  Eye, 
  AlertTriangle, 
  DollarSign, 
  RefreshCw, 
  TrendingUp, 
  Calendar,
  X,
  CheckCircle2,
  RotateCcw,
  Sparkles
} from 'lucide-react';
import { alerts as fallbackAlerts } from '@/lib/data';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import type { AlertWithState } from '@/lib/supabase/repositories/alerts.repository';

const DISMISSED_STORAGE_KEY = 'propensity_dismissed_alert_ids';
const READ_STORAGE_KEY = 'propensity_read_alert_ids';

// Map fallback static alerts to AlertWithState shape
function mapFallbackAlerts(): AlertWithState[] {
  return fallbackAlerts.map(a => ({
    id: a.id,
    rule_id: a.type,
    property_id: null,
    severity: a.priority === 'high' ? 'critical' : a.priority === 'medium' ? 'high' : 'medium',
    title: a.title,
    description: a.description,
    estimated_value: a.estimatedValue || a.equityGained || null,
    action_deadline: a.actionDeadline ? a.actionDeadline.toISOString() : null,
    metadata: {
      equityGained: a.equityGained,
      percentChange: a.percentChange,
      propertyAddress: a.propertyAddress,
    },
    triggered_at: a.createdAt.toISOString(),
    created_at: a.createdAt.toISOString(),
    user_state: {
      alert_id: a.id,
      is_read: a.isRead,
      is_dismissed: false,
      dismissed_at: null,
      created_at: a.createdAt.toISOString(),
      updated_at: a.createdAt.toISOString(),
    },
  }));
}

import { useAuth } from '@/components/auth/AuthProvider';
import { getAllProperties } from '@/lib/supabase/services/property.service';
import { getActiveAlerts } from '@/lib/supabase/repositories/alerts.repository';
import { generateAllAlerts } from '@/lib/jobs/generate-alerts';

export default function AlertsPage() {
  const { user } = useAuth();
  const [alerts, setAlerts] = useState<AlertWithState[]>([]);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'unread' | 'urgent' | 'read' | 'dismissed'>('all');
  const [severityFilter, setSeverityFilter] = useState('all');

  // Load persisted user state from localStorage on client mount
  useEffect(() => {
    try {
      const storedDismissed = localStorage.getItem(DISMISSED_STORAGE_KEY);
      if (storedDismissed) {
        setDismissedIds(new Set(JSON.parse(storedDismissed)));
      }
      const storedRead = localStorage.getItem(READ_STORAGE_KEY);
      if (storedRead) {
        setReadIds(new Set(JSON.parse(storedRead)));
      }
    } catch (e) {
      console.warn('Could not read alert state from localStorage', e);
    }
  }, []);

  const fetchAlerts = useCallback(async () => {
    try {
      // If not signed in (Beta Demo Mode), show alerts for the 3 fictional sample properties
      if (!user) {
        setAlerts(mapFallbackAlerts());
        setLoading(false);
        return;
      }

      const [userProps, allDbAlerts] = await Promise.all([
        getAllProperties(),
        getActiveAlerts(),
      ]);
      const ownedIds = new Set(userProps.map((p: { id: string }) => p.id));

      const filtered = allDbAlerts.filter(
        (a: AlertWithState) => a.property_id && ownedIds.has(a.property_id)
      );
      setAlerts(filtered);
    } catch (err) {
      console.error('Error fetching alerts:', err);
      setAlerts(!user ? mapFallbackAlerts() : []);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      // Trigger live generation job using authenticated session
      await generateAllAlerts();
      // Re-fetch active alerts
      await fetchAlerts();
    } catch (error) {
      console.error('Error triggering alert generation:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const handleMarkRead = async (id: string) => {
    setReadIds(prev => {
      const updated = new Set(prev).add(id);
      try {
        localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(Array.from(updated)));
      } catch (e) {
        console.warn('Failed to save read alerts to localStorage', e);
      }
      return updated;
    });

    try {
      await fetch(`/api/alerts/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mark_read' }),
      });
    } catch (error) {
      console.error('Failed to mark alert as read on server:', error);
    }
  };

  const handleDismiss = async (id: string) => {
    setDismissedIds(prev => {
      const updated = new Set(prev).add(id);
      try {
        localStorage.setItem(DISMISSED_STORAGE_KEY, JSON.stringify(Array.from(updated)));
      } catch (e) {
        console.warn('Failed to save dismissed alerts to localStorage', e);
      }
      return updated;
    });

    try {
      await fetch(`/api/alerts/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'dismiss' }),
      });
    } catch (error) {
      console.error('Failed to dismiss alert on server:', error);
    }
  };

  const handleRestore = async (id: string) => {
    setDismissedIds(prev => {
      const updated = new Set(prev);
      updated.delete(id);
      try {
        localStorage.setItem(DISMISSED_STORAGE_KEY, JSON.stringify(Array.from(updated)));
      } catch (e) {
        console.warn('Failed to save restored alert to localStorage', e);
      }
      return updated;
    });

    try {
      await fetch(`/api/alerts/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'undismiss' }),
      });
    } catch (error) {
      console.error('Failed to undismiss alert on server:', error);
    }
  };

  // Merge server alerts with client-persisted read and dismissed states
  const processedAlerts = useMemo(() => {
    return alerts.map(alert => {
      const isDismissed = dismissedIds.has(alert.id) || alert.user_state?.is_dismissed;
      const isRead = readIds.has(alert.id) || alert.user_state?.is_read;

      return {
        ...alert,
        user_state: {
          alert_id: alert.id,
          is_read: !!isRead,
          is_dismissed: !!isDismissed,
          dismissed_at: alert.user_state?.dismissed_at || null,
          created_at: alert.user_state?.created_at || alert.created_at,
          updated_at: alert.user_state?.updated_at || alert.created_at,
        },
      };
    });
  }, [alerts, dismissedIds, readIds]);

  // Active (non-dismissed) alerts
  const activeAlerts = useMemo(() => {
    return processedAlerts.filter(a => !a.user_state?.is_dismissed);
  }, [processedAlerts]);

  // Dismissed alerts
  const dismissedAlertsList = useMemo(() => {
    return processedAlerts.filter(a => a.user_state?.is_dismissed);
  }, [processedAlerts]);

  // KPI Calculations
  const counts = useMemo(() => {
    const total = activeAlerts.length;
    const unread = activeAlerts.filter(a => !a.user_state?.is_read).length;
    const urgent = activeAlerts.filter(a => a.severity === 'critical' || a.severity === 'high').length;
    const read = activeAlerts.filter(a => !!a.user_state?.is_read).length;
    const dismissed = dismissedAlertsList.length;
    const totalPotentialSavings = activeAlerts.reduce((sum, a) => sum + (a.estimated_value || 0), 0);

    return { total, unread, urgent, read, dismissed, totalPotentialSavings };
  }, [activeAlerts, dismissedAlertsList]);

  // Filter alerts based on active tab and severity
  const visibleAlerts = useMemo(() => {
    if (activeTab === 'dismissed') {
      return dismissedAlertsList;
    }

    return activeAlerts.filter(alert => {
      const isRead = !!alert.user_state?.is_read;

      if (activeTab === 'unread' && isRead) return false;
      if (activeTab === 'read' && !isRead) return false;
      if (activeTab === 'urgent' && alert.severity !== 'critical' && alert.severity !== 'high') return false;

      if (severityFilter !== 'all' && alert.severity !== severityFilter) return false;

      return true;
    });
  }, [activeAlerts, dismissedAlertsList, activeTab, severityFilter]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 animate-fade-in-up">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
            Investment & Portfolio Alerts
          </h1>
          <p className="text-gray-600 mt-1 text-sm">
            Automated signals for refinance opportunities, rate movements, and equity triggers
          </p>
        </div>

        {/* Action Controls & Relocated Identified Value Pill */}
        <div className="flex items-center gap-3 self-start md:self-auto flex-wrap">
          {counts.totalPotentialSavings > 0 && (
            <div className="flex items-center gap-2.5 px-4 py-2 bg-emerald-50 border border-emerald-200/80 rounded-xl shadow-xs">
              <div className="p-1.5 bg-emerald-600 text-white rounded-lg">
                <DollarSign className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">Identified Value</p>
                <p className="text-base font-extrabold text-emerald-900 leading-tight">
                  +${counts.totalPotentialSavings.toLocaleString()}
                  <span className="text-xs font-normal text-emerald-700 ml-1">/yr</span>
                </p>
              </div>
            </div>
          )}

          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-gray-700 font-medium hover:bg-gray-50 transition-colors btn-press shadow-sm"
          >
            <RefreshCw className={cn('w-4 h-4', refreshing && 'animate-spin text-blue-600')} />
            {refreshing ? 'Scanning...' : 'Refresh & Scan'}
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-200 pb-4 animate-fade-in-up">
        {/* Filter Tabs with Live Pill Badges */}
        <div className="flex items-center gap-2 flex-wrap">
          {[
            { key: 'all', label: 'All Alerts', count: counts.total },
            { key: 'unread', label: 'Unread', count: counts.unread },
            { key: 'urgent', label: 'High Priority', count: counts.urgent },
            { key: 'read', label: 'Reviewed', count: counts.read },
            { key: 'dismissed', label: 'Dismissed', count: counts.dismissed },
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              className={cn(
                'flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-all duration-200 btn-press',
                activeTab === tab.key
                  ? 'bg-gray-900 text-white shadow-xs'
                  : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
              )}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span className={cn(
                  'px-2 py-0.5 rounded-full text-xs font-bold',
                  activeTab === tab.key ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-600'
                )}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Dropdown Severity Filter */}
        {activeTab !== 'dismissed' && (
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="text-xs font-medium text-gray-500">Severity:</span>
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        )}
      </div>

      {/* Alerts List */}
      {loading ? (
        <div className="text-center py-20 bg-white rounded-xl border border-gray-100 shadow-xs">
          <RefreshCw className="w-8 h-8 text-blue-500 animate-spin mx-auto mb-3" />
          <p className="text-gray-600 text-sm">Loading alerts...</p>
        </div>
      ) : visibleAlerts.length > 0 ? (
        <div className="space-y-3.5">
          {visibleAlerts.map((alert) => {
            const isUnread = !alert.user_state?.is_read;
            const isCritical = alert.severity === 'critical' || alert.severity === 'high';
            const isDismissed = !!alert.user_state?.is_dismissed;

            return (
              <div
                key={alert.id}
                className={cn(
                  'bg-white rounded-xl border p-5 shadow-xs hover:shadow-sm transition-all duration-200',
                  isUnread && !isDismissed ? 'border-blue-200 ring-1 ring-blue-100' : 'border-gray-100',
                  isDismissed && 'opacity-65 bg-gray-50/60'
                )}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 flex-1 min-w-0">
                    <div className={cn(
                      'p-2.5 rounded-xl flex-shrink-0',
                      isCritical ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'
                    )}>
                      {isCritical ? (
                        <AlertTriangle className="w-5 h-5" />
                      ) : (
                        <TrendingUp className="w-5 h-5" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <h3 className="text-base font-semibold text-gray-900">
                          {alert.title}
                        </h3>
                        <Badge
                          variant={isCritical ? 'destructive' : 'secondary'}
                          className="capitalize text-xs"
                        >
                          {alert.severity}
                        </Badge>
                        {isUnread && !isDismissed && (
                          <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs font-semibold rounded-md">
                            New
                          </span>
                        )}
                      </div>

                      <p className="text-sm text-gray-600 mb-3 leading-relaxed">
                        {alert.description}
                      </p>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>
                            {new Date(alert.triggered_at).toLocaleDateString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </span>
                        </div>
                        {alert.action_deadline && (
                          <div className="flex items-center gap-1.5 text-orange-600 font-medium">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>
                              Deadline: {new Date(alert.action_deadline).toLocaleDateString()}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right side actions & value */}
                  <div className="flex flex-col items-end gap-3 flex-shrink-0">
                    <div className="flex items-center gap-1">
                      {isDismissed ? (
                        <button
                          onClick={() => handleRestore(alert.id)}
                          className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Restore alert"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Restore
                        </button>
                      ) : (
                        <>
                          {isUnread && (
                            <button
                              onClick={() => handleMarkRead(alert.id)}
                              className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                              title="Mark as read"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => handleDismiss(alert.id)}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Dismiss alert"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>

                    {alert.estimated_value && (
                      <div className="bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-100 text-right">
                        <p className="text-[10px] text-emerald-700 font-bold uppercase">Upside</p>
                        <p className="text-sm font-extrabold text-emerald-800">
                          +${alert.estimated_value.toLocaleString()}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-16 bg-white rounded-xl border border-gray-100 shadow-xs animate-fade-in-up">
          <div className="bg-gray-100 p-4 rounded-full w-fit mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8 text-emerald-600" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-1">
            {activeTab === 'dismissed' ? 'No dismissed alerts' : 'No alerts matching this filter'}
          </h3>
          <p className="text-gray-500 text-sm max-w-md mx-auto mb-5">
            {activeTab === 'dismissed'
              ? 'Alerts you dismiss will appear here so you can review or restore them at any time.'
              : activeTab !== 'all' || severityFilter !== 'all'
              ? 'Try adjusting your filters or checking other tabs.'
              : 'All active alerts have been reviewed or dismissed. Your portfolio is up to date.'}
          </p>
          {activeTab !== 'all' && (
            <button
              onClick={() => {
                setActiveTab('all');
                setSeverityFilter('all');
              }}
              className="px-4 py-2 bg-gray-900 text-white rounded-lg text-xs font-semibold hover:bg-gray-800 transition-colors"
            >
              Show All Alerts
            </button>
          )}
        </div>
      )}
    </div>
  );
}
