import { z } from 'zod';

// Property types enum
export const propertyTypes = [
  'single-family',
  'multi-family',
  'condo',
  'townhouse',
  'commercial',
] as const;

export const propertyTypeLabels: Record<typeof propertyTypes[number], string> = {
  'single-family': 'Single Family',
  'multi-family': 'Multi-Family (2–50+ Units)',
  'condo': 'Condo',
  'townhouse': 'Townhouse',
  'commercial': 'Small Commercial / Mixed-Use',
};

// US States for dropdown
export const usStates = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
] as const;

// Helper to coerce and preprocess numeric form values (accepting numbers, strings, NaNs, and empty strings)
function optionalNumber(min: number = 0, max: number = Infinity) {
  return z
    .union([
      z.number(),
      z.nan().transform(() => undefined),
      z.string().transform((v) => (v.trim() === '' ? undefined : Number(v))),
      z.undefined(),
    ])
    .pipe(z.number().min(min).max(max).optional());
}

function requiredNumber(min: number = 1, message: string = 'Value is required') {
  return z
    .union([
      z.number(),
      z.string().transform((v) => (v.trim() === '' ? undefined : Number(v))),
    ])
    .pipe(z.number({ message }).min(min, { message }));
}

// Individual unit schema for multi-family & commercial properties
export const unitSchema = z.object({
  id: z.string().optional(),
  unitNumber: z.string().min(1, 'Unit identifier is required'),
  bedrooms: optionalNumber(0),
  bathrooms: optionalNumber(0),
  squareFeet: optionalNumber(0),
  monthlyRent: optionalNumber(0),
  leaseStatus: z.enum(['occupied', 'vacant', 'month-to-month']).optional(),
  tenantName: z.string().optional(),
  leaseEndDate: z.string().optional(),
});

export type UnitFormData = z.infer<typeof unitSchema>;

// Add Property form validation schema
export const addPropertySchema = z.object({
  // Property Information
  address: z.string().min(1, 'Property address is required'),
  city: z.string().min(1, 'City is required'),
  state: z.string().min(1, 'State is required'),
  zipCode: z.string().optional(),
  propertyType: z.enum(propertyTypes),
  numberOfUnits: optionalNumber(1, 1000),
  units: z.array(unitSchema).optional(),

  // Financial Details
  purchasePrice: requiredNumber(1, 'Purchase price is required'),
  purchaseDate: z.union([z.date(), z.string().transform((s) => new Date(s))]),
  downPayment: optionalNumber(0),
  currentEstimatedValue: optionalNumber(0),
  currentMortgageBalance: optionalNumber(0),
  monthlyMortgagePayment: optionalNumber(0),
  interestRate: optionalNumber(0, 100),

  // Rental Information
  monthlyRent: optionalNumber(0),
  monthlyExpenses: optionalNumber(0),

  // Property Details
  bedrooms: optionalNumber(0),
  bathrooms: optionalNumber(0),
  squareFeet: optionalNumber(0),
  yearBuilt: optionalNumber(1800, new Date().getFullYear()),
  notes: z.string().optional(),
});

export type AddPropertyFormData = z.infer<typeof addPropertySchema>;

// Default values for the form
export const addPropertyDefaultValues: Partial<AddPropertyFormData> = {
  address: '',
  city: '',
  state: '',
  zipCode: '',
  propertyType: 'single-family',
  numberOfUnits: undefined,
  units: [],
  purchasePrice: undefined,
  purchaseDate: undefined,
  downPayment: undefined,
  currentEstimatedValue: undefined,
  currentMortgageBalance: undefined,
  monthlyMortgagePayment: undefined,
  interestRate: undefined,
  monthlyRent: undefined,
  monthlyExpenses: undefined,
  bedrooms: undefined,
  bathrooms: undefined,
  squareFeet: undefined,
  yearBuilt: undefined,
  notes: '',
};
