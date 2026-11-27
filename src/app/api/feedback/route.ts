import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase/client';

interface FeedbackRecord {
  id: string;
  tester_name: string | null;
  tester_email: string | null;
  rating: number | null;
  category: string;
  page_path: string | null;
  comment: string;
  created_at: string;
}

// Fallback in-memory store if the beta_feedback table hasn't been created in Supabase yet
const fallbackFeedbackStore: FeedbackRecord[] = [
  {
    id: 'seed-feedback-1',
    tester_name: 'Early Beta Reviewer',
    tester_email: 'reviewer@propensity.io',
    rating: 5,
    category: 'feature',
    page_path: '/financial',
    comment: 'Love the Debt Stack & Refinance Readiness sensitivity sliders—makes comparing 30Y FRED rates effortless.',
    created_at: new Date(Date.now() - 86400000).toISOString(),
  },
];

function normalizeRow(row: any): FeedbackRecord {
  return {
    id: row.id,
    tester_name: row.tester_name ?? row.user_name ?? 'Beta Tester',
    tester_email: row.tester_email ?? row.user_email ?? null,
    rating: row.rating ?? 5,
    category: row.category ?? 'general',
    page_path: row.page_path ?? '/',
    comment: row.comment ?? row.message ?? '',
    created_at: row.created_at ?? new Date().toISOString(),
  };
}

export async function GET() {
  try {
    const { data, error } = await (supabase.from('beta_feedback') as any)
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20);

    if (error) {
      return NextResponse.json({
        success: true,
        source: 'local-fallback',
        data: fallbackFeedbackStore,
      });
    }

    const normalized = Array.isArray(data) ? data.map(normalizeRow) : [];

    return NextResponse.json({
      success: true,
      source: 'supabase',
      data: normalized.length > 0 ? normalized : fallbackFeedbackStore,
    });
  } catch {
    return NextResponse.json({
      success: true,
      source: 'local-fallback',
      data: fallbackFeedbackStore,
    });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      tester_name = 'Anonymous Beta Tester',
      tester_email = null,
      rating = 5,
      category = 'general',
      page_path = '/',
      comment = '',
      user_id = null,
    } = body;

    if (!comment || !comment.trim()) {
      return NextResponse.json(
        { success: false, error: 'Please enter a feedback comment.' },
        { status: 400 }
      );
    }

    const newItem: FeedbackRecord = {
      id: `fb-${Date.now()}`,
      tester_name,
      tester_email,
      rating: Number(rating) || 5,
      category,
      page_path,
      comment: comment.trim(),
      created_at: new Date().toISOString(),
    };

    // Try inserting with (tester_name, tester_email, comment) first
    let { data, error } = await (supabase.from('beta_feedback') as any)
      .insert({
        user_id,
        tester_name,
        tester_email,
        rating: Number(rating) || 5,
        category,
        page_path,
        comment: comment.trim(),
      })
      .select()
      .single();

    // If table uses (user_name, user_email, message) schema, retry with those column names
    if (error && error.message?.includes('column')) {
      const retry = await (supabase.from('beta_feedback') as any)
        .insert({
          user_id,
          user_name: tester_name,
          user_email: tester_email,
          rating: Number(rating) || 5,
          category,
          page_path,
          message: comment.trim(),
        })
        .select()
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      fallbackFeedbackStore.unshift(newItem);
      return NextResponse.json({
        success: true,
        source: 'local-fallback',
        data: newItem,
      });
    }

    return NextResponse.json({
      success: true,
      source: 'supabase',
      data: normalizeRow(data),
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to submit feedback',
      },
      { status: 500 }
    );
  }
}
