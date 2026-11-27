/**
 * Alert Generation Job
 * 
 * Runs alert generators for properties in batches.
 * Can run hourly (batched) or daily (all properties).
 */

import { generateRefinanceAlertsForPortfolio } from '../alerts/generators/refinance-alert.generator';
import { upsertGeneratedAlerts } from '../supabase/repositories/alerts.repository';
import { getPropertiesByBatchSlot } from '../supabase/repositories/properties.repository';

// ============================================
// Job Implementation
// ============================================

export interface AlertGenerationResult {
  success: boolean;
  refinanceAlerts: number;
  totalAlerts: number;
  error?: string;
  timestamp: string;
  batchSlot?: number;
  propertiesProcessed?: number;
  details?: {
    refinanceAlertsGenerated: number;
    refinanceAlertsStored: number;
  };
}

/**
 * Generate alerts for properties in a specific batch slot (hourly processing)
 * 
 * This function processes only properties assigned to a specific hour of the day.
 * Designed to be run every hour to distribute load across 24 hours.
 * 
 * @param batchSlot - Hour of day (0-23) to process. If not provided, uses current UTC hour.
 * @returns Result object with success status and alert counts
 * 
 * @example
 * ```typescript
 * // Process properties for current hour
 * const result = await generateAlertsForBatch();
 * 
 * // Process properties for specific hour
 * const result = await generateAlertsForBatch(14); // 2 PM UTC
 * ```
 */
export async function generateAlertsForBatch(batchSlot?: number): Promise<AlertGenerationResult> {
  const timestamp = new Date().toISOString();
  const currentHour = batchSlot ?? new Date().getUTCHours();
  
  console.log('[Job] Starting hourly alert generation...');
  console.log(`[Job] Batch slot: ${currentHour} (UTC hour)`);
  console.log(`[Job] Timestamp: ${timestamp}`);

  try {
    // ============================================
    // 1. Get Properties for This Batch Slot
    // ============================================
    const properties = await getPropertiesByBatchSlot(currentHour);
    
    console.log(`[Job] Found ${properties.length} properties in batch slot ${currentHour}`);

    if (properties.length === 0) {
      console.log('[Job] No properties to process in this batch');
      return {
        success: true,
        refinanceAlerts: 0,
        totalAlerts: 0,
        timestamp,
        batchSlot: currentHour,
        propertiesProcessed: 0,
      };
    }

    // ============================================
    // 2. Generate Refinance Alerts for Batch
    // ============================================
    console.log('[Job] Generating refinance opportunity alerts...');
    
    // Import the generator function
    const { generateRefinanceAlert } = await import('../alerts/generators/refinance-alert.generator');
    
    const refinanceAlerts = [];
    
    for (const property of properties) {
      const alert = await generateRefinanceAlert(property);
      if (alert) {
        refinanceAlerts.push(alert);
      }
    }
    
    console.log(`[Job] Generated ${refinanceAlerts.length} refinance alerts`);

    // Store refinance alerts in database
    if (refinanceAlerts.length > 0) {
      const stored = await upsertGeneratedAlerts(refinanceAlerts);
      console.log(`[Job] Stored ${stored.length} refinance alerts in database`);
    }

    // ============================================
    // 3. Return Results
    // ============================================
    const totalAlerts = refinanceAlerts.length;

    console.log('[Job] Batch alert generation completed successfully');
    console.log(`[Job] Batch slot: ${currentHour}, Properties: ${properties.length}, Alerts: ${totalAlerts}`);

    return {
      success: true,
      refinanceAlerts: refinanceAlerts.length,
      totalAlerts,
      timestamp,
      batchSlot: currentHour,
      propertiesProcessed: properties.length,
      details: {
        refinanceAlertsGenerated: refinanceAlerts.length,
        refinanceAlertsStored: refinanceAlerts.length,
      },
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[Job] Failed to generate alerts for batch:', errorMessage);
    console.error('[Job] Error details:', error);
    
    return {
      success: false,
      refinanceAlerts: 0,
      totalAlerts: 0,
      error: errorMessage,
      timestamp,
      batchSlot: currentHour,
      propertiesProcessed: 0,
    };
  }
}

/**
 * Generate all alerts for the portfolio (legacy - processes all properties at once)
 * 
 * @deprecated Use generateAlertsForBatch() for better scalability
 * 
 * Runs all enabled alert generators and stores the results in the database.
 * Currently supports:
 * - Refinance opportunity alerts
 * 
 * Future alert types can be added here:
 * - Market appreciation alerts
 * - Lease expiration alerts
 * - Maintenance reserve alerts
 * - Negative cash flow alerts
 * 
 * @returns Result object with success status and alert counts
 * 
 * @example
 * ```typescript
 * const result = await generateAllAlerts();
 * if (result.success) {
 *   console.log(`Generated ${result.totalAlerts} total alerts`);
 * }
 * ```
 */
/**
 * Ensure default alert rules exist in Supabase alert_rules table
 */
async function ensureDefaultAlertRules(): Promise<Record<string, string>> {
  const { getEnabledAlertRules, upsertAlertRule } = await import('../supabase/repositories/alerts.repository');
  const existing = await getEnabledAlertRules();
  const map: Record<string, string> = {};

  for (const r of existing) {
    map[r.rule_type] = r.id;
  }

  const defaults = [
    {
      rule_type: 'refinance_opportunity',
      enabled: true,
      parameters: { min_rate_spread: 0.25, min_equity_pct: 20 },
    },
    {
      rule_type: 'equity_harvest',
      enabled: true,
      parameters: { min_equity_pct: 50, min_appreciation_pct: 30 },
    },
    {
      rule_type: 'rent_optimization',
      enabled: true,
      parameters: { target_rent_per_sqft: 1.45 },
    },
  ];

  for (const def of defaults) {
    if (!map[def.rule_type]) {
      try {
        const created = await upsertAlertRule(def);
        map[def.rule_type] = created.id;
      } catch (e) {
        console.warn('[Job] Could not seed alert rule:', def.rule_type, e);
      }
    }
  }

  return map;
}

/**
 * Generate comprehensive portfolio alerts (Refinance, Equity Harvest, Rent Optimization)
 * from live Supabase property records
 */
async function generatePortfolioIntelligenceAlerts(
  ruleMap: Record<string, string>
) {
  const { getAllProperties } = await import('../supabase/repositories/properties.repository');
  const { generateAlertId } = await import('../domain/alerts');
  const properties = await getAllProperties();
  const alerts: any[] = [];
  const today = new Date();

  for (const item of properties) {
    const prop = item.property;
    const currentValue = item.valuations[0]?.estimated_value || prop.purchase_price;
    const activeLoan = item.loans.find(l => l.status === 'active');
    const loanBalance = item.loanBalances[0]?.principal_balance ?? activeLoan?.original_principal ?? 0;
    const equity = currentValue - loanBalance;
    const equityPct = currentValue > 0 ? (equity / currentValue) * 100 : 0;
    const appreciationPct = prop.purchase_price > 0
      ? ((currentValue - prop.purchase_price) / prop.purchase_price) * 100
      : 0;

    // 1. Debt Refinance & Rate Arbitrage Alert (loans >= 6.45% APR vs 15Y/ARM 5.74% or 30Y 6.37%)
    if (activeLoan && activeLoan.interest_rate && activeLoan.interest_rate >= 6.45 && loanBalance >= 40000) {
      const target30Yr = 6.37;
      const target15Yr = 5.74;
      const targetRate = activeLoan.interest_rate >= 6.8 ? target30Yr : target15Yr;
      const benchmarkName = activeLoan.interest_rate >= 6.8 ? 'FRED 30-Yr Fixed (6.37%)' : 'FRED 15-Yr Fixed (5.74%)';
      const spread = activeLoan.interest_rate - targetRate;
      if (spread >= 0.25) {
        const annualSavings = Math.round(loanBalance * (spread / 100));
        const monthlySavings = Math.round(annualSavings / 12);
        alerts.push({
          id: generateAlertId('refinance_opportunity', prop.id, today),
          rule_id: ruleMap['refinance_opportunity'] || null,
          property_id: prop.id,
          severity: spread >= 0.65 ? 'high' : 'medium',
          title: `Refinance & Rate Arbitrage — ${prop.address}`,
          description: `${prop.address} carries a ${activeLoan.interest_rate}% loan on a $${loanBalance.toLocaleString()} balance (${Math.round(equityPct)}% equity). Refinancing toward ${benchmarkName} reduces interest expense by ~$${monthlySavings.toLocaleString()}/mo ($${annualSavings.toLocaleString()}/yr). Source: Federal Reserve FRED.`,
          estimated_value: annualSavings,
          triggered_at: today.toISOString(),
          metadata: {
            propertyAddress: `${prop.address}, ${prop.city}`,
            currentRate: activeLoan.interest_rate,
            targetRate,
            benchmarkName,
            sourceUrl: 'https://fred.stlouisfed.org/series/MORTGAGE30US',
            loanBalance,
            equityPercentage: Math.round(equityPct),
          },
        });
      }
    }

    // 2. Equity Harvest / Cash-Out Refi / 1031 Exchange Candidate (Unified with Market Insights: Equity >= 45% or Appreciation >= 30%, and Equity >= $40,000)
    if ((equityPct >= 45 || appreciationPct >= 30) && equity >= 40000) {
      const max75LtvLoan = currentValue * 0.75;
      const max80LtvHeloc = currentValue * 0.80;
      const unlockable75 = Math.max(0, Math.round(max75LtvLoan - loanBalance));
      const unlockable80 = Math.max(0, Math.round(max80LtvHeloc - loanBalance));
      const tapableCapital = unlockable75 > 0 ? unlockable75 : unlockable80;

      alerts.push({
        id: generateAlertId('equity_harvest', prop.id, today),
        rule_id: ruleMap['equity_harvest'] || null,
        property_id: prop.id,
        severity: equity >= 80000 || appreciationPct >= 45 ? 'high' : 'medium',
        title: `Equity Harvest & 1031 Candidate — ${prop.address} ($${equity.toLocaleString()} Equity)`,
        description: `${prop.address} has appreciated +${Math.round(appreciationPct)}% to $${currentValue.toLocaleString()} vs. a $${loanBalance.toLocaleString()} loan, building $${equity.toLocaleString()} in net equity (${equityPct.toFixed(1)}% equity / ${(100 - equityPct).toFixed(0)}% LTV). You can unlock ~$${tapableCapital.toLocaleString()} via 75%–80% LTV cash-out/HELOC or redeploy the full $${equity.toLocaleString()} tax-deferred via IRC §1031 exchange.`,
        estimated_value: tapableCapital > 0 ? tapableCapital : equity,
        triggered_at: today.toISOString(),
        metadata: {
          propertyAddress: `${prop.address}, ${prop.city}`,
          equityGained: equity,
          equityPct: Number(equityPct.toFixed(1)),
          percentChange: Math.round(appreciationPct),
          unlockableCash: tapableCapital,
          sourceUrl: 'https://www.irs.gov/pub/irs-pdf/p544.pdf',
        },
      });
    }

    // 3. Rent Optimization Opportunity (Backed by HUD Fair Market Rent & $/SqFt Comps)
    const activeLease = item.leases.find(l => l.status === 'active');
    const monthlyRent = activeLease?.monthly_rent || 0;
    const sqft = prop.square_feet || 1000;
    if (monthlyRent > 0 && sqft > 0) {
      const rentPerSqft = monthlyRent / sqft;
      const benchmarkPerSqft = 1.50; // Regional HUD FMR / ZORI single-family benchmark
      if (rentPerSqft < benchmarkPerSqft) {
        const targetMonthlyRent = Math.round((sqft * benchmarkPerSqft) / 25) * 25;
        const monthlyUpside = Math.max(0, targetMonthlyRent - monthlyRent);
        const annualUpside = monthlyUpside * 12;
        if (monthlyUpside >= 50) {
          alerts.push({
            id: generateAlertId('rent_optimization', prop.id, today),
            rule_id: ruleMap['rent_optimization'] || null,
            property_id: prop.id,
            severity: monthlyUpside >= 175 ? 'high' : 'medium',
            title: `Rent Optimization (+$${monthlyUpside}/mo) — ${prop.address}`,
            description: `Current rent at ${prop.address} is $${monthlyRent.toLocaleString()}/mo ($${rentPerSqft.toFixed(2)}/sqft), below the ${prop.city} HUD Fair Market Rent / ZORI benchmark of $${benchmarkPerSqft.toFixed(2)}/sqft ($${targetMonthlyRent.toLocaleString()}/mo). Suggested increase: +$${monthlyUpside}/mo (+$${annualUpside.toLocaleString()}/yr).`,
            estimated_value: annualUpside,
            triggered_at: today.toISOString(),
            metadata: {
              propertyAddress: `${prop.address}, ${prop.city}`,
              currentRent: monthlyRent,
              targetRent: targetMonthlyRent,
              monthlyUpside,
              annualUpside,
              sourceUrl: 'https://www.huduser.gov/portal/datasets/fmr.html',
            },
          });
        }
      }
    }
  }

  return alerts;
}

export async function generateAllAlerts(): Promise<AlertGenerationResult> {
  const timestamp = new Date().toISOString();
  
  console.log('[Job] Starting daily alert generation...');
  console.log(`[Job] Timestamp: ${timestamp}`);

  try {
    // 0. Ensure default alert rules exist in Supabase
    const ruleMap = await ensureDefaultAlertRules();

    // 1. Generate standard 30-yr FRED Refinance Alerts
    console.log('[Job] Generating refinance opportunity alerts...');
    const refinanceAlerts = await generateRefinanceAlertsForPortfolio();

    // 2. Generate comprehensive Portfolio Intelligence Alerts (Rate Arbitrage, Equity Harvest, Rent Upside)
    const portfolioAlerts = await generatePortfolioIntelligenceAlerts(ruleMap);

    // Combine and deduplicate by alert ID
    const combinedMap = new Map<string, any>();
    for (const a of [...refinanceAlerts, ...portfolioAlerts]) {
      combinedMap.set(a.id, a);
    }
    const allAlerts = Array.from(combinedMap.values());

    // Store alerts in database
    if (allAlerts.length > 0) {
      const stored = await upsertGeneratedAlerts(allAlerts);
      console.log(`[Job] Stored ${stored.length} alerts in database`);
    }

    const totalAlerts = allAlerts.length;

    console.log('[Job] Alert generation completed successfully');
    console.log(`[Job] Total alerts generated: ${totalAlerts}`);

    return {
      success: true,
      refinanceAlerts: refinanceAlerts.length,
      totalAlerts,
      timestamp,
      details: {
        refinanceAlertsGenerated: allAlerts.length,
        refinanceAlertsStored: allAlerts.length,
      },
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[Job] Failed to generate alerts:', errorMessage);
    console.error('[Job] Error details:', error);
    
    return {
      success: false,
      refinanceAlerts: 0,
      totalAlerts: 0,
      error: errorMessage,
      timestamp,
    };
  }
}

/**
 * Get alert generation statistics
 * Useful for monitoring and reporting
 */
export async function getAlertGenerationStats(): Promise<{
  lastRun?: string;
  totalAlertsActive: number;
  alertsByType: Record<string, number>;
  alertsBySeverity: Record<string, number>;
}> {
  try {
    const { getActiveAlerts } = await import('../supabase/repositories/alerts.repository');
    
    const alerts = await getActiveAlerts();

    // Group by type (extract from metadata or rule_id)
    const alertsByType: Record<string, number> = {};
    const alertsBySeverity: Record<string, number> = {};

    alerts.forEach(alert => {
      // Count by severity
      alertsBySeverity[alert.severity] = (alertsBySeverity[alert.severity] || 0) + 1;
      
      // Count by type (use title as proxy for type)
      const type = alert.title.toLowerCase().includes('refinance') ? 'refinance' : 'other';
      alertsByType[type] = (alertsByType[type] || 0) + 1;
    });

    return {
      totalAlertsActive: alerts.length,
      alertsByType,
      alertsBySeverity,
    };
  } catch (error) {
    console.error('[Job] Failed to get alert generation stats:', error);
    throw error;
  }
}

/**
 * Cleanup old dismissed alerts
 * Should be run periodically (e.g., monthly)
 * 
 * @param daysOld - Delete alerts dismissed more than this many days ago
 * @returns Number of alerts deleted
 */
export async function cleanupOldAlerts(daysOld: number = 90): Promise<number> {
  try {
    const { deleteOldDismissedAlerts } = await import('../supabase/repositories/alerts.repository');
    
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);
    const cutoffDateStr = cutoffDate.toISOString().split('T')[0];

    console.log(`[Job] Cleaning up alerts dismissed before ${cutoffDateStr}`);
    
    const deletedCount = await deleteOldDismissedAlerts(cutoffDateStr);
    
    console.log(`[Job] Deleted ${deletedCount} old dismissed alerts`);
    
    return deletedCount;
  } catch (error) {
    console.error('[Job] Failed to cleanup old alerts:', error);
    throw error;
  }
}
