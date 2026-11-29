import { createFakeAdapter, fakeAdapterId, type FakeScript } from './fake.ts'
import { isComplianceVerified, type VendorAdapter, type VendorCompliance } from './types.ts'
import { vertexAdapterFromEnv, vertexAdapterId, type EnvReader } from './vertexGemini.ts'

/**
 * Which vendor the edge function and the evaluation runner use, chosen by AI_VENDOR. A real
 * vendor is refused until all four compliance items are "verified" here. Changing a status is a
 * pull request that links the signed terms, so the gate is reviewed and in git history.
 */

export const vendorEnvVar = 'AI_VENDOR'
/** Only for local runs and tests: allows AI_VENDOR=fake. Never set in a hosted project. */
export const allowFakeEnvVar = 'AI_ALLOW_FAKE_VENDOR'

export const vendorCompliance: Record<string, VendorCompliance> = {
  [vertexAdapterId]: {
    euOrJapanProcessing: 'toVerify',
    zeroRetention: 'toVerify',
    noTrainingOnInputs: 'toVerify',
    dpaSigned: 'toVerify',
  },
}

export type VendorSelection =
  | { ok: true; adapter: VendorAdapter }
  | { ok: false; problem: 'notConfigured' | 'unknownVendor' | 'fakeNotAllowed' | 'complianceNotVerified' | 'missingSecrets'; detail: string }

export const selectVendor = (
  env: EnvReader,
  options: { fakeScript?: FakeScript; fetchImpl?: typeof fetch; compliance?: Record<string, VendorCompliance> } = {},
): VendorSelection => {
  const vendor = env(vendorEnvVar)?.trim()
  if (!vendor) return { ok: false, problem: 'notConfigured', detail: `${vendorEnvVar} is not set` }
  if (vendor === fakeAdapterId) {
    if (env(allowFakeEnvVar) !== '1') return { ok: false, problem: 'fakeNotAllowed', detail: `${allowFakeEnvVar}=1 is required for the fake vendor` }
    const script: FakeScript = options.fakeScript ?? (() => ({ raw: '{"imageKind":"notFood","items":[]}' }))
    return { ok: true, adapter: createFakeAdapter(script) }
  }
  if (vendor !== vertexAdapterId) return { ok: false, problem: 'unknownVendor', detail: `unknown ${vendorEnvVar} "${vendor}"` }
  const compliance = (options.compliance ?? vendorCompliance)[vendor]
  if (!compliance || !isComplianceVerified(compliance)) {
    return { ok: false, problem: 'complianceNotVerified', detail: `${vendor} has unverified compliance items` }
  }
  const built = vertexAdapterFromEnv(env, options.fetchImpl)
  if (!built.ok) return { ok: false, problem: 'missingSecrets', detail: `missing ${built.missing.join(', ')}` }
  return { ok: true, adapter: built.adapter }
}
