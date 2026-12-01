import { supabaseDeletionReceiptLookup } from '../_shared/accountDeletion.ts'
import { consoleLogger } from '../_shared/http.ts'
import { supabaseEnvFrom } from '../_shared/supabaseRest.ts'
import { createAccountDeletionStatusHandler } from './handler.ts'

// Wiring only; the logic and its tests are in handler.ts. verify_jwt = false in config.toml (architecture 5.4.1).
const supabase = supabaseEnvFrom((name) => Deno.env.get(name))
if (!supabase) throw new Error('SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY must be set')

Deno.serve(createAccountDeletionStatusHandler({ receipts: supabaseDeletionReceiptLookup(supabase), log: consoleLogger }))
