'use client';

import { Building2, Bed, Bath, Square, Calendar, Home, Layers, Users, CheckCircle, Clock } from 'lucide-react';
import { Property } from '@/lib/types';
import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface PropertyOverviewProps {
  property: Property;
}

export default function PropertyOverview({ property }: PropertyOverviewProps) {
  const isMultiUnit = property.propertyType === 'multi-family' || property.propertyType === 'commercial';
  const unitCount = property.numberOfUnits || property.units?.length || (isMultiUnit ? 2 : 1);
  const units = property.units || [];

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden animate-fade-in-up">
      {/* Section Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50/50">
        <div className="flex items-center gap-3">
          <Building2 className="w-5 h-5 text-gray-600" />
          <h2 className="text-lg font-semibold text-gray-900">Property Overview</h2>
        </div>
        {isMultiUnit && (
          <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100 font-semibold">
            {unitCount} Configured Units
          </Badge>
        )}
      </div>

      {/* Content */}
      <div className="p-6">
        {/* Specs Row */}
        {!isMultiUnit ? (
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="flex items-center gap-3">
              <div className="bg-blue-50 p-3 rounded-lg">
                <Bed className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-xs text-gray-500">Bedrooms</p>
                <p className="text-xl font-bold text-gray-900">
                  {property.bedrooms ?? '-'}
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <div className="bg-green-50 p-3 rounded-lg">
                <Bath className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="text-xs text-gray-500">Bathrooms</p>
                <p className="text-xl font-bold text-gray-900">
                  {property.bathrooms ?? '-'}
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <div className="bg-purple-50 p-3 rounded-lg">
                <Square className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <p className="text-xs text-gray-500">Square Feet</p>
                <p className="text-xl font-bold text-gray-900">
                  {property.squareFeet?.toLocaleString() ?? '-'}
                </p>
              </div>
            </div>
          </div>
        ) : (
          /* Multi-Family / Commercial Specs Row */
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="flex items-center gap-3">
              <div className="bg-blue-50 p-3 rounded-lg">
                <Layers className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-xs text-gray-500">Total Units</p>
                <p className="text-xl font-bold text-gray-900">
                  {unitCount}
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <div className="bg-emerald-50 p-3 rounded-lg">
                <Building2 className="w-5 h-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-xs text-gray-500">Property Class</p>
                <p className="text-xl font-bold text-gray-900 capitalize">
                  {property.propertyType.replace('-', ' ')}
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <div className="bg-purple-50 p-3 rounded-lg">
                <Square className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <p className="text-xs text-gray-500">Total Building SqFt</p>
                <p className="text-xl font-bold text-gray-900">
                  {property.squareFeet?.toLocaleString() ?? '-'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Multi-Unit Roll Table (if multi-unit and units configured) */}
        {isMultiUnit && units.length > 0 && (
          <div className="mb-6 border border-gray-100 rounded-xl overflow-hidden shadow-xs">
            <div className="bg-gray-50/75 px-4 py-2.5 border-b border-gray-100 flex items-center justify-between">
              <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                Unit Roster & Rent Roll ({units.length} Units)
              </span>
              <span className="text-xs text-emerald-700 font-semibold">
                Gross Rent: ${property.monthlyIncome.toLocaleString()}/mo
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-gray-50/40 text-gray-500 border-b border-gray-100 font-semibold uppercase tracking-wider">
                    <th className="py-2.5 px-3.5 align-middle whitespace-nowrap text-left">Unit</th>
                    <th className="py-2.5 px-3.5 align-middle whitespace-nowrap text-left">Layout / Type</th>
                    <th className="py-2.5 px-3.5 align-middle whitespace-nowrap text-right">Size</th>
                    <th className="py-2.5 px-3.5 align-middle whitespace-nowrap text-right">Monthly Rent</th>
                    <th className="py-2.5 px-3.5 align-middle whitespace-nowrap text-center">Status</th>
                    <th className="py-2.5 px-3.5 align-middle whitespace-nowrap text-left">Tenant</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 tabular-nums">
                  {units.map((u, idx) => (
                    <tr key={u.id || idx} className="hover:bg-gray-50/50 transition-colors">
                      <td className="py-2.5 px-3.5 font-semibold text-gray-900 align-middle whitespace-nowrap">
                        {u.unitNumber}
                      </td>
                      <td className="py-2.5 px-3.5 text-gray-600 align-middle whitespace-nowrap">
                        {property.propertyType === 'commercial'
                          ? 'Commercial Suite'
                          : `${u.bedrooms || 0} Bed / ${u.bathrooms || 1} Bath`}
                      </td>
                      <td className="py-2.5 px-3.5 text-right text-gray-600 align-middle whitespace-nowrap">
                        {u.squareFeet ? `${u.squareFeet.toLocaleString()} sqft` : '-'}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-bold text-emerald-700 align-middle whitespace-nowrap">
                        ${u.monthlyRent?.toLocaleString() ?? 0}/mo
                      </td>
                      <td className="py-2.5 px-3.5 text-center align-middle whitespace-nowrap">
                        <span className={cn(
                          'px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize inline-block',
                          u.leaseStatus === 'vacant'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-emerald-100 text-emerald-800'
                        )}>
                          {u.leaseStatus || 'occupied'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 text-gray-700 align-middle whitespace-nowrap">
                        {u.tenantName || 'Current Lease'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Additional Info */}
        <div className="grid grid-cols-2 gap-6 pt-4 border-t border-gray-100">
          <div>
            <div className="flex items-center gap-2 text-gray-500 mb-1">
              <Home className="w-4 h-4" />
              <span className="text-sm">Year Built</span>
            </div>
            <p className="text-xl font-bold text-gray-900">
              {property.yearBuilt ?? '-'}
            </p>
          </div>
          
          <div>
            <div className="flex items-center gap-2 text-gray-500 mb-1">
              <Calendar className="w-4 h-4" />
              <span className="text-sm">Purchase Date</span>
            </div>
            <p className="text-xl font-bold text-gray-900">
              {property.purchaseDate
                ? format(new Date(property.purchaseDate), 'M/d/yyyy')
                : '-'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
