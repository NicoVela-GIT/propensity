-- Migration: 007_user_settings_and_subscriptions.sql
-- Stores user preferences (theme, default market, BYOK API credentials, MCP endpoint) and subscription tiers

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

COMMENT ON TABLE user_settings IS 'User personalization, portfolio thresholds, and AI/MCP connections';

-- Subscriptions Table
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
CREATE INDEX IF NOT EXISTS idx_subscriptions_tier ON subscriptions(tier);

COMMENT ON TABLE subscriptions IS 'Tracks user tier status (Free Starter vs Propensity Pro)';

-- Auto-update trigger for user_settings
DROP TRIGGER IF EXISTS trg_user_settings_updated_at ON user_settings;
CREATE TRIGGER trg_user_settings_updated_at
    BEFORE UPDATE ON user_settings
    FOR EACH ROW EXECUTE FUNCTION update_property_units_updated_at();

-- Auto-update trigger for subscriptions
DROP TRIGGER IF EXISTS trg_subscriptions_updated_at ON subscriptions;
CREATE TRIGGER trg_subscriptions_updated_at
    BEFORE UPDATE ON subscriptions
    FOR EACH ROW EXECUTE FUNCTION update_property_units_updated_at();
