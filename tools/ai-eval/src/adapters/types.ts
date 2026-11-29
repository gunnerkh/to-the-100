import type { RejectReason } from '../schema'
import type { Cuisine } from '../taxonomy'

/**
 * What the runner hands a vendor adapter. Only the image and the fixed prompt
 * reach a vendor; the dish name, tags and gold labels never do.
 */
export type ExtractionRequest = {
  itemId: string
  /** Absolute path of the resized, metadata-stripped photo. */
  imagePath: string
  /** Interface language of the photographer, used to pick the prompt language later. */
  cuisine: Cuisine
}

export type TokenUsage = {
  inputTokens: number
  outputTokens: number
  images: number
}

export type ExtractionResponse = {
  /** Raw text from the vendor; the runner validates it with validateExtraction. */
  raw: string
  usage: TokenUsage
  /**
   * Latency the adapter measured or simulated. When absent the runner uses
   * its own wall-clock measurement around extract().
   */
  latencyMs?: number
  /**
   * Set by adapters that validate with their own (stricter, item-level) schema first: the
   * answer was rejected for this reason, and `raw` is not scored.
   */
  rejectReason?: RejectReason
}

export type VendorAdapter = {
  id: string
  model: string
  region: string
  /** True when the adapter does not read image files (the mock). */
  isOffline: boolean
  extract: (request: ExtractionRequest) => Promise<ExtractionResponse>
}

export type ComplianceStatus = 'verified' | 'toVerify' | 'notOffered'

/** Vendor gate from compliance section 5; all four must be "verified" before a real run. */
export type VendorCompliance = {
  euOrJapanProcessing: ComplianceStatus
  zeroRetention: ComplianceStatus
  noTrainingOnInputs: ComplianceStatus
  dpaSigned: ComplianceStatus
}
