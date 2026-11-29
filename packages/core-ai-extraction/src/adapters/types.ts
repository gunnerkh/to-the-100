import type { VendorCall } from '../prompts.ts'

/**
 * A vendor behind one interface. The adapter is transport only: the prompt, the schema and the
 * media come in a VendorCall built by buildVendorCall, so an adapter cannot add anything about
 * the user. The reply is raw text; the caller validates it.
 */

export type VendorUsage = {
  inputTokens: number
  outputTokens: number
  images: number
  audioClips: number
}

export type VendorReply = {
  raw: string
  usage: VendorUsage
}

export type VendorAdapter = {
  id: string
  model: string
  region: string
  /** True for the fake adapter: no network, no data leaves the process. */
  isFake: boolean
  generate: (call: VendorCall, signal: AbortSignal) => Promise<VendorReply>
}

/**
 * A failed vendor call. The message never contains the vendor's response body, the prompt or
 * the input, so it is safe to log.
 */
export class VendorError extends Error {
  readonly status: number | null

  constructor(message: string, status: number | null = null) {
    super(message)
    this.name = 'VendorError'
    this.status = status
  }
}

export type ComplianceStatus = 'verified' | 'toVerify' | 'notOffered'

/** Vendor gate from compliance section 5; all four must be "verified" before real data is sent. */
export type VendorCompliance = {
  euOrJapanProcessing: ComplianceStatus
  zeroRetention: ComplianceStatus
  noTrainingOnInputs: ComplianceStatus
  dpaSigned: ComplianceStatus
}

export const isComplianceVerified = (compliance: VendorCompliance): boolean =>
  Object.values(compliance).every((status) => status === 'verified')
