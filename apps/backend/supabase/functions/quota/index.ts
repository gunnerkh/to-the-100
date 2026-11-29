import { authenticateWithSupabase, supabaseEnvFrom, supabaseQuotaStore } from '../_shared/supabaseRest.ts'
import { createQuotaHandler } from './handler.ts'

// Wiring only; the logic and its tests are in handler.ts.
const supabase = supabaseEnvFrom((name) => Deno.env.get(name))
if (!supabase) throw new Error('SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY must be set')

Deno.serve(createQuotaHandler({ authenticate: authenticateWithSupabase(supabase), quota: supabaseQuotaStore(supabase) }))
