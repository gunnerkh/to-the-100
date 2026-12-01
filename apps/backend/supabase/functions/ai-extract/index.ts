import { defaultLimits, resolveThresholds, selectVendor } from '@tothe100/core-ai-extraction'
import { aiConsentRequiredMajorFrom } from '../_shared/aiConsent.ts'
import { consoleLogger } from '../_shared/http.ts'
import { authenticateWithSupabase, missingAiConsentWithSupabase, supabaseEnvFrom, supabaseQuotaStore } from '../_shared/supabaseRest.ts'
import { createAiExtractHandler } from './handler.ts'

// Wiring only; the logic and its tests are in handler.ts. Secrets come from `supabase secrets set`
// (or a local, git-ignored .env for `supabase functions serve --env-file`), never from code.
const env = (name: string): string | undefined => Deno.env.get(name)

const supabase = supabaseEnvFrom(env)
if (!supabase) throw new Error('SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY must be set')

const vendor = selectVendor(env)
if (!vendor.ok) consoleLogger({ event: 'ai_vendor_unavailable', problem: vendor.problem })

Deno.serve(
  createAiExtractHandler({
    authenticate: authenticateWithSupabase(supabase),
    missingAiConsent: missingAiConsentWithSupabase(supabase, aiConsentRequiredMajorFrom(env)),
    quota: supabaseQuotaStore(supabase),
    adapter: vendor.ok ? vendor.adapter : null,
    thresholds: resolveThresholds({ unsure: env('AI_UNSURE_THRESHOLD'), drop: env('AI_DROP_THRESHOLD') }),
    limits: defaultLimits,
    log: consoleLogger,
  }),
)
