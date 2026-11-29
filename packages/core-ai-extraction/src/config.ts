/**
 * Settings for AI extraction. The thresholds are provisional (snap-confirm 4.3, Gunduz) and can
 * be overridden per deployment through environment variables read by the edge function, so a
 * change does not need a code change. Every change still re-runs the evaluation set.
 */

export type ExtractionThresholds = {
  /** Below this confidence an item is shown with "Not sure · check this" (default 0.6). */
  unsure: number
  /** Below this confidence an item is not shown at all (default 0.3). */
  drop: number
}

export const defaultThresholds: ExtractionThresholds = { unsure: 0.6, drop: 0.3 }

export type ExtractionLimits = {
  /** snap-confirm 2.3: after 15 seconds the phone shows "Couldn't read", so the vendor call stops too. */
  vendorTimeoutMs: number
  /** Decoded bytes. The phone resizes photos before sending (architecture 7.1). */
  maxImageBytes: number
  /** Decoded bytes; about one minute of compressed speech. */
  maxAudioBytes: number
  maxTranscriptChars: number
  maxLabTextChars: number
  maxItems: number
  maxNameChars: number
  maxRawOutputChars: number
}

export const defaultLimits: ExtractionLimits = {
  vendorTimeoutMs: 15_000,
  maxImageBytes: 4 * 1024 * 1024,
  maxAudioBytes: 2 * 1024 * 1024,
  maxTranscriptChars: 2_000,
  maxLabTextChars: 8_000,
  maxItems: 20,
  maxNameChars: 60,
  maxRawOutputChars: 12_000,
}

const isUnitInterval = (value: number): boolean => Number.isFinite(value) && value >= 0 && value <= 1

/** Reads thresholds from optional overrides; refuses values that make no sense. */
export const resolveThresholds = (overrides: { unsure?: string | undefined; drop?: string | undefined }): ExtractionThresholds => {
  const unsure = overrides.unsure === undefined || overrides.unsure === '' ? defaultThresholds.unsure : Number(overrides.unsure)
  const drop = overrides.drop === undefined || overrides.drop === '' ? defaultThresholds.drop : Number(overrides.drop)
  if (!isUnitInterval(unsure) || !isUnitInterval(drop) || drop > unsure) {
    throw new Error('AI thresholds must be numbers between 0 and 1, with drop <= unsure')
  }
  return { unsure, drop }
}
