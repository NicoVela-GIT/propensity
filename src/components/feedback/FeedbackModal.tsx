'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import {
  MessageSquarePlus,
  Star,
  X,
  Send,
  CheckCircle2,
  Bug,
  Lightbulb,
  Sparkles,
  Layout,
} from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { cn } from '@/lib/utils';

interface FeedbackItem {
  id: string;
  tester_name: string | null;
  rating: number | null;
  category: string;
  page_path: string | null;
  comment: string;
  created_at: string;
}

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function FeedbackModal({ isOpen, onClose }: FeedbackModalProps) {
  const pathname = usePathname();
  const { user } = useAuth();

  const [testerName, setTesterName] = useState('');
  const [testerEmail, setTesterEmail] = useState('');
  const [rating, setRating] = useState<number>(5);
  const [category, setCategory] = useState<'ux' | 'feature' | 'bug' | 'general'>('feature');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [recentFeedback, setRecentFeedback] = useState<FeedbackItem[]>([]);

  useEffect(() => {
    if (user?.email) {
      setTesterEmail(user.email);
    }
    const storedName = typeof window !== 'undefined' ? localStorage.getItem('propensity_user_name') : null;
    if (user?.user_metadata?.full_name) {
      setTesterName(user.user_metadata.full_name);
    } else if (storedName) {
      setTesterName(storedName);
    }
  }, [user]);

  useEffect(() => {
    if (isOpen) {
      fetch('/api/feedback')
        .then((res) => res.json())
        .then((res) => {
          if (res.success && Array.isArray(res.data)) {
            setRecentFeedback(res.data.slice(0, 3));
          }
        })
        .catch(() => {});
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setSubmitting(true);

    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user?.id || null,
          tester_name: testerName.trim() || 'Beta Tester',
          tester_email: testerEmail.trim() || null,
          rating,
          category,
          page_path: pathname,
          comment: comment.trim(),
        }),
      });
      const result = await response.json();
      if (result.success) {
        setSubmitted(true);
        setComment('');
        if (result.data) {
          setRecentFeedback((prev) => [result.data, ...prev.slice(0, 2)]);
        }
        setTimeout(() => {
          setSubmitted(false);
          onClose();
        }, 1800);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const categories = [
    { id: 'feature', label: 'Feature Idea', icon: Lightbulb },
    { id: 'ux', label: 'UI / Usability', icon: Layout },
    { id: 'bug', label: 'Bug Report', icon: Bug },
    { id: 'general', label: 'General', icon: Sparkles },
  ] as const;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-lg overflow-hidden animate-fade-in-up">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-2.5">
            <MessageSquarePlus className="w-5 h-5" />
            <div>
              <h3 className="font-bold text-base">Beta Tester Feedback</h3>
              <p className="text-xs text-blue-100">
                Help shape Propensity &bull; Page: <code className="font-mono">{pathname}</code>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submitted ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h4 className="text-lg font-bold text-gray-900">Thank you for your feedback!</h4>
            <p className="text-sm text-gray-600">
              Your notes have been recorded for the product team.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {/* Star Rating */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">
                Overall Experience Rating
              </label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="p-1.5 rounded-lg hover:bg-amber-50 transition-colors cursor-pointer"
                  >
                    <Star
                      className={cn(
                        'w-6 h-6 transition-colors',
                        star <= rating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-gray-300'
                      )}
                    />
                  </button>
                ))}
                <span className="text-xs font-medium text-gray-600 ml-2">
                  {rating}/5 Stars
                </span>
              </div>
            </div>

            {/* Category */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">
                Feedback Type
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {categories.map((cat) => {
                  const Icon = cat.icon;
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={cn(
                        'flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-medium border transition-all cursor-pointer',
                        active
                          ? 'bg-blue-50 border-blue-600 text-blue-700 font-semibold'
                          : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                      )}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tester Name & Email */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Your Name (optional)
                </label>
                <input
                  type="text"
                  value={testerName}
                  onChange={(e) => setTesterName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Email (optional)
                </label>
                <input
                  type="email"
                  value={testerEmail}
                  onChange={(e) => setTesterEmail(e.target.value)}
                  placeholder="alex@example.com"
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Comment */}
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                What worked well or could be improved? *
              </label>
              <textarea
                required
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share your thoughts on this page, calculations, or workflow..."
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Recent Community Feedback */}
            {recentFeedback.length > 0 && (
              <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-2">
                  Recent Tester Notes
                </p>
                <div className="space-y-1.5 max-h-24 overflow-y-auto">
                  {recentFeedback.map((item) => (
                    <div key={item.id} className="text-xs text-gray-600 flex items-start gap-2">
                      <span className="font-semibold text-gray-800 whitespace-nowrap">
                        {item.tester_name || 'Tester'}:
                      </span>
                      <span className="line-clamp-1">{item.comment}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !comment.trim()}
                className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-5 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 transition-all shadow-sm cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {submitting ? 'Sending...' : 'Submit Feedback'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
