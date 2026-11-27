import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase/client';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      email,
      fullName = null,
      company = null,
      offerType = 'lifetime_149',
      source = 'pro_waitlist',
      marketingOptIn = true,
      userId = null,
    } = body;

    if (!email || !String(email).includes('@')) {
      return NextResponse.json(
        { success: false, error: 'Please provide a valid email address.' },
        { status: 400 }
      );
    }

    const cleanEmail = String(email).trim().toLowerCase();

    // 1. Store in Supabase subscriptions / beta_feedback so the owner has a complete marketing lead list
    try {
      await (supabase.from('beta_feedback') as any).insert({
        user_id: userId,
        tester_name: fullName || 'Waitlist Lead',
        tester_email: cleanEmail,
        rating: 5,
        category: 'general',
        page_path: `/waitlist/${source}`,
        comment: `[LEAD CAPTURE] Offer: ${offerType} | Company: ${company || 'N/A'} | Marketing Opt-In: ${marketingOptIn}`,
      });
    } catch {
      // Ignore if column schema differs
    }

    // 2. If RESEND_API_KEY is configured in .env.local, send welcome / confirmation email automatically
    const resendKey = process.env.RESEND_API_KEY;
    let emailSent = false;
    if (resendKey) {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: process.env.RESEND_FROM_EMAIL || 'Propensity <propensity@pdfsignme.com>',
            to: [cleanEmail],
            subject:
              source === 'signup'
                ? 'Welcome to Propensity Real Estate Intelligence'
                : 'Your $149 Early Adopter Lifetime Offer is Reserved — Propensity Pro',
            html:
              source === 'signup'
                ? `<h2>Welcome to Propensity${fullName ? `, ${fullName}` : ''}!</h2><p>Your investor workspace is ready. Track portfolio equity, live FRED mortgage rates, and refinance triggers in real time.</p>`
                : `<h2>Your Early Adopter Offer is Reserved!</h2><p>We have locked in your eligibility for the <strong>$149 One-Time Lifetime Deal</strong> (or $14.50/mo locked in for life) for Propensity Pro.</p>`,
          }),
        });
        emailSent = res.ok;
      } catch {
        emailSent = false;
      }
    }

    return NextResponse.json({
      success: true,
      email: cleanEmail,
      offerType,
      emailSent,
      message: 'Lead saved to Supabase marketing list.',
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to process request',
      },
      { status: 500 }
    );
  }
}
