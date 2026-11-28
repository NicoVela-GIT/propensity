'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { Search, PlusCircle, Building2, Download, Printer, Lock, ArrowRight } from 'lucide-react';
import { PropertyGridCard } from '@/components/properties';
import { getAllProperties } from '@/lib/supabase/services/property.service';
import { useAuth } from '@/components/auth/AuthProvider';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import type { Property } from '@/lib/types';

const propertyTypeFilters = [
  { value: 'all', label: 'All' },
  { value: 'single-family', label: 'Single Family' },
  { value: 'condo', label: 'Condo' },
  { value: 'multi-family', label: 'Multi Family' },
  { value: 'commercial', label: 'Commercial' },
];

export default function PropertiesPage() {
  const { user, displayName } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState('all');
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDemoGateNotice, setShowDemoGateNotice] = useState(false);

  // Fetch properties on mount
  useEffect(() => {
    getAllProperties().then(data => {
      setProperties(data);
      setLoading(false);
    });
  }, []);

  // Filter properties based on search and type
  const filteredProperties = useMemo(() => {
    return properties.filter(property => {
      const matchesSearch = searchQuery === '' ||
        property.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
        property.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
        property.state.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesType = selectedType === 'all' || property.propertyType === selectedType;

      return matchesSearch && matchesType;
    });
  }, [searchQuery, selectedType, properties]);

  const handleDelete = async (id: string) => {
    if (!user) {
      setShowDemoGateNotice(true);
      return;
    }
    if (typeof window !== 'undefined' && window.confirm('Are you sure you want to delete this property? This will remove associated loans and valuation records.')) {
      try {
        const response = await fetch(`/api/properties/${id}`, {
          method: 'DELETE',
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message || 'Failed to delete property');
        }
        setProperties(prev => prev.filter(p => p.id !== id));
      } catch (error) {
        console.error('Error deleting property:', error);
        alert(error instanceof Error ? error.message : 'Failed to delete property');
      }
    }
  };

  const handleExportCSV = () => {
    if (properties.length === 0) return;

    const escapeCsv = (val: string | number) => {
      const str = String(val ?? '');
      return `"${str.replace(/"/g, '""')}"`;
    };

    const headers = [
      'Address',
      'City',
      'State',
      'ZIP',
      'Type',
      'Units',
      'Current Value ($)',
      'Purchase Price ($)',
      'Mortgage Balance ($)',
      'Net Equity ($)',
      'Monthly Rent ($)',
      'Monthly Expenses ($)',
      'Mortgage Payment ($)',
      'Net Monthly Cash Flow ($)',
    ];

    const rows = properties.map(p => {
      const debtBal = p.mortgageBalance || 0;
      const equity = p.currentValue - debtBal;
      const debt = p.mortgagePayment || 0;
      const rent = p.monthlyIncome || 0;
      const exp = p.monthlyExpenses || 0;
      const net = rent - exp - debt;
      const units = p.numberOfUnits || p.units?.length || 1;

      return [
        escapeCsv(p.address),
        escapeCsv(p.city),
        escapeCsv(p.state),
        escapeCsv(p.zipCode || ''),
        escapeCsv(p.propertyType),
        units,
        p.currentValue,
        p.purchasePrice,
        debtBal,
        equity,
        rent,
        exp,
        debt,
        net,
      ].join(',');
    });

    const totalUnits = properties.reduce((s, p) => s + (p.numberOfUnits || p.units?.length || 1), 0);
    const totalVal = properties.reduce((s, p) => s + p.currentValue, 0);
    const totalPurch = properties.reduce((s, p) => s + p.purchasePrice, 0);
    const totalDebt = properties.reduce((s, p) => s + (p.mortgageBalance || 0), 0);
    const totalEq = totalVal - totalDebt;
    const totalRent = properties.reduce((s, p) => s + (p.monthlyIncome || 0), 0);
    const totalExp = properties.reduce((s, p) => s + (p.monthlyExpenses || 0), 0);
    const totalPmt = properties.reduce((s, p) => s + (p.mortgagePayment || 0), 0);
    const totalNet = totalRent - totalExp - totalPmt;

    const totalsRow = [
      escapeCsv('PORTFOLIO TOTALS'),
      escapeCsv(`${properties.length} Properties`),
      escapeCsv('-'),
      escapeCsv('-'),
      escapeCsv('All'),
      totalUnits,
      totalVal,
      totalPurch,
      totalDebt,
      totalEq,
      totalRent,
      totalExp,
      totalPmt,
      totalNet,
    ].join(',');

    const csvString = '\uFEFF' + [headers.join(','), ...rows, totalsRow].join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `propensity_portfolio_properties_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  if (loading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="text-center py-16">
          <p className="text-gray-600">Loading properties...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8 animate-fade-in-up">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
            My Properties
          </h1>
          <p className="text-gray-600 mt-1">
            Manage and track your real estate portfolio ({properties.length} active assets)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 print:hidden no-print">
          <Button
            variant="outline"
            onClick={handleExportCSV}
            className="flex items-center gap-2 border-gray-200 text-gray-700 hover:bg-gray-50 btn-press shadow-sm cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </Button>
          <Button
            variant="outline"
            onClick={handlePrint}
            className="flex items-center gap-2 border-gray-200 text-gray-700 hover:bg-gray-50 btn-press shadow-sm cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print Report
          </Button>
          <Link
            href="/properties/add"
            className="bg-blue-600 text-white px-5 py-2.5 rounded-xl font-medium hover:bg-blue-700 transition-all duration-200 flex items-center gap-2 shadow-sm btn-press"
          >
            <PlusCircle className="w-5 h-5" />
            Add Property
          </Link>
        </div>
      </div>

      {/* Search and Filters */}
      {showDemoGateNotice && !user && (
        <div className="mb-6 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 text-white rounded-2xl p-5 sm:p-6 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-in-up print:hidden no-print">
          <div className="flex items-start gap-3.5">
            <div className="p-2.5 bg-white/15 rounded-xl shrink-0 mt-0.5">
              <Lock className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold">
                Please create an account to access these features
              </h2>
              <p className="text-xs sm:text-sm text-blue-100 mt-1 leading-relaxed">
                Adding, editing, or deleting properties is disabled in Beta Demo Mode. Create a free investor account to build and manage your own portfolio.
              </p>
            </div>
          </div>
          <Link
            href="/signup"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-white text-blue-700 hover:bg-blue-50 font-bold text-sm rounded-xl shadow-sm transition-all shrink-0"
          >
            Create an Account
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-4 mb-8 animate-fade-in-up print:hidden no-print" style={{ animationDelay: '50ms' }}>
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <Input
            type="text"
            placeholder="Search by address, city, or state..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 h-11"
          />
        </div>

        {/* Type Filter Pills */}
        <div className="flex items-center gap-2 flex-wrap">
          {propertyTypeFilters.map((filter) => (
            <button
              key={filter.value}
              onClick={() => setSelectedType(filter.value)}
              className={cn(
                'px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 btn-press',
                selectedType === filter.value
                  ? 'bg-gray-900 text-white shadow-xs'
                  : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
              )}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {/* Print-Only Institutional Property Directory Schedule */}
      <div className="hidden print:block mb-6 space-y-4 text-slate-900 text-xs">
        <div className="border-b-2 border-slate-900 pb-3 flex items-end justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-blue-700">
              Propensity Real Estate Intelligence &bull; Asset Inventory
            </p>
            <h2 className="text-lg font-extrabold text-slate-900 mt-0.5">
              Portfolio Properties &amp; Rent Roll Directory ({filteredProperties.length} Assets)
            </h2>
            <p className="text-xs text-slate-600">Prepared For: {displayName}</p>
          </div>
          <div className="text-right text-[11px] text-slate-600">
            <p className="font-semibold text-slate-900">
              Date: {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
            </p>
          </div>
        </div>

        <table className="w-full border border-slate-300 text-[11px]">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-300 text-left font-bold text-slate-700">
              <th className="py-1.5 px-2">Property Address</th>
              <th className="py-1.5 px-2">Type / Units</th>
              <th className="py-1.5 px-2 text-right">Purchase Price</th>
              <th className="py-1.5 px-2 text-right">Market Value</th>
              <th className="py-1.5 px-2 text-right">Loan Balance</th>
              <th className="py-1.5 px-2 text-right">Net Equity</th>
              <th className="py-1.5 px-2 text-right">Monthly Rent</th>
              <th className="py-1.5 px-2 text-right">Net Cash Flow</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {filteredProperties.map((p) => {
              const debtBal = p.mortgageBalance || 0;
              const eq = p.currentValue - debtBal;
              const rent = p.monthlyIncome || 0;
              const net = rent - (p.monthlyExpenses || 0) - (p.mortgagePayment || 0);
              const units = p.numberOfUnits || p.units?.length || 1;
              return (
                <tr key={p.id}>
                  <td className="py-1.5 px-2 font-semibold text-slate-900">
                    {p.address} ({p.city}, {p.state})
                  </td>
                  <td className="py-1.5 px-2 capitalize">
                    {p.propertyType} ({units} {units === 1 ? 'unit' : 'units'})
                  </td>
                  <td className="py-1.5 px-2 text-right">${p.purchasePrice.toLocaleString()}</td>
                  <td className="py-1.5 px-2 text-right font-medium">${p.currentValue.toLocaleString()}</td>
                  <td className="py-1.5 px-2 text-right">${debtBal.toLocaleString()}</td>
                  <td className="py-1.5 px-2 text-right font-semibold text-emerald-800">${eq.toLocaleString()}</td>
                  <td className="py-1.5 px-2 text-right">${rent.toLocaleString()}/mo</td>
                  <td className="py-1.5 px-2 text-right font-bold text-emerald-800">
                    {net >= 0 ? '+' : ''}${net.toLocaleString()}/mo
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Properties Grid */}
      {filteredProperties.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 items-stretch print:hidden no-print">
          {filteredProperties.map((property, index) => (
            <div
              key={property.id}
              className="animate-fade-in-up h-full"
              style={{ animationDelay: `${(index + 1) * 50}ms` }}
            >
              <PropertyGridCard
                property={property}
                onDelete={handleDelete}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-16 animate-fade-in-up">
          <div className="bg-gray-100 p-4 rounded-full mb-4">
            <Building2 className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            No properties found
          </h3>
          <p className="text-gray-600 text-center max-w-md mb-6">
            {searchQuery || selectedType !== 'all'
              ? 'Try adjusting your search or filter criteria.'
              : 'Get started by adding your first investment property.'}
          </p>
          <Link
            href="/properties/add"
            className="bg-blue-600 text-white px-6 py-3 rounded-xl font-medium hover:bg-blue-700 transition-colors flex items-center gap-2"
          >
            <PlusCircle className="w-5 h-5" />
            Add Property
          </Link>
        </div>
      )}
    </div>
  );
}
