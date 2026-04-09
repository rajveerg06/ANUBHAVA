import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://smhhqcajfxmbvvsuumyn.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNtaGhxY2FqZnhtYnZ2c3V1bXluIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MjkwMzY5NzcsImV4cCI6MjA0NDYxMjk3N30.LZvnkT1nE3sxcVfJGWP-CXaWllYVIAVB-nJRs3C5jyY';
const supabase = createClient(supabaseUrl, supabaseKey);

const userId = 'e6e8b2b9-7757-4ff4-bdec-9bf725611ed3';

async function diagnosticCheck() {
  console.log('🔍 Checking private_sessions table...\n');

  // 1. Check if table exists and has policies
  console.log('1️⃣ Checking RLS policies on private_sessions:');
  const { data: policies, error: policiesError } = await supabase
    .rpc('execute_sql', { sql: "SELECT policyname FROM pg_policies WHERE tablename = 'private_sessions'" })
    .catch(() => ({ data: null, error: { message: 'RPC not available, will check via direct query' } }));

  if (policies) {
    console.log(`   Found ${policies.length} policies`);
    policies.forEach(p => console.log(`   - ${p.policyname}`));
  } else {
    console.log('   (Using direct query instead)\n');
  }

  // 2. Query all private sessions
  console.log('\n2️⃣ Querying all private_sessions (no filter):');
  const { data: allSessions, error: allError } = await supabase
    .from('private_sessions')
    .select('*')
    .limit(100);

  if (allError) {
    console.log(`   ❌ Error: ${allError.message}`);
  } else {
    console.log(`   ✅ Found ${allSessions?.length || 0} total sessions`);
    if (allSessions && allSessions.length > 0) {
      console.log(`   Sample session:`, JSON.stringify(allSessions[0], null, 2));
    }
  }

  // 3. Query sessions for specific user as seeker
  console.log(`\n3️⃣ Querying sessions where user is seeker (${userId}):`);
  const { data: seekerSessions, error: seekerError } = await supabase
    .from('private_sessions')
    .select('id, title, status, seeker_id, swami_id, scheduled_at, preferred_datetime')
    .eq('seeker_id', userId);

  if (seekerError) {
    console.log(`   ❌ Error: ${seekerError.message}`);
  } else {
    console.log(`   ✅ Found ${seekerSessions?.length || 0} sessions as seeker`);
    seekerSessions?.forEach(s => {
      console.log(`   - ID: ${s.id}, Title: ${s.title}, Status: ${s.status}`);
      console.log(`     scheduled_at: ${s.scheduled_at}, preferred_datetime: ${s.preferred_datetime}`);
    });
  }

  // 4. Query sessions where user is swami
  console.log(`\n4️⃣ Querying sessions where user is swami (${userId}):`);
  const { data: swamiSessions, error: swamiError } = await supabase
    .from('private_sessions')
    .select('id, title, status, seeker_id, swami_id, scheduled_at, preferred_datetime')
    .eq('swami_id', userId);

  if (swamiError) {
    console.log(`   ❌ Error: ${swamiError.message}`);
  } else {
    console.log(`   ✅ Found ${swamiSessions?.length || 0} sessions as swami`);
    swamiSessions?.forEach(s => {
      console.log(`   - ID: ${s.id}, Title: ${s.title}, Status: ${s.status}`);
      console.log(`     scheduled_at: ${s.scheduled_at}, preferred_datetime: ${s.preferred_datetime}`);
    });
  }

  console.log('\n✅ Diagnostic complete');
}

diagnosticCheck().catch(console.error);
