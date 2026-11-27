import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';

console.log('🔍 Propensity - Supabase Connectivity & Security Verification\n');

// 1. Read environment variables from .env.local
const envPath = path.join(process.cwd(), '.env.local');
if (!fs.existsSync(envPath)) {
  console.error('❌ .env.local file not found.');
  process.exit(1);
}

const envContent = fs.readFileSync(envPath, 'utf8');
const envVars = {};
for (const line of envContent.split('\n')) {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#')) {
    const [key, ...valParts] = trimmed.split('=');
    if (key) {
      envVars[key.trim()] = valParts.join('=').trim();
    }
  }
}

const supabaseUrl = envVars['NEXT_PUBLIC_SUPABASE_URL'];
const supabaseKey = envVars['NEXT_PUBLIC_SUPABASE_ANON_KEY'];
const useSupabase = envVars['NEXT_PUBLIC_USE_SUPABASE'];

console.log(`📌 Target Project URL: ${supabaseUrl || 'MISSING'}`);
console.log(`📌 Anon Key: ${supabaseKey ? (supabaseKey.substring(0, 16) + '...') : 'MISSING'}`);
console.log(`📌 Feature Flag NEXT_PUBLIC_USE_SUPABASE: ${useSupabase}\n`);

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase URL or Anon Key in .env.local');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function runAudit() {
  const tables = [
    'properties',
    'capital_structures',
    'loans',
    'valuation_snapshots',
    'loan_balance_snapshots',
    'leases',
    'expenses',
    'alert_rules',
    'generated_alerts',
    'user_alert_state',
    'market_data',
    'property_units',
    'user_settings',
    'subscriptions',
    'beta_feedback',
  ];

  console.log('--- Testing Table Connectivity & Read Access ---');
  let connectionSuccessful = false;

  for (const table of tables) {
    try {
      const { data, error, count } = await supabase
        .from(table)
        .select('*', { count: 'exact' })
        .limit(1);

      if (error) {
        console.log(`⚠️  Table [${table}]: Error (${error.code || ''} - ${error.message})`);
      } else {
        console.log(`✅ Table [${table}]: Connected (Row Count: ${count ?? 0})`);
        connectionSuccessful = true;
      }
    } catch (e) {
      console.log(`❌ Table [${table}]: Request failed (${e.message})`);
    }
  }

  // Also inspect properties and loans
  try {
    const { data: sampleProps } = await supabase
      .from('properties')
      .select('id, address, city, state, property_type, purchase_price');
    const { data: sampleLoans } = await supabase
      .from('loans')
      .select('id, property_id, original_principal, monthly_payment, interest_rate, status');
    if (sampleProps) {
      console.log('\n--- Active Properties & Loans in Supabase ---');
      for (const p of sampleProps) {
        const loan = sampleLoans?.find(l => l.property_id === p.id);
        console.log(`🏠 ${p.address} (${p.city}, ${p.state}) | Loan: $${loan?.original_principal ?? 0} @ ${loan?.interest_rate ?? 'NULL'}%`);
      }
    }
  } catch (e) {
    // ignore
  }

  console.log('\n--- Security & RLS Assessment ---');
  if (connectionSuccessful) {
    console.log('ℹ️  Anonymous Read Access: Permitted with public anon key.');
    console.log('⚠️  Row Level Security (RLS) Advisory:');
    console.log('   The anon key is exposed to browser client bundles (prefixed with NEXT_PUBLIC_).');
    console.log('   If your tables do not have RLS enabled in Supabase, any visitor could theoretically read/write.');
    console.log('   👉 Recommended action before public deployment:');
    console.log('      Enable Row Level Security (RLS) in Supabase Dashboard → Authentication & Table Policies.');
  } else {
    console.log('❌ Could not establish connection. Check your network access or verify the anon key.');
  }

  console.log('\nAudit complete.');
}

runAudit();
