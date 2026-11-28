'use client';

import { useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { format } from 'date-fns';
import {
  Building2,
  DollarSign,
  Home,
  FileText,
  CalendarIcon,
  Plus,
  Trash2,
  Layers,
  Users,
  Lock,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Badge } from '@/components/ui/badge';

import FormSection from './FormSection';
import { cn } from '@/lib/utils';
import {
  addPropertySchema,
  AddPropertyFormData,
  addPropertyDefaultValues,
  propertyTypes,
  propertyTypeLabels,
  usStates,
} from '@/lib/validations';

interface AddPropertyFormProps {
  onSubmit: (data: AddPropertyFormData) => void;
  onCancel: () => void;
  initialData?: Partial<AddPropertyFormData>;
  isEditMode?: boolean;
}

export default function AddPropertyForm({
  onSubmit,
  onCancel,
  initialData,
  isEditMode = false,
}: AddPropertyFormProps) {
  const { user } = useAuth();
  const isDemoReadOnly = !user;
  // Merge initial data with defaults for edit mode
  const formDefaults = initialData
    ? { ...addPropertyDefaultValues, ...initialData }
    : addPropertyDefaultValues;

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    control,
    formState: { errors, isSubmitting },
  } = useForm<AddPropertyFormData>({
    resolver: zodResolver(addPropertySchema) as any,
    defaultValues: formDefaults,
  });

  const purchaseDate = watch('purchaseDate');
  const selectedState = watch('state');
  const selectedPropertyType = watch('propertyType');
  const watchedUnits = watch('units') || [];

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'units',
  });

  const isMultiUnit = selectedPropertyType === 'multi-family' || selectedPropertyType === 'commercial';

  // If switched to multi-unit and no units exist, initialize with 2 starter units
  useEffect(() => {
    if (isMultiUnit && fields.length === 0) {
      append([
        {
          unitNumber: selectedPropertyType === 'commercial' ? 'Suite 101' : 'Unit 1',
          bedrooms: selectedPropertyType === 'commercial' ? 0 : 2,
          bathrooms: selectedPropertyType === 'commercial' ? 1 : 1,
          squareFeet: 850,
          monthlyRent: 1200,
          leaseStatus: 'occupied',
          tenantName: '',
        },
        {
          unitNumber: selectedPropertyType === 'commercial' ? 'Suite 102' : 'Unit 2',
          bedrooms: selectedPropertyType === 'commercial' ? 0 : 2,
          bathrooms: selectedPropertyType === 'commercial' ? 1 : 1,
          squareFeet: 850,
          monthlyRent: 1200,
          leaseStatus: 'occupied',
          tenantName: '',
        },
      ]);
      setValue('numberOfUnits', 2);
    }
  }, [isMultiUnit, fields.length, append, selectedPropertyType, setValue]);

  // Aggregate stats from units
  const aggregateUnitsData = useMemo(() => {
    if (!isMultiUnit || watchedUnits.length === 0) {
      return { totalRent: 0, totalSqFt: 0, occupiedCount: 0, vacantCount: 0 };
    }
    const totalRent = watchedUnits.reduce((sum, u) => sum + (Number(u.monthlyRent) || 0), 0);
    const totalSqFt = watchedUnits.reduce((sum, u) => sum + (Number(u.squareFeet) || 0), 0);
    const occupiedCount = watchedUnits.filter(u => u.leaseStatus !== 'vacant').length;
    const vacantCount = watchedUnits.length - occupiedCount;

    return { totalRent, totalSqFt, occupiedCount, vacantCount };
  }, [isMultiUnit, watchedUnits]);

  // Automatically sync aggregated rent and sqft to root property fields when units change
  useEffect(() => {
    if (isMultiUnit && watchedUnits.length > 0) {
      setValue('monthlyRent', aggregateUnitsData.totalRent);
      setValue('numberOfUnits', watchedUnits.length);
      if (aggregateUnitsData.totalSqFt > 0) {
        setValue('squareFeet', aggregateUnitsData.totalSqFt);
      }
    }
  }, [isMultiUnit, aggregateUnitsData.totalRent, aggregateUnitsData.totalSqFt, watchedUnits.length, setValue]);

  const handleAddUnit = () => {
    const nextNumber = fields.length + 1;
    append({
      unitNumber: selectedPropertyType === 'commercial' ? `Suite ${100 + nextNumber}` : `Unit ${nextNumber}`,
      bedrooms: selectedPropertyType === 'commercial' ? 0 : 2,
      bathrooms: selectedPropertyType === 'commercial' ? 1 : 1,
      squareFeet: 800,
      monthlyRent: 1000,
      leaseStatus: 'occupied',
      tenantName: '',
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <fieldset
        disabled={isDemoReadOnly}
        aria-disabled={isDemoReadOnly}
        className={cn(
          'space-y-6 border-0 p-0 m-0 min-w-0',
          isDemoReadOnly && 'opacity-75 pointer-events-none select-none'
        )}
      >
      {/* Section 1: Property Information */}
      <FormSection
        title="Property Information"
        icon={<Building2 className="w-5 h-5" />}
        delay={0}
      >
        <div className="space-y-4">
          {/* Property Address - Full Width */}
          <div>
            <Label htmlFor="address" className="text-sm font-medium text-gray-700">
              Property Address <span className="text-red-500">*</span>
            </Label>
            <Input
              id="address"
              {...register('address')}
              placeholder="Enter street address"
              className={cn(
                'mt-1.5',
                errors.address && 'border-red-500 focus-visible:ring-red-500'
              )}
            />
            {errors.address && (
              <p className="mt-1 text-sm text-red-500">{errors.address.message}</p>
            )}
          </div>

          {/* City & State - Two Columns */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="city" className="text-sm font-medium text-gray-700">
                City <span className="text-red-500">*</span>
              </Label>
              <Input
                id="city"
                {...register('city')}
                placeholder="Enter city"
                className={cn(
                  'mt-1.5',
                  errors.city && 'border-red-500 focus-visible:ring-red-500'
                )}
              />
              {errors.city && (
                <p className="mt-1 text-sm text-red-500">{errors.city.message}</p>
              )}
            </div>
            <div>
              <Label htmlFor="state" className="text-sm font-medium text-gray-700">
                State <span className="text-red-500">*</span>
              </Label>
              <Select
                value={selectedState}
                onValueChange={(value) => setValue('state', value)}
              >
                <SelectTrigger
                  className={cn(
                    'mt-1.5',
                    errors.state && 'border-red-500 focus-visible:ring-red-500'
                  )}
                >
                  <SelectValue placeholder="Select state" />
                </SelectTrigger>
                <SelectContent>
                  {usStates.map((state) => (
                    <SelectItem key={state} value={state}>
                      {state}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.state && (
                <p className="mt-1 text-sm text-red-500">{errors.state.message}</p>
              )}
            </div>
          </div>

          {/* ZIP Code, Property Type, & Units Count */}
          <div className={cn(
            'grid gap-4',
            isMultiUnit ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'
          )}>
            <div>
              <Label htmlFor="zipCode" className="text-sm font-medium text-gray-700">
                ZIP Code
              </Label>
              <Input
                id="zipCode"
                {...register('zipCode')}
                placeholder="Enter ZIP code"
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="propertyType" className="text-sm font-medium text-gray-700">
                Property Type <span className="text-red-500">*</span>
              </Label>
              <Select
                value={selectedPropertyType}
                onValueChange={(value: typeof propertyTypes[number]) =>
                  setValue('propertyType', value)
                }
              >
                <SelectTrigger className="mt-1.5">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {propertyTypes.map((type) => (
                    <SelectItem key={type} value={type}>
                      {propertyTypeLabels[type]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {isMultiUnit && (
              <div>
                <Label htmlFor="numberOfUnits" className="text-sm font-medium text-gray-700">
                  Total Units
                </Label>
                <Input
                  id="numberOfUnits"
                  type="number"
                  {...register('numberOfUnits')}
                  value={fields.length}
                  readOnly
                  className="mt-1.5 bg-gray-50 font-bold text-blue-700"
                />
              </div>
            )}
          </div>
        </div>
      </FormSection>

      {/* Section 2: Financial Details */}
      <FormSection
        title="Financial Details"
        icon={<DollarSign className="w-5 h-5" />}
        delay={100}
      >
        <div className="space-y-4">
          {/* Purchase Price & Purchase Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="purchasePrice" className="text-sm font-medium text-gray-700">
                Purchase Price <span className="text-red-500">*</span>
              </Label>
              <div className="relative mt-1.5">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>
                <Input
                  id="purchasePrice"
                  type="number"
                  {...register('purchasePrice')}
                  placeholder="0"
                  className={cn(
                    'pl-7',
                    errors.purchasePrice && 'border-red-500 focus-visible:ring-red-500'
                  )}
                />
              </div>
              {errors.purchasePrice && (
                <p className="mt-1 text-sm text-red-500">{errors.purchasePrice.message}</p>
              )}
            </div>
            <div>
              <Label className="text-sm font-medium text-gray-700">
                Purchase Date <span className="text-red-500">*</span>
              </Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      'w-full mt-1.5 justify-start text-left font-normal',
                      !purchaseDate && 'text-muted-foreground',
                      errors.purchaseDate && 'border-red-500'
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {purchaseDate ? format(purchaseDate, 'PPP') : 'Pick a date'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={purchaseDate}
                    onSelect={(date) => date && setValue('purchaseDate', date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
              {errors.purchaseDate && (
                <p className="mt-1 text-sm text-red-500">{errors.purchaseDate.message}</p>
              )}
            </div>
          </div>

          {/* Down Payment & Current Estimated Value */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="downPayment" className="text-sm font-medium text-gray-700">
                Down Payment ($)
              </Label>
              <div className="relative mt-1.5">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>
                <Input
                  id="downPayment"
                  type="number"
                  {...register('downPayment')}
                  placeholder="0"
                  className="pl-7"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="currentEstimatedValue" className="text-sm font-medium text-gray-700">
                Current Estimated Value
              </Label>
              <div className="relative mt-1.5">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>
                <Input
                  id="currentEstimatedValue"
                  type="number"
                  {...register('currentEstimatedValue')}
                  placeholder="0"
                  className="pl-7"
                />
              </div>
            </div>
          </div>

          {/* Current Mortgage Balance & Monthly Mortgage Payment */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="currentMortgageBalance" className="text-sm font-medium text-gray-700">
                Current Mortgage Balance
              </Label>
              <div className="relative mt-1.5">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>
                <Input
                  id="currentMortgageBalance"
                  type="number"
                  {...register('currentMortgageBalance')}
                  placeholder="0"
                  className="pl-7"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="monthlyMortgagePayment" className="text-sm font-medium text-gray-700">
                Monthly Mortgage Payment (P&I)
              </Label>
              <div className="relative mt-1.5">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>
                <Input
                  id="monthlyMortgagePayment"
                  type="number"
                  {...register('monthlyMortgagePayment')}
                  placeholder="0"
                  className="pl-7"
                />
              </div>
            </div>
          </div>

          {/* Interest Rate */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="interestRate" className="text-sm font-medium text-gray-700">
                Interest Rate (APR %)
              </Label>
              <div className="relative mt-1.5">
                <Input
                  id="interestRate"
                  type="number"
                  step="0.001"
                  {...register('interestRate')}
                  placeholder="e.g. 4.5"
                  className={cn(
                    'pr-8',
                    errors.interestRate && 'border-red-500 focus-visible:ring-red-500'
                  )}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500">%</span>
              </div>
              {errors.interestRate && (
                <p className="mt-1 text-sm text-red-500">{errors.interestRate.message}</p>
              )}
              <p className="mt-1 text-xs text-gray-500">
                Used for automated refinance opportunity alerts
              </p>
            </div>
          </div>
        </div>
      </FormSection>

      {/* Section 3: Rental Information & Multi-Unit Breakdown */}
      {isMultiUnit ? (
        <FormSection
          title="Multi-Unit Inventory & Rent Roll"
          icon={<Layers className="w-5 h-5 text-blue-600" />}
          delay={200}
        >
          <div className="space-y-6">
            {/* Multi-Unit Metrics Header Banner */}
            <div className="bg-gradient-to-r from-blue-50 via-indigo-50 to-purple-50 p-4 rounded-xl border border-blue-100 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-6 flex-wrap">
                <div>
                  <span className="text-xs font-semibold text-gray-500 uppercase">Configured Units</span>
                  <p className="text-xl font-bold text-gray-900 mt-0.5">{fields.length} Units</p>
                </div>
                <div>
                  <span className="text-xs font-semibold text-gray-500 uppercase">Gross Monthly Rent</span>
                  <p className="text-xl font-bold text-emerald-600 mt-0.5">${aggregateUnitsData.totalRent.toLocaleString()}/mo</p>
                </div>
                <div>
                  <span className="text-xs font-semibold text-gray-500 uppercase">Total Rentable SqFt</span>
                  <p className="text-xl font-bold text-gray-900 mt-0.5">{aggregateUnitsData.totalSqFt.toLocaleString()} sqft</p>
                </div>
                <div>
                  <span className="text-xs font-semibold text-gray-500 uppercase">Occupancy</span>
                  <p className="text-xl font-bold text-blue-700 mt-0.5">
                    {fields.length > 0 ? Math.round((aggregateUnitsData.occupiedCount / fields.length) * 100) : 0}% ({aggregateUnitsData.occupiedCount}/{fields.length})
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddUnit}
                className="bg-white hover:bg-blue-50 text-blue-600 border-blue-200 font-medium btn-press"
              >
                <Plus className="w-4 h-4 mr-1.5" />
                Add Another {selectedPropertyType === 'commercial' ? 'Suite / Unit' : 'Unit'}
              </Button>
            </div>

            {selectedPropertyType === 'commercial' && (
              <div className="bg-slate-900 text-white p-5 rounded-xl border border-slate-700 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      Small Commercial &amp; Mixed-Use Underwriting Preview
                    </h4>
                    <p className="text-xs text-slate-400">
                      Commercial properties are valued by Net Operating Income (NOI ÷ Market Cap Rate) and Debt Service Coverage Ratio (DSCR).
                    </p>
                  </div>
                  <Badge className="bg-amber-500/20 text-amber-300 border-amber-400/30 text-[10px] w-fit">
                    Complex NNN / Storage CAM Matrix — Coming Soon in Pro
                  </Badge>
                </div>

                {(() => {
                  const grossAnnual = aggregateUnitsData.totalRent * 12;
                  const annualExp = (Number(watch('monthlyExpenses')) || 0) * 12;
                  const annualNOI = grossAnnual - annualExp;
                  const price = Number(watch('currentEstimatedValue')) || Number(watch('purchasePrice')) || 0;
                  const capRate = price > 0 ? (annualNOI / price) * 100 : 0;
                  const impliedValAt75Cap = annualNOI > 0 ? Math.round(annualNOI / 0.075) : 0;
                  const annualDebt = (Number(watch('monthlyMortgagePayment')) || 0) * 12;
                  const dscr = annualDebt > 0 ? annualNOI / annualDebt : 0;
                  const annualRentPerSqft = aggregateUnitsData.totalSqFt > 0 ? grossAnnual / aggregateUnitsData.totalSqFt : 0;

                  return (
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                      <div className="bg-slate-800/80 p-3 rounded-lg">
                        <span className="text-[11px] text-slate-400 block">Annual NOI</span>
                        <span className="text-base font-bold text-emerald-400">${annualNOI.toLocaleString()}/yr</span>
                      </div>
                      <div className="bg-slate-800/80 p-3 rounded-lg">
                        <span className="text-[11px] text-slate-400 block">Going-In Cap Rate</span>
                        <span className="text-base font-bold text-white">{capRate.toFixed(2)}%</span>
                      </div>
                      <div className="bg-slate-800/80 p-3 rounded-lg">
                        <span className="text-[11px] text-slate-400 block">Lender DSCR (Min 1.25x)</span>
                        <span className={cn('text-base font-bold', dscr >= 1.25 ? 'text-emerald-400' : 'text-amber-400')}>
                          {annualDebt > 0 ? `${dscr.toFixed(2)}x` : 'All-Cash'}
                        </span>
                      </div>
                      <div className="bg-slate-800/80 p-3 rounded-lg">
                        <span className="text-[11px] text-slate-400 block">Annual Rent / SqFt</span>
                        <span className="text-base font-bold text-blue-300">${annualRentPerSqft.toFixed(2)}/sf/yr</span>
                      </div>
                      <div className="bg-slate-800/80 p-3 rounded-lg col-span-2 sm:col-span-1">
                        <span className="text-[11px] text-slate-400 block">Value @ 7.5% Cap</span>
                        <span className="text-base font-bold text-indigo-300">${impliedValAt75Cap.toLocaleString()}</span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Units Cards Grid */}
            <div className="space-y-4">
              {fields.map((field, index) => (
                <div
                  key={field.id}
                  className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-4 relative hover:border-gray-300 transition-colors"
                >
                  <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-800 text-xs font-bold flex items-center justify-center">
                        {index + 1}
                      </span>
                      <h4 className="font-bold text-gray-900 text-sm">
                        {watch(`units.${index}.unitNumber`) || `Unit ${index + 1}`}
                      </h4>
                    </div>
                    {fields.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => remove(index)}
                        className="text-red-500 hover:text-red-700 hover:bg-red-50 h-8 px-2"
                        title="Remove unit"
                      >
                        <Trash2 className="w-4 h-4 mr-1" />
                        Remove
                      </Button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                    <div>
                      <Label className="text-xs font-medium text-gray-700">Unit Identifier / Name</Label>
                      <Input
                        {...register(`units.${index}.unitNumber` as const)}
                        placeholder={selectedPropertyType === 'commercial' ? 'Suite A' : 'Apt 1'}
                        className="mt-1 text-sm h-9"
                      />
                    </div>

                    {selectedPropertyType === 'commercial' ? (
                      <div>
                        <Label className="text-xs font-medium text-gray-700">Commercial Use / Type</Label>
                        <Input
                          {...register(`units.${index}.tenantName` as const)}
                          placeholder="e.g. Retail, Office, Medical"
                          className="mt-1 text-sm h-9"
                        />
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <Label className="text-xs font-medium text-gray-700">Beds</Label>
                          <Input
                            type="number"
                            {...register(`units.${index}.bedrooms` as const, { valueAsNumber: true })}
                            placeholder="2"
                            className="mt-1 text-sm h-9"
                          />
                        </div>
                        <div>
                          <Label className="text-xs font-medium text-gray-700">Baths</Label>
                          <Input
                            type="number"
                            step="0.5"
                            {...register(`units.${index}.bathrooms` as const, { valueAsNumber: true })}
                            placeholder="1"
                            className="mt-1 text-sm h-9"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <Label className="text-xs font-medium text-gray-700">Unit SqFt</Label>
                      <Input
                        type="number"
                        {...register(`units.${index}.squareFeet` as const, { valueAsNumber: true })}
                        placeholder="850"
                        className="mt-1 text-sm h-9"
                      />
                    </div>

                    <div>
                      <Label className="text-xs font-medium text-gray-700">Monthly Rent ($)</Label>
                      <div className="relative mt-1">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500 text-xs">$</span>
                        <Input
                          type="number"
                          {...register(`units.${index}.monthlyRent` as const, { valueAsNumber: true })}
                          placeholder="1200"
                          className="pl-6 text-sm h-9 font-semibold"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-gray-50">
                    <div>
                      <Label className="text-xs font-medium text-gray-700">Occupancy Status</Label>
                      <Select
                        value={watch(`units.${index}.leaseStatus`) || 'occupied'}
                        onValueChange={(val: 'occupied' | 'vacant' | 'month-to-month') =>
                          setValue(`units.${index}.leaseStatus`, val)
                        }
                      >
                        <SelectTrigger className="mt-1 text-xs h-9">
                          <SelectValue placeholder="Status" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="occupied">Occupied (Leased)</SelectItem>
                          <SelectItem value="month-to-month">Month-to-Month</SelectItem>
                          <SelectItem value="vacant">Vacant</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label className="text-xs font-medium text-gray-700">Tenant Name (Optional)</Label>
                      <Input
                        {...register(`units.${index}.tenantName` as const)}
                        placeholder="Tenant or Business Name"
                        className="mt-1 text-sm h-9"
                      />
                    </div>

                    <div>
                      <Label className="text-xs font-medium text-gray-700">Lease Expiration</Label>
                      <Input
                        type="date"
                        {...register(`units.${index}.leaseEndDate` as const)}
                        className="mt-1 text-sm h-9"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Property-Wide Operating Expenses */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-gray-100">
              <div>
                <Label htmlFor="monthlyRent" className="text-sm font-medium text-gray-700">
                  Total Gross Rent ($/mo) - Auto-Calculated
                </Label>
                <div className="relative mt-1.5">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>
                  <Input
                    id="monthlyRent"
                    type="number"
                    {...register('monthlyRent')}
                    readOnly
                    className="pl-7 bg-gray-50 font-bold text-emerald-700"
                  />
                </div>
                <p className="text-xs text-gray-500 mt-1">Sum of individual unit rental rolls</p>
              </div>

              <div>
                <Label htmlFor="monthlyExpenses" className="text-sm font-medium text-gray-700">
                  Total Monthly Operating Expenses ($)
                </Label>
                <div className="relative mt-1.5">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>
                  <Input
                    id="monthlyExpenses"
                    type="number"
                    {...register('monthlyExpenses')}
                    placeholder="Common utilities, insurance, taxes, management"
                    className="pl-7"
                  />
                </div>
                <p className="text-xs text-gray-500 mt-1">Shared building expenses across all units</p>
              </div>
            </div>
          </div>
        </FormSection>
      ) : (
        /* Section 3: Single-Family Rental Information */
        <FormSection
          title="Rental Information"
          icon={<Home className="w-5 h-5" />}
          delay={200}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="monthlyRent" className="text-sm font-medium text-gray-700">
                Monthly Rent
              </Label>
              <div className="relative mt-1.5">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>
                <Input
                  id="monthlyRent"
                  type="number"
                  {...register('monthlyRent')}
                  placeholder="0"
                  className="pl-7"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="monthlyExpenses" className="text-sm font-medium text-gray-700">
                Monthly Expenses
              </Label>
              <div className="relative mt-1.5">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>
                <Input
                  id="monthlyExpenses"
                  type="number"
                  {...register('monthlyExpenses')}
                  placeholder="0"
                  className="pl-7"
                />
              </div>
            </div>
          </div>
        </FormSection>
      )}

      {/* Section 4: Property Details */}
      <FormSection
        title="Property Details"
        icon={<FileText className="w-5 h-5" />}
        delay={300}
      >
        <div className="space-y-4">
          {!isMultiUnit ? (
            /* Single-Family Bedrooms, Bathrooms, Square Feet */
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="bedrooms" className="text-sm font-medium text-gray-700">
                  Bedrooms
                </Label>
                <Input
                  id="bedrooms"
                  type="number"
                  {...register('bedrooms')}
                  placeholder="0"
                  className="mt-1.5"
                />
              </div>
              <div>
                <Label htmlFor="bathrooms" className="text-sm font-medium text-gray-700">
                  Bathrooms
                </Label>
                <Input
                  id="bathrooms"
                  type="number"
                  {...register('bathrooms')}
                  placeholder="0"
                  step="0.5"
                  className="mt-1.5"
                />
              </div>
              <div>
                <Label htmlFor="squareFeet" className="text-sm font-medium text-gray-700">
                  Square Feet
                </Label>
                <Input
                  id="squareFeet"
                  type="number"
                  {...register('squareFeet')}
                  placeholder="0"
                  className="mt-1.5"
                />
              </div>
            </div>
          ) : (
            /* Multi-Unit / Commercial Overall Specs */
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="squareFeet" className="text-sm font-medium text-gray-700">
                  Total Gross Building Square Footage
                </Label>
                <Input
                  id="squareFeet"
                  type="number"
                  {...register('squareFeet')}
                  placeholder="Total gross building area"
                  className="mt-1.5 font-medium"
                />
              </div>
              <div>
                <Label htmlFor="yearBuilt" className="text-sm font-medium text-gray-700">
                  Year Built
                </Label>
                <Input
                  id="yearBuilt"
                  type="number"
                  {...register('yearBuilt')}
                  placeholder="e.g. 1985"
                  className="mt-1.5"
                />
              </div>
            </div>
          )}

          {/* Year Built (if single unit) & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {!isMultiUnit && (
              <div>
                <Label htmlFor="yearBuilt" className="text-sm font-medium text-gray-700">
                  Year Built
                </Label>
                <Input
                  id="yearBuilt"
                  type="number"
                  {...register('yearBuilt')}
                  placeholder="e.g. 1990"
                  className="mt-1.5"
                />
              </div>
            )}
            <div className={isMultiUnit ? 'sm:col-span-2' : 'sm:col-span-1'}>
              <Label htmlFor="notes" className="text-sm font-medium text-gray-700">
                Notes & Amenities
              </Label>
              <Textarea
                id="notes"
                {...register('notes')}
                placeholder={isMultiUnit ? 'Parking spaces, laundry facilities, separate meters, tenant lease terms...' : 'Additional notes about the property...'}
                className="mt-1.5 min-h-[80px]"
              />
            </div>
          </div>
        </div>
      </FormSection>
      </fieldset>

      {/* Form Actions */}
      {isDemoReadOnly ? (
        <div className="bg-gradient-to-r from-blue-50 via-indigo-50 to-blue-50 border-2 border-blue-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-in-up">
          <div className="flex items-start gap-3">
            <div className="p-2.5 bg-blue-600 text-white rounded-xl shrink-0 mt-0.5">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-base font-bold text-gray-900">
                Please create an account to access these features
              </h4>
              <p className="text-xs sm:text-sm text-gray-600 mt-0.5">
                Adding and editing properties is disabled in Beta Demo Mode. Create your free investor account to save properties to your portfolio.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              className="px-4 btn-press cursor-pointer"
            >
              Back
            </Button>
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl shadow-sm transition-all btn-press"
            >
              Create an Account
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-end gap-4 pt-4 animate-fade-in-up" style={{ animationDelay: '400ms' }}>
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            className="px-6 btn-press cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="px-6 bg-blue-600 hover:bg-blue-700 btn-press cursor-pointer"
          >
            {isSubmitting
              ? 'Saving...'
              : isEditMode
              ? 'Save Changes'
              : 'Save Property'}
          </Button>
        </div>
      )}
    </form>
  );
}
