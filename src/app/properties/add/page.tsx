'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, AlertCircle, Lock, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { AddPropertyForm } from '@/components/forms';
import { AddPropertyFormData } from '@/lib/validations';
import { useAuth } from '@/components/auth/AuthProvider';

export default function AddPropertyPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (data: AddPropertyFormData) => {
    if (!user) {
      router.push('/signup');
      return;
    }
    setIsSubmitting(true);
    setError(null);

    try {
      const { createProperty } = await import('@/lib/supabase/services/property.service');
      await createProperty(data as any);

      router.push('/properties');
      router.refresh();
    } catch (err) {
      console.error('Error saving property:', err);
      setError(err instanceof Error ? err.message : 'An unexpected error occurred');
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    router.back();
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center gap-4 animate-fade-in-up">
            <Link
              href="/properties"
              className="p-2 -ml-2 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </Link>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
                Add New Property
              </h1>
              <p className="text-gray-600 mt-1">
                Add a property to your investment portfolio
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Form Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {!user && (
          <div className="mb-6 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 text-white rounded-2xl p-5 sm:p-6 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-in-up">
            <div className="flex items-start gap-3.5">
              <div className="p-2.5 bg-white/15 rounded-xl shrink-0 mt-0.5">
                <Lock className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold">
                  Please create an account to access these features
                </h2>
                <p className="text-xs sm:text-sm text-blue-100 mt-1 leading-relaxed">
                  You can preview the property underwriting form below in Demo Mode, but adding and saving properties requires a free investor account.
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

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3 text-red-700 animate-fade-in-up">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm font-medium">{error}</p>
          </div>
        )}

        <AddPropertyForm onSubmit={handleSubmit} onCancel={handleCancel} />
      </div>
    </div>
  );
}
