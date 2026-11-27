-- ============================================================================
-- Migration 008: Complete Schema for Multi-Unit, Settings, Auth & Beta Feedback
-- Run this script once in your Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Property Units (Multi-Family & Commercial Rent Rolls)
CREATE TABLE IF NOT EXISTS property_units (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  unit_number TEXT NOT NULL,
  bedrooms INT,
  bathrooms NUMERIC(3,1),
  square_feet INT,
  monthly_rent NUMERIC(10,2) NOT NULL DEFAULT 0,
  lease_status TEXT NOT NULL DEFAULT 'occupied' CHECK (lease_status IN ('occupied', 'vacant', 'month-to-month')),
  tenant_name TEXT,
  lease_end_date DATE,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_property_units_property ON property_units(property_id);
CREATE INDEX IF NOT EXISTS idx_property_units_status ON property_units(lease_status);

-- 2. User Settings (Theme, Thresholds, BYOK AI Keys & MCP Endpoint)
CREATE TABLE IF NOT EXISTS user_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE,
  theme TEXT NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark', 'system')),
  default_market TEXT NOT NULL DEFAULT 'Muskegon, MI',
  refi_spread_threshold NUMERIC(5,2) NOT NULL DEFAULT 0.75,
  min_equity_threshold NUMERIC(5,2) NOT NULL DEFAULT 25.0,
  currency TEXT NOT NULL DEFAULT 'USD ($)',
  ai_provider TEXT NOT NULL DEFAULT 'gemini',
  ai_api_key_encrypted TEXT,
  mcp_endpoint TEXT DEFAULT 'http://localhost:8000/sse',
  notifications JSONB DEFAULT '{"email_digest": true, "refi_alerts": true, "lease_reminders": true, "debt_warnings": true}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_settings_user ON user_settings(user_id);

-- 3. Subscriptions (Free Starter vs Propensity Pro)
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE,
  tier TEXT NOT NULL DEFAULT 'free' CHECK (tier IN ('free', 'pro')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'canceled', 'past_due', 'trialing')),
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON subscriptions(user_id);

-- 4. Beta Tester Feedback Table
CREATE TABLE IF NOT EXISTS beta_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  tester_name TEXT,
  tester_email TEXT,
  rating INT DEFAULT 5 CHECK (rating >= 1 AND rating <= 5),
  category TEXT NOT NULL DEFAULT 'general',
  page_path TEXT,
  comment TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_beta_feedback_created ON beta_feedback(created_at DESC);

-- 5. Add optional user_id to properties for multi-user support (nullable so demo/seed properties stay visible)
ALTER TABLE properties
ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_properties_user_id ON properties(user_id);
