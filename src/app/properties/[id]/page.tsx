'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowLeft, MapPin, Pencil, Trash2, Printer, Lock, ArrowRight } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import {
  PropertyOverview,
  FinancialPerformance,
  LeaseInformation,
  PropertyValueSidebar,
} from '@/components/properties';
import UpdateValueModal from '@/components/properties/UpdateValueModal';
import { getPropertyById } from '@/lib/supabase/services/property.service';
import { addValuationSnapshot } from '@/lib/supabase/repositories/properties.repository';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Property } from '@/lib/types';

const propertyTypeLabels: Record<string, string> = {
  'single-family': 'Single Family',
  'multi-family': 'Multi Family',
  'condo': 'Condo',
  'townhouse': 'Townhouse',
  'commercial': 'Commercial',
};

export default function PropertyDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const propertyId = params.id as string;
  
  const [property, setProperty] = useState<Property | null>(null);
  const [loading, setLoading] = useState(true);
  const [isUpdateValueModalOpen, setIsUpdateValueModalOpen] = useState(false);
  const [showDemoGateNotice, setShowDemoGateNotice] = useState(false);

  const fetchProperty = async () => {
    const data = await getPropertyById(propertyId);
    setProperty(data);
    setLoading(false);
  };

  useEffect(() => {
    fetchProperty();
  }, [propertyId]);

  const handleUpdateValue = async (newValue: number, source: 'manual' | 'zillow' | 'redfin') => {
    try {
      // Add new valuation snapshot
      await addValuationSnapshot({
        property_id: propertyId,
        effective_date: new Date().toISOString().split('T')[0],
        estimated_value: newValue,
        source: source,
        confidence: source === 'manual' ? 'medium' : 'high',
      });

      // Refresh property data
      await fetchProperty();
      
      alert('✅ Property value updated successfully!');
    } catch (error) {
      console.error('Failed to update value:', error);
      throw error;
    }
  };

  const handleZillowClick = async () => {
    if (!property) return;
    
    // Track that user viewed Zillow - could optionally save a snapshot here
    const addressEncoded = encodeURIComponent(`${property.address}, ${property.city}, ${property.state}`);
    window.open(`https://www.zillow.com/homes/${addressEncoded}`, '_blank');
  };

  const handleRedfinClick = async () => {
    if (!property) return;
    
    // Track that user viewed Redfin - could optionally save a snapshot here
    const addressEncoded = encodeURIComponent(`${property.address}, ${property.city}, ${property.state}`);
    window.open(`https://www.redfin.com/search?q=${addressEncoded}`, '_blank');
  };

  const handleEditValue = () => {
    if (!user) {
      setShowDemoGateNotice(true);
      return;
    }
    setIsUpdateValueModalOpen(true);
  };

  const handleEditMortgage = () => {
    router.push(`/properties/${propertyId}/edit`);
  };

  const handleDelete = async () => {
    if (!user) {
      setShowDemoGateNotice(true);
      return;
    }
    if (window.confirm('Are you sure you want to delete this property? This will remove all associated loans, valuations, and lease records.')) {
      try {
        const response = await fetch(`/api/properties/${propertyId}`, {
          method: 'DELETE',
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message || 'Failed to delete property');
        }
        router.push('/properties');
        router.refresh();
      } catch (error) {
        console.error('Error deleting property:', error);
        alert(error instanceof Error ? error.message : 'Failed to delete property');
      }
    }
  };

  if (loading) {
    return (
      <div className="p-8">
        <div className="text-center py-16">
          <p className="text-gray-600">Loading property...</p>
        </div>
      </div>
    );
  }

  if (!property) {
    return (
      <div className="p-8">
        <div className="text-center py-16">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Property Not Found</h2>
          <p className="text-gray-600 mb-6">The property you're looking for doesn't exist.</p>
          <Link
            href="/properties"
            className="text-blue-600 font-medium hover:text-blue-700"
          >
            ← Back to Properties
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            {/* Left: Back button + Property info */}
            <div className="flex items-start gap-4 animate-fade-in-up">
              <button
                onClick={() => router.push('/properties')}
                className="p-2 -ml-2 rounded-lg hover:bg-gray-100 transition-colors mt-1 print:hidden no-print"
              >
                <ArrowLeft className="w-5 h-5 text-gray-600" />
              </button>
              <div>
                <p className="hidden print:block text-[10px] font-bold uppercase tracking-widest text-blue-700 mb-1">
                  Propensity Real Estate Intelligence &bull; Individual Property Underwriting Sheet
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
                  {property.address}
                </h1>
                <div className="flex flex-wrap items-center gap-3 mt-2">
                  <div className="flex items-center gap-1.5 text-gray-500">
                    <MapPin className="w-4 h-4" />
                    <span>
                      {property.city}, {property.state} {property.zipCode}
                    </span>
                  </div>
                  <Badge
                    variant="secondary"
                    className="bg-blue-100 text-blue-700 hover:bg-blue-100"
                  >
                    {propertyTypeLabels[property.propertyType] || property.propertyType}
                  </Badge>
                </div>
              </div>
            </div>

            {/* Right: Action buttons */}
            <div className="flex items-center gap-3 animate-fade-in-up print:hidden no-print" style={{ animationDelay: '50ms' }}>
              <Button
                variant="outline"
                onClick={() => typeof window !== 'undefined' && window.print()}
                className="flex items-center gap-2 border-gray-200 text-gray-700 hover:bg-gray-50 btn-press cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Print Report
              </Button>
              <Link
                href={`/properties/${property.id}/edit`}
                className="inline-flex items-center px-4 py-2 rounded-md text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 btn-press"
              >
                <Pencil className="w-4 h-4 mr-2" />
                Edit Property
              </Link>
              <Button
                variant="outline"
                onClick={handleDelete}
                className="text-red-600 border-red-200 hover:bg-red-50 hover:border-red-300 btn-press cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {showDemoGateNotice && !user && (
          <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 text-white rounded-2xl p-5 sm:p-6 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-in-up print:hidden no-print">
            <div className="flex items-start gap-3.5">
              <div className="p-2.5 bg-white/15 rounded-xl shrink-0 mt-0.5">
                <Lock className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold">
                  Please create an account to access these features
                </h2>
                <p className="text-xs sm:text-sm text-blue-100 mt-1 leading-relaxed">
                  Modifying valuations, editing loan terms, or deleting properties is disabled in Beta Demo Mode. Create a free investor account to manage your own portfolio.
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

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Main Content */}
          <div className="flex-1 space-y-6">
            <PropertyOverview property={property} />
            <FinancialPerformance property={property} />
            <LeaseInformation property={property} />
          </div>

          {/* Right Sidebar */}
          <div className="lg:w-80">
            <PropertyValueSidebar
              property={property}
              onEditValue={handleEditValue}
              onEditMortgage={handleEditMortgage}
              onZillowClick={handleZillowClick}
              onRedfinClick={handleRedfinClick}
            />
          </div>
        </div>
      </div>

      {/* Update Value Modal */}
      {property && (
        <UpdateValueModal
          propertyId={propertyId}
          currentValue={property.currentValue}
          address={property.address}
          isOpen={isUpdateValueModalOpen}
          onClose={() => setIsUpdateValueModalOpen(false)}
          onUpdate={handleUpdateValue}
        />
      )}
    </div>
  );
}

