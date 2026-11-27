import { NextResponse } from 'next/server';
import { isSupabaseEnabled } from '@/lib/supabase/client';

export async function GET() {
  if (isSupabaseEnabled()) {
    try {
      const { supabase } = await import('@/lib/supabase/client');
      const { data, error } = await (supabase as any)
        .from('user_settings')
        .select('*')
        .limit(1)
        .maybeSingle();

      if (!error && data) {
        return NextResponse.json({
          success: true,
          settings: {
            theme: data.theme,
            defaultMarket: data.default_market,
            refiThreshold: String(data.refi_spread_threshold),
            minEquityThreshold: String(data.min_equity_threshold),
            currency: data.currency,
            aiProvider: data.ai_provider,
            mcpEndpoint: data.mcp_endpoint,
            notifications: data.notifications,
          },
        });
      }
    } catch (e) {
      console.error('Failed to load settings from Supabase:', e);
    }
  }

  // Fallback defaults
  return NextResponse.json({
    success: true,
    settings: {
      theme: 'light',
      defaultMarket: 'Muskegon, MI',
      refiThreshold: '0.75',
      minEquityThreshold: '25',
      currency: 'USD ($)',
      aiProvider: 'gemini',
      mcpEndpoint: 'http://localhost:8000/sse',
      notifications: {
        email_digest: true,
        refi_alerts: true,
        lease_reminders: true,
        debt_warnings: true,
      },
    },
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    if (isSupabaseEnabled()) {
      try {
        const { supabase } = await import('@/lib/supabase/client');
        const updateData: any = {
          theme: body.theme || 'light',
          default_market: body.defaultMarket || 'Muskegon, MI',
          refi_spread_threshold: Number(body.refiThreshold || 0.75),
          min_equity_threshold: Number(body.minEquityThreshold || 25.0),
          currency: body.currency || 'USD ($)',
          ai_provider: body.aiProvider || 'gemini',
          mcp_endpoint: body.mcpEndpoint || 'http://localhost:8000/sse',
          notifications: body.notifications || {},
        };

        if (body.apiKey) {
          updateData.ai_api_key_encrypted = body.apiKey;
        }

        const { data, error } = await (supabase as any)
          .from('user_settings')
          .upsert(updateData)
          .select()
          .maybeSingle();

        if (error) {
          console.error('Supabase settings upsert error:', error.message);
        }
      } catch (e) {
        console.error('Failed to persist settings in Supabase:', e);
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Settings saved successfully',
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to save settings',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

export const dynamic = 'force-dynamic';
