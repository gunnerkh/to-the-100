import type { VendorAdapter, VendorCompliance } from './types'

/**
 * Typed placeholders for the real vendor comparison (architecture spike 1).
 * None of them makes a network call: create() throws until someone writes
 * the client, the compliance gate is verified and a key is provided through
 * the environment (never in code).
 *
 * The candidate list is a starting point for Hirao's spike, not a decision.
 * Every compliance field is "toVerify" until the signed terms say otherwise.
 */

export type RealVendorConfig = {
  model: string
  region: string
  /** Name of the environment variable that holds the key. The key itself is never passed around. */
  apiKeyEnvVar: string
  timeoutMs: number
}

export type VendorStub = {
  id: string
  displayName: string
  /** Regions to ask for; the run must use an EU (or Japan) region. */
  candidateRegions: string[]
  compliance: VendorCompliance
  create: (config: RealVendorConfig) => VendorAdapter
}

export class VendorNotEnabledError extends Error {
  constructor(vendorId: string) {
    super(
      `Vendor "${vendorId}" is a stub. Implement its client, verify the compliance gate ` +
        '(EU or Japan processing, zero retention, no training, signed DPA) and get sign-off before a real run.',
    )
    this.name = 'VendorNotEnabledError'
  }
}

const unverified: VendorCompliance = {
  euOrJapanProcessing: 'toVerify',
  zeroRetention: 'toVerify',
  noTrainingOnInputs: 'toVerify',
  dpaSigned: 'toVerify',
}

const notEnabled =
  (vendorId: string) =>
  (_config: RealVendorConfig): VendorAdapter => {
    throw new VendorNotEnabledError(vendorId)
  }

export const vendorStubs: VendorStub[] = [
  {
    id: 'anthropic-bedrock-eu',
    displayName: 'Anthropic Claude via Amazon Bedrock',
    candidateRegions: ['eu-central-1'],
    compliance: unverified,
    create: notEnabled('anthropic-bedrock-eu'),
  },
  {
    id: 'google-vertex-eu',
    displayName: 'Google Gemini via Vertex AI',
    candidateRegions: ['europe-west3', 'asia-northeast1'],
    compliance: unverified,
    create: notEnabled('google-vertex-eu'),
  },
  {
    id: 'azure-openai-eu',
    displayName: 'OpenAI models via Azure OpenAI',
    candidateRegions: ['germanywestcentral', 'swedencentral'],
    compliance: unverified,
    create: notEnabled('azure-openai-eu'),
  },
  {
    id: 'mistral-eu',
    displayName: 'Mistral AI',
    candidateRegions: ['eu'],
    compliance: unverified,
    create: notEnabled('mistral-eu'),
  },
]

export const isComplianceVerified = (compliance: VendorCompliance): boolean =>
  Object.values(compliance).every((status) => status === 'verified')
