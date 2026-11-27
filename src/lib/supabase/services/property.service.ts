/**
 * Property Service
 * 
 * This service provides a unified interface for property data,
 * automatically switching between mock data and Supabase based on
 * the NEXT_PUBLIC_USE_SUPABASE environment variable.
 */

import { isSupabaseEnabled } from '../client';
import { getAllProperties as getSupabaseProperties, getPropertyById as getSupabasePropertyById, type PropertyWithRelations } from '../repositories/properties.repository';
import { properties as mockProperties, getPropertyById as getMockPropertyById } from '../../data';
import { convertOldPropertyToNew } from '../../domain/adapters';
import { 
  calculateTotalROI, 
  calculateMonthlyCashFlow, 
  calculateAppreciation,
  daysBetween
} from '../../domain/computed';
import type { Property as OldProperty } from '../../types';

/**
 * Convert Supabase data to old Property format for backward compatibility
 */
function convertSupabaseToOldProperty(data: PropertyWithRelations): OldProperty {
  const { property, capitalStructure, loans, valuations, loanBalances, leases, expenses } = data;
  
  // Get most recent valuation
  const currentValuation = valuations[0];
  const currentValue = currentValuation?.estimated_value || property.purchase_price;
  
  // Get active loans and their balances
  const activeLoans = loans.filter(l => l.status === 'active');
  const activeLoanBalances = activeLoans.map(loan => {
    const balance = loanBalances.find(lb => lb.loan_id === loan.id);
    return balance?.principal_balance || loan.original_principal;
  });
  const activeLoanPayments = activeLoans.map(loan => loan.monthly_payment);
  
  // Get interest rate from first active loan (most properties have one mortgage)
  const interestRate = activeLoans.length > 0 ? activeLoans[0].interest_rate : undefined;
  
  // Get active lease
  const activeLease = leases.find(l => l.status === 'active');
  const monthlyRent = activeLease?.monthly_rent || 0;
  
  // Calculate monthly expenses
  // Use override if provided, otherwise calculate from expenses table
  const monthlyExpenses = property.monthly_expenses_override !== null && property.monthly_expenses_override !== undefined
    ? property.monthly_expenses_override
    : expenses.filter(e => e.is_recurring).reduce((sum, exp) => sum + exp.amount, 0);
  
  // Calculate appreciation percentage
  const appreciationPercent = Math.round(calculateAppreciation(currentValue, property.purchase_price));
  
  // Calculate time-based metrics for ROI
  const purchaseDate = new Date(property.purchase_date);
  const today = new Date();
  const daysOwned = daysBetween(purchaseDate, today);
  const yearsOwned = daysOwned / 365;
  
  // Get initial investment
  const initialCashInvested = capitalStructure?.cash_invested || property.purchase_price;
  
  // Get previous year value (for now, use purchase price as baseline)
  // TODO: Implement proper historical valuation lookup when we have time-series data
  const previousYearValue = property.purchase_price;
  
  // Get previous year loan balances (use current as approximation)
  // TODO: Implement proper historical balance lookup
  const previousYearLoanBalances = activeLoanBalances;
  
  // Calculate annual cash flow
  const monthlyCashFlow = calculateMonthlyCashFlow(
    monthlyRent,
    monthlyExpenses,
    activeLoanPayments
  );
  const annualCashFlow = monthlyCashFlow * 12;
  
  // Calculate ROI using domain function
  const roi = yearsOwned > 0 ? Math.round(calculateTotalROI(
    annualCashFlow,
    currentValue,
    previousYearValue,
    activeLoanBalances,
    previousYearLoanBalances,
    initialCashInvested
  )) : 0;
  
  const mappedUnits = (data.units || []).map(u => ({
    id: u.id,
    unitNumber: u.unit_number,
    bedrooms: u.bedrooms ?? 0,
    bathrooms: u.bathrooms ?? 1,
    squareFeet: u.square_feet ?? undefined,
    monthlyRent: Number(u.monthly_rent || 0),
    leaseStatus: (u.lease_status as 'occupied' | 'vacant' | 'month-to-month') || 'occupied',
    tenantName: u.tenant_name ?? undefined,
    leaseEndDate: u.lease_end_date ?? undefined,
  }));

  return {
    id: property.id,
    rank: 0, // Will be calculated when sorting
    address: property.address,
    city: property.city,
    state: property.state,
    zipCode: property.zip_code || '',
    currentValue,
    purchasePrice: property.purchase_price,
    purchaseDate,
    monthlyIncome: monthlyRent,
    monthlyExpenses,
    mortgagePayment: activeLoanPayments.reduce((sum, p) => sum + p, 0),
    mortgageBalance: activeLoanBalances.reduce((sum, b) => sum + b, 0),
    downPayment: initialCashInvested,
    interestRate,
    appreciation: appreciationPercent,
    roi,
    propertyType: property.property_type as 'single-family' | 'multi-family' | 'commercial' | 'condo' | 'townhouse',
    numberOfUnits: mappedUnits.length > 0 ? mappedUnits.length : undefined,
    units: mappedUnits.length > 0 ? mappedUnits : undefined,
    bedrooms: property.bedrooms || undefined,
    bathrooms: property.bathrooms || undefined,
    squareFeet: property.square_feet || undefined,
    yearBuilt: property.year_built || undefined,
    ownedSince: purchaseDate.getFullYear(),
    notes: property.notes || undefined,
    imageUrl: property.image_url || undefined,
    lease: activeLease ? {
      type: activeLease.lease_type as 'annual' | 'semi-annual' | 'month-to-month',
      startDate: new Date(activeLease.start_date),
      currentRent: activeLease.monthly_rent,
      reminderDays: activeLease.renewal_reminder_days || 30,
      isVacant: false,
    } : undefined,
  };
}

/**
 * Get all properties:
 * - Signed-in user -> Their personal Supabase properties (0 for brand-new accounts, 6 Michigan properties for owner account)
 * - Beta Demo Mode / Unauthenticated -> 3 realistic fictional sample properties (Austin, Grand Rapids, Raleigh)
 */
export async function getAllProperties(): Promise<OldProperty[]> {
  if (isSupabaseEnabled()) {
    try {
      if (typeof window !== 'undefined') {
        const { supabase } = await import('../client');
        const { data: { session } } = await supabase.auth.getSession();

        // If not signed into an account (e.g. Beta Demo Mode), return the 3 fictional sample properties
        if (!session?.user) {
          return mockProperties;
        }

        const supabaseData = await getSupabaseProperties(session.user.id);
        return supabaseData.map(convertSupabaseToOldProperty);
      }

      // Server-side background job context
      const supabaseData = await getSupabaseProperties();
      return supabaseData.map(convertSupabaseToOldProperty);
    } catch (error) {
      console.error('Error fetching from Supabase, falling back to mock data:', error);
      return mockProperties;
    }
  }
  
  return mockProperties;
}

/**
 * Get property by ID (from Supabase or mock data)
 */
export async function getPropertyById(id: string): Promise<OldProperty | null> {
  // Check if it's one of the 3 fictional demo properties first
  if (id.startsWith('demo-prop-')) {
    return getMockPropertyById(id) || null;
  }

  if (isSupabaseEnabled()) {
    try {
      const supabaseData = await getSupabasePropertyById(id);
      if (!supabaseData) return getMockPropertyById(id) || null;
      return convertSupabaseToOldProperty(supabaseData);
    } catch (error) {
      console.error('Error fetching from Supabase, falling back to mock data:', error);
      return getMockPropertyById(id) || null;
    }
  }
  
  return getMockPropertyById(id) || null;
}

/**
 * Update property (in Supabase or mock data)
 */
export async function updateProperty(id: string, updates: Partial<OldProperty>): Promise<OldProperty | null> {
  if (isSupabaseEnabled()) {
    try {
      const { 
        updateProperty: updateSupabaseProperty,
        getPropertyById: getSupabasePropertyById,
        updateLease
      } = await import('../repositories/properties.repository');
      const { supabase } = await import('../client');
      
      // Fetch property data once if needed for related updates
      const needsPropertyData = 
        updates.monthlyIncome !== undefined || 
        updates.downPayment !== undefined || 
        updates.mortgageBalance !== undefined || 
        updates.mortgagePayment !== undefined ||
        updates.interestRate !== undefined;
      
      const propertyData = needsPropertyData ? await getSupabasePropertyById(id) : null;
      
      // 1. Update property table fields
      const propertyUpdates: any = {};
      
      if (updates.address) propertyUpdates.address = updates.address;
      if (updates.city) propertyUpdates.city = updates.city;
      if (updates.state) propertyUpdates.state = updates.state;
      if (updates.zipCode) propertyUpdates.zip_code = updates.zipCode;
      if (updates.propertyType) propertyUpdates.property_type = updates.propertyType;
      if (updates.bedrooms !== undefined) propertyUpdates.bedrooms = updates.bedrooms;
      if (updates.bathrooms !== undefined) propertyUpdates.bathrooms = updates.bathrooms;
      if (updates.squareFeet !== undefined) propertyUpdates.square_feet = updates.squareFeet;
      if (updates.yearBuilt !== undefined) propertyUpdates.year_built = updates.yearBuilt;
      if (updates.monthlyExpenses !== undefined) propertyUpdates.monthly_expenses_override = updates.monthlyExpenses;
      if (updates.notes !== undefined) propertyUpdates.notes = updates.notes;
      if (updates.imageUrl !== undefined) propertyUpdates.image_url = updates.imageUrl;
      
      if (Object.keys(propertyUpdates).length > 0) {
        await updateSupabaseProperty(id, propertyUpdates);
      }
      
      // 2. Update current valuation if provided (use upsert to handle same-day updates)
      if (updates.currentValue !== undefined) {
        const { error: valuationError } = await supabase
          .from('valuation_snapshots')
          .upsert({
            property_id: id,
            effective_date: new Date().toISOString().split('T')[0],
            estimated_value: updates.currentValue,
            source: 'manual_update',
            confidence: 'high',
          }, {
            onConflict: 'property_id,effective_date,source',
          });
        
        if (valuationError) {
          console.error('Error updating valuation:', valuationError);
          throw new Error('Failed to update valuation');
        }
      }
      
      // 3. Update lease rent if provided
      if (updates.monthlyIncome !== undefined && propertyData) {
        if (propertyData.leases.length > 0) {
          const activeLease = propertyData.leases.find(l => l.status === 'active') || propertyData.leases[0];
          await updateLease(activeLease.id, {
            monthly_rent: updates.monthlyIncome,
          });
        }
      }
      
      // 4. Update capital structure (down payment) if provided
      if (updates.downPayment !== undefined && propertyData?.capitalStructure) {
        const currentLoanAmount = propertyData.capitalStructure.loan_amount;
        const totalAcquisitionCost = propertyData.capitalStructure.total_acquisition_cost;
        
        const { error: capitalError } = await supabase
          .from('capital_structures')
          .update({
            cash_invested: updates.downPayment,
            loan_amount: currentLoanAmount,
            total_acquisition_cost: totalAcquisitionCost,
          })
          .eq('property_id', id);
        
        if (capitalError) {
          console.error('Error updating capital structure:', capitalError);
          throw new Error('Failed to update down payment');
        }
      }
      
      // 5. Update mortgage balance if provided (use upsert for same-day updates)
      if (updates.mortgageBalance !== undefined && propertyData) {
        const activeLoan = propertyData.loans.find(l => l.status === 'active');
        
        if (activeLoan) {
          const { error: balanceError } = await supabase
            .from('loan_balance_snapshots')
            .upsert({
              loan_id: activeLoan.id,
              effective_date: new Date().toISOString().split('T')[0],
              principal_balance: updates.mortgageBalance,
              source: 'manual_update',
            }, {
              onConflict: 'loan_id,effective_date',
            });
          
          if (balanceError) {
            console.error('Error updating loan balance:', balanceError);
            throw new Error('Failed to update mortgage balance');
          }
        }
      }
      
      // 6. Update mortgage payment if provided
      if (updates.mortgagePayment !== undefined && propertyData) {
        const activeLoan = propertyData.loans.find(l => l.status === 'active');
        
        if (activeLoan) {
          const { error: loanError } = await supabase
            .from('loans')
            .update({
              monthly_payment: updates.mortgagePayment,
              updated_at: new Date().toISOString(),
            })
            .eq('id', activeLoan.id);
          
          if (loanError) {
            console.error('Error updating loan payment:', loanError);
            throw new Error('Failed to update mortgage payment');
          }
        }
      }
      
      // 7. Update interest rate if provided
      if (updates.interestRate !== undefined && propertyData) {
        const activeLoan = propertyData.loans.find(l => l.status === 'active');
        
        if (activeLoan) {
          const { error: loanError } = await supabase
            .from('loans')
            .update({
              interest_rate: updates.interestRate,
              updated_at: new Date().toISOString(),
            })
            .eq('id', activeLoan.id);
          
          if (loanError) {
            console.error('Error updating interest rate:', loanError);
            throw new Error('Failed to update interest rate');
          }
        }
      }

      // 8. Update property_units if provided
      if (updates.units && Array.isArray(updates.units)) {
        try {
          await supabase.from('property_units').delete().eq('property_id', id);
          if (updates.units.length > 0) {
            const unitRows = updates.units.map((u: any) => ({
              property_id: id,
              unit_number: u.unitNumber || 'Unit',
              bedrooms: u.bedrooms !== undefined ? Number(u.bedrooms) : null,
              bathrooms: u.bathrooms !== undefined ? Number(u.bathrooms) : null,
              square_feet: u.squareFeet !== undefined ? Number(u.squareFeet) : null,
              monthly_rent: Number(u.monthlyRent || 0),
              lease_status: u.leaseStatus || 'occupied',
              tenant_name: u.tenantName || null,
              lease_end_date: u.leaseEndDate || null,
            }));
            await supabase.from('property_units').insert(unitRows);
          }
        } catch (unitErr) {
          console.warn('Could not sync property_units:', unitErr);
        }
      }
      
      // Fetch and return updated property
      return await getPropertyById(id);
    } catch (error) {
      console.error('Error updating in Supabase:', error);
      throw error;
    }
  }
  
  // Update mock data (in-memory only)
  const mockProperty = getMockPropertyById(id);
  if (!mockProperty) return null;
  
  Object.assign(mockProperty, updates);
  return mockProperty;
}

export interface CreatePropertyInput {
  address: string;
  city: string;
  state: string;
  zipCode?: string;
  propertyType: 'single-family' | 'multi-family' | 'commercial' | 'condo' | 'townhouse';
  numberOfUnits?: number;
  units?: any[];
  purchasePrice: number;
  purchaseDate?: Date | string;
  downPayment?: number;
  currentValue?: number;
  currentEstimatedValue?: number;
  mortgageBalance?: number;
  currentMortgageBalance?: number;
  mortgagePayment?: number;
  monthlyMortgagePayment?: number;
  interestRate?: number;
  monthlyIncome?: number;
  monthlyRent?: number;
  monthlyExpenses?: number;
  bedrooms?: number;
  bathrooms?: number;
  squareFeet?: number;
  yearBuilt?: number;
  notes?: string;
  imageUrl?: string;
}

/**
 * Create a new property (in Supabase or mock data)
 */
export async function createProperty(input: CreatePropertyInput): Promise<OldProperty> {
  const purchaseDate = input.purchaseDate ? new Date(input.purchaseDate) : new Date();
  const purchaseDateStr = purchaseDate.toISOString().split('T')[0];
  const todayStr = new Date().toISOString().split('T')[0];
  
  const purchasePrice = Number(input.purchasePrice);
  const currentValue = Number(input.currentValue ?? input.currentEstimatedValue ?? purchasePrice);
  const mortgageBalance = Number(input.mortgageBalance ?? input.currentMortgageBalance ?? 0);
  const downPayment = Number(input.downPayment ?? (purchasePrice - mortgageBalance));
  const mortgagePayment = Number(input.mortgagePayment ?? input.monthlyMortgagePayment ?? 0);
  const monthlyIncome = Number(input.monthlyIncome ?? input.monthlyRent ?? 0);
  const monthlyExpenses = Number(input.monthlyExpenses ?? 0);
  const interestRate = input.interestRate !== undefined ? Number(input.interestRate) : undefined;

  if (isSupabaseEnabled()) {
    try {
      const { createProperty: createSupabaseProp } = await import('../repositories/properties.repository');
      const { supabase } = await import('../client');
      const { data: { session } } = await supabase.auth.getSession();

      const propertyInsert: any = {
        user_id: session?.user?.id || null,
        address: input.address,
        city: input.city,
        state: input.state,
        zip_code: input.zipCode || null,
        property_type: input.propertyType,
        purchase_price: purchasePrice,
        purchase_date: purchaseDateStr,
        bedrooms: input.bedrooms ? Number(input.bedrooms) : null,
        bathrooms: input.bathrooms ? Number(input.bathrooms) : null,
        square_feet: input.squareFeet ? Number(input.squareFeet) : null,
        year_built: input.yearBuilt ? Number(input.yearBuilt) : null,
        notes: input.notes || null,
        monthly_expenses_override: monthlyExpenses,
      };

      const capitalStructureInsert = {
        cash_invested: downPayment,
        loan_amount: mortgageBalance,
        total_acquisition_cost: purchasePrice,
      };

      const initialValuationInsert = {
        effective_date: todayStr,
        estimated_value: currentValue,
        source: 'manual_entry',
        confidence: 'high',
      };

      let loanInsert: any = undefined;
      let initialLoanBalanceInsert: any = undefined;
      if (mortgageBalance > 0 || mortgagePayment > 0) {
        loanInsert = {
          loan_type: 'conventional',
          original_principal: mortgageBalance,
          origination_date: purchaseDateStr,
          term_months: 360,
          monthly_payment: mortgagePayment,
          interest_rate: interestRate ?? 6.5,
          status: 'active',
        };
        initialLoanBalanceInsert = {
          effective_date: todayStr,
          principal_balance: mortgageBalance,
          source: 'manual_entry',
        };
      }

      let leaseInsert: any = undefined;
      if (monthlyIncome > 0) {
        leaseInsert = {
          lease_type: 'annual',
          start_date: purchaseDateStr,
          monthly_rent: monthlyIncome,
          status: 'active',
        };
      }

      const unitInserts = Array.isArray(input.units) && input.units.length > 0
        ? input.units.map((u: any) => ({
            unit_number: u.unitNumber || 'Unit',
            bedrooms: u.bedrooms !== undefined ? Number(u.bedrooms) : null,
            bathrooms: u.bathrooms !== undefined ? Number(u.bathrooms) : null,
            square_feet: u.squareFeet !== undefined ? Number(u.squareFeet) : null,
            monthly_rent: Number(u.monthlyRent || 0),
            lease_status: u.leaseStatus || 'occupied',
            tenant_name: u.tenantName || null,
            lease_end_date: u.leaseEndDate || null,
          }))
        : undefined;

      const created = await createSupabaseProp({
        property: propertyInsert,
        capitalStructure: capitalStructureInsert,
        initialValuation: initialValuationInsert,
        loan: loanInsert,
        initialLoanBalance: initialLoanBalanceInsert,
        lease: leaseInsert,
        units: unitInserts,
      });

      const converted = convertSupabaseToOldProperty(created);
      if (unitInserts && (!converted.units || converted.units.length === 0)) {
        converted.units = input.units;
        converted.numberOfUnits = input.units?.length;
      }
      return converted;
    } catch (error) {
      console.error('Error creating in Supabase, falling back to mock data:', error);
    }
  }

  // Fallback to in-memory mock data
  const appreciation = Math.round(calculateAppreciation(currentValue, purchasePrice));
  const newId = `prop-${Date.now()}`;
  
  const newProp: OldProperty = {
    id: newId,
    rank: mockProperties.length + 1,
    address: input.address,
    city: input.city,
    state: input.state,
    zipCode: input.zipCode || '',
    currentValue,
    purchasePrice,
    purchaseDate,
    monthlyIncome,
    monthlyExpenses,
    mortgagePayment,
    mortgageBalance,
    downPayment,
    interestRate,
    appreciation,
    roi: 15.0,
    propertyType: input.propertyType,
    numberOfUnits: input.numberOfUnits,
    units: input.units,
    bedrooms: input.bedrooms ? Number(input.bedrooms) : undefined,
    bathrooms: input.bathrooms ? Number(input.bathrooms) : undefined,
    squareFeet: input.squareFeet ? Number(input.squareFeet) : undefined,
    yearBuilt: input.yearBuilt ? Number(input.yearBuilt) : undefined,
    ownedSince: purchaseDate.getFullYear(),
    notes: input.notes,
    lease: monthlyIncome > 0 ? {
      type: 'annual',
      startDate: purchaseDate,
      currentRent: monthlyIncome,
      reminderDays: 30,
      isVacant: false,
    } : undefined,
  };

  mockProperties.unshift(newProp);
  return newProp;
}

/**
 * Delete a property (from Supabase or mock data)
 */
export async function deleteProperty(id: string): Promise<boolean> {
  if (isSupabaseEnabled()) {
    try {
      const { deleteProperty: deleteSupabaseProp } = await import('../repositories/properties.repository');
      await deleteSupabaseProp(id);
      return true;
    } catch (error) {
      console.error('Error deleting from Supabase, removing from mock data:', error);
    }
  }

  const index = mockProperties.findIndex(p => p.id === id);
  if (index !== -1) {
    mockProperties.splice(index, 1);
    return true;
  }
  return false;
}

/**
 * Load the 3 realistic fictional sample properties into a newly registered user's account
 */
export async function seedSamplePropertiesForCurrentUser(): Promise<OldProperty[]> {
  const createdList: OldProperty[] = [];
  for (const sample of mockProperties) {
    const created = await createProperty({
      address: sample.address,
      city: sample.city,
      state: sample.state,
      zipCode: sample.zipCode,
      propertyType: sample.propertyType,
      numberOfUnits: sample.numberOfUnits,
      units: sample.units,
      purchasePrice: sample.purchasePrice,
      purchaseDate: sample.purchaseDate,
      downPayment: sample.downPayment,
      currentValue: sample.currentValue,
      mortgageBalance: sample.mortgageBalance,
      mortgagePayment: sample.mortgagePayment,
      interestRate: sample.interestRate,
      monthlyIncome: sample.monthlyIncome,
      monthlyExpenses: sample.monthlyExpenses,
      bedrooms: sample.bedrooms,
      bathrooms: sample.bathrooms,
      squareFeet: sample.squareFeet,
      yearBuilt: sample.yearBuilt,
      notes: 'Sample portfolio property',
    });
    createdList.push(created);
  }
  return createdList;
}

