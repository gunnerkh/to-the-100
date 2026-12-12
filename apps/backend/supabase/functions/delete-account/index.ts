import {
  appleConfigFrom,
  appleRevoker,
  isRetrySecretRequest,
  isServiceRoleRequest,
  revenueCatClient,
  supabaseAccountDeletionStore,
  supabaseAuthAdmin,
} from '../_shared/accountDeletion.ts'
import { consoleLogger } from '../_shared/http.ts'
import { lookUpSessionWithSupabase, supabaseEnvFrom } from '../_shared/supabaseRest.ts'
import { createDeleteAccountHandler } from './handler.ts'

// Wiring only; the logic and its tests are in handler.ts.
const env = (name: string) => Deno.env.get(name)
const supabase = supabaseEnvFrom(env)
if (!supabase) throw new Error('SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY must be set')

const revenueCatKey = env('REVENUECAT_SECRET_API_KEY')
const apple = appleConfigFrom(env)

Deno.serve(
  createDeleteAccountHandler({
    lookUpSession: lookUpSessionWithSupabase(supabase),
    isServiceRequest: isServiceRoleRequest(supabase),
    isRetrySecretRequest: isRetrySecretRequest(env('ACCOUNT_DELETION_RETRY_SECRET')),
    store: supabaseAccountDeletionStore(supabase),
    revenueCat: revenueCatKey ? revenueCatClient(revenueCatKey) : null,
    apple: apple ? appleRevoker(apple) : null,
    auth: supabaseAuthAdmin(supabase),
    log: consoleLogger,
  }),
)
