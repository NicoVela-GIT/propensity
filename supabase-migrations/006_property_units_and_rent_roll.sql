-- Migration: 006_property_units_and_rent_roll.sql
-- Supports multi-family and commercial multi-unit rent rolls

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

COMMENT ON TABLE property_units IS 'Stores individual apartment or commercial units for multi-family and commercial properties';
COMMENT ON COLUMN property_units.unit_number IS 'Identifier for unit (e.g. Unit 1, Apt 2B, Suite 101)';
COMMENT ON COLUMN property_units.monthly_rent IS 'Contracted monthly rent for this unit';
COMMENT ON COLUMN property_units.lease_status IS 'Occupancy state: occupied, vacant, or month-to-month';

-- Trigger for auto-updating updated_at
CREATE OR REPLACE FUNCTION update_property_units_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE 'plpgsql';

DROP TRIGGER IF EXISTS trg_property_units_updated_at ON property_units;
CREATE TRIGGER trg_property_units_updated_at
    BEFORE UPDATE ON property_units
    FOR EACH ROW EXECUTE FUNCTION update_property_units_updated_at();
