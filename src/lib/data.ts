import { Property, PortfolioMetrics, Alert, ChartDataPoint, PropertyDistribution } from './types';

// Sample portfolio metrics for Beta Demo Mode (3 fictional properties)
export const portfolioMetrics: PortfolioMetrics = {
  totalValue: 1470000,
  totalEquity: 685000,
  monthlyCashFlow: 3690,
  averageROI: 19.8,
  propertiesOwned: 3,
  trends: {
    totalValue: 11.4,
    totalEquity: 9.6,
    monthlyCashFlow: 6.2,
    averageROI: 2.8,
    propertiesOwned: 1,
  },
};

// Realistic fictional sample properties for Beta Tester Demo Mode
export const properties: Property[] = [
  {
    id: 'demo-prop-1',
    rank: 1,
    address: '412 South Congress Ave',
    city: 'Austin',
    state: 'TX',
    zipCode: '78704',
    currentValue: 465000,
    purchasePrice: 340000,
    purchaseDate: new Date('2022-04-15'),
    monthlyIncome: 3450,
    monthlyExpenses: 620,
    mortgagePayment: 1830,
    mortgageBalance: 268000,
    downPayment: 72000,
    interestRate: 7.35,
    appreciation: 36.8,
    roi: 24.5,
    propertyType: 'single-family',
    bedrooms: 3,
    bathrooms: 2,
    squareFeet: 1680,
    yearBuilt: 2014,
    ownedSince: 2022,
    lease: {
      type: 'annual',
      startDate: new Date('2025-05-01'),
      currentRent: 3450,
      reminderDays: 45,
      isVacant: false,
    },
  },
  {
    id: 'demo-prop-2',
    rank: 2,
    address: '840 Wealthy St SE',
    city: 'Grand Rapids',
    state: 'MI',
    zipCode: '49506',
    currentValue: 385000,
    purchasePrice: 245000,
    purchaseDate: new Date('2021-08-20'),
    monthlyIncome: 3600,
    monthlyExpenses: 680,
    mortgagePayment: 1120,
    mortgageBalance: 162000,
    downPayment: 49000,
    interestRate: 6.10,
    appreciation: 57.1,
    roi: 31.2,
    propertyType: 'multi-family',
    numberOfUnits: 2,
    units: [
      {
        id: 'demo-unit-2a',
        unitNumber: 'Unit A (Lower)',
        bedrooms: 2,
        bathrooms: 1,
        squareFeet: 1150,
        monthlyRent: 1850,
        leaseStatus: 'occupied',
        tenantName: 'Sample Tenant A',
      },
      {
        id: 'demo-unit-2b',
        unitNumber: 'Unit B (Upper)',
        bedrooms: 2,
        bathrooms: 1,
        squareFeet: 1100,
        monthlyRent: 1750,
        leaseStatus: 'occupied',
        tenantName: 'Sample Tenant B',
      },
    ],
    bedrooms: 4,
    bathrooms: 2,
    squareFeet: 2250,
    yearBuilt: 1928,
    ownedSince: 2021,
    lease: {
      type: 'annual',
      startDate: new Date('2025-06-01'),
      currentRent: 3600,
      reminderDays: 30,
      isVacant: false,
    },
  },
  {
    id: 'demo-prop-3',
    rank: 3,
    address: '118 Glenwood Ave',
    city: 'Raleigh',
    state: 'NC',
    zipCode: '27603',
    currentValue: 620000,
    purchasePrice: 480000,
    purchaseDate: new Date('2023-02-10'),
    monthlyIncome: 5400,
    monthlyExpenses: 980,
    mortgagePayment: 2530,
    mortgageBalance: 355000,
    downPayment: 125000,
    interestRate: 7.15,
    appreciation: 29.2,
    roi: 18.4,
    propertyType: 'commercial',
    numberOfUnits: 3,
    units: [
      {
        id: 'demo-unit-3a',
        unitNumber: 'Suite 100 (Retail)',
        bedrooms: 0,
        bathrooms: 1,
        squareFeet: 1400,
        monthlyRent: 2600,
        leaseStatus: 'occupied',
        tenantName: 'Oak City Coffee Co.',
      },
      {
        id: 'demo-unit-3b',
        unitNumber: 'Suite 201 (Studio)',
        bedrooms: 1,
        bathrooms: 1,
        squareFeet: 850,
        monthlyRent: 1400,
        leaseStatus: 'occupied',
        tenantName: 'Residential Loft 2A',
      },
      {
        id: 'demo-unit-3c',
        unitNumber: 'Suite 202 (Studio)',
        bedrooms: 1,
        bathrooms: 1,
        squareFeet: 850,
        monthlyRent: 1400,
        leaseStatus: 'occupied',
        tenantName: 'Residential Loft 2B',
      },
    ],
    bedrooms: 2,
    bathrooms: 3,
    squareFeet: 3100,
    yearBuilt: 1988,
    ownedSince: 2023,
    lease: {
      type: 'annual',
      startDate: new Date('2025-02-01'),
      currentRent: 5400,
      reminderDays: 60,
      isVacant: false,
    },
  },
];

// Demo alerts for the 3 fictional sample properties
export const alerts: Alert[] = [
  {
    id: 'demo-alert-1',
    type: 'value-surge',
    icon: '📈',
    title: 'High Equity Harvest Candidate ($223K Equity)',
    description: '840 Wealthy St SE has 57.9% equity ($223,000) and 57.1% appreciation. Up to $126,750 in tap-able equity is available at 75% LTV for a 1031 exchange or cash-out refinance.',
    priority: 'high',
    estimatedValue: 126750,
    createdAt: new Date('2026-02-01'),
    isRead: false,
    actionDeadline: new Date('2026-06-30'),
    equityGained: 223000,
    percentChange: 57.1,
    propertyAddress: '840 Wealthy St SE',
  },
  {
    id: 'demo-alert-2',
    type: 'refinance',
    icon: '🔄',
    title: 'Rate Drop Refinance Opportunity (7.35% → 6.37%)',
    description: '412 South Congress Ave carries a 7.35% mortgage vs. current FRED 30-Yr Fixed at 6.37%. Refinancing could save ~$218/month ($2,616/year).',
    priority: 'high',
    estimatedValue: 2616,
    createdAt: new Date('2026-02-05'),
    isRead: false,
    actionDeadline: new Date('2026-05-15'),
    equityGained: 197000,
    percentChange: -0.98,
    propertyAddress: '412 South Congress Ave',
  },
  {
    id: 'demo-alert-3',
    type: 'rent-increase',
    icon: '💰',
    title: 'Rent Optimization Upside (+$225/mo)',
    description: '840 Wealthy St SE averages $1.60/sqft ($3,600/mo across 2 units), below the Grand Rapids East Hills benchmark of $1.70/sqft ($3,825/mo).',
    priority: 'medium',
    estimatedValue: 2700,
    createdAt: new Date('2026-01-28'),
    isRead: false,
    actionDeadline: new Date('2026-06-01'),
    equityGained: 2700,
    percentChange: 6.3,
    propertyAddress: '840 Wealthy St SE',
  },
];

// Mock chart data for portfolio value trend
export const portfolioChartData: ChartDataPoint[] = [
  { month: 'Jan', value: 1320000 },
  { month: 'Feb', value: 1335000 },
  { month: 'Mar', value: 1350000 },
  { month: 'Apr', value: 1368000 },
  { month: 'May', value: 1380000 },
  { month: 'Jun', value: 1395000 },
  { month: 'Jul', value: 1410000 },
  { month: 'Aug', value: 1425000 },
  { month: 'Sep', value: 1438000 },
  { month: 'Oct', value: 1450000 },
  { month: 'Nov', value: 1460000 },
  { month: 'Dec', value: 1470000 },
];

// Property distribution data
export const propertyDistribution: PropertyDistribution[] = [
  { type: 'Single Family', count: 1, color: '#3B82F6' },
  { type: 'Multi-Family', count: 1, color: '#22C55E' },
  { type: 'Commercial', count: 1, color: '#06B6D4' },
];

// Helper functions
export function formatCurrency(value: number): string {
  if (value >= 1000000) {
    return `$${(value / 1000000).toFixed(2).replace(/\.00$/, '')}M`;
  }
  if (value >= 1000) {
    return `$${(value / 1000).toFixed(0)}K`;
  }
  return `$${value.toLocaleString()}`;
}

export function formatFullCurrency(value: number): string {
  return `$${Math.round(value).toLocaleString()}`;
}

export function formatPercent(value: number): string {
  return `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`;
}

// Get property by ID
export function getPropertyById(id: string): Property | undefined {
  return properties.find(p => p.id === id);
}

// Get filtered properties
export function getFilteredProperties(
  searchQuery: string,
  propertyType: string
): Property[] {
  return properties.filter(property => {
    const matchesSearch = searchQuery === '' || 
      property.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
      property.city.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesType = propertyType === 'all' || property.propertyType === propertyType;
    
    return matchesSearch && matchesType;
  });
}

// Get alert counts for KPIs
export function getAlertCounts() {
  return {
    total: alerts.length,
    unread: alerts.filter(a => !a.isRead).length,
    highPriority: alerts.filter(a => a.priority === 'high').length,
    opportunities: alerts.filter(a => a.type === 'opportunity' || a.estimatedValue > 0).length,
  };
}
