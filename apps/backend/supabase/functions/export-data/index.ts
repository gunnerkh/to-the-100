import { consoleLogger } from '../_shared/http.ts'
import { lookUpSessionWithSupabase, missingSupabaseEnvMessage, supabaseEnvFrom, supabaseExportStore } from '../_shared/supabaseRest.ts'
import { createExportDataHandler } from './handler.ts'

// Wiring only; the logic and its tests are in handler.ts.
const supabase = supabaseEnvFrom((name) => Deno.env.get(name))
if (!supabase) throw new Error(missingSupabaseEnvMessage)

Deno.serve(
  createExportDataHandler({
    lookUpSession: lookUpSessionWithSupabase(supabase),
    store: supabaseExportStore(supabase),
    log: consoleLogger,
  }),
)
