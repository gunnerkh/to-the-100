export { createMockAdapter, defaultMockOptions } from './adapters/mock'
export type { MockAdapterOptions } from './adapters/mock'
export type {
  ComplianceStatus,
  ExtractionRequest,
  ExtractionResponse,
  TokenUsage,
  VendorAdapter,
  VendorCompliance,
} from './adapters/types'
export { corePromptVersion, createCoreBridgeAdapter, createCoreFakeEvalAdapter, imageMimeTypeOf, legacyToItemsRaw } from './adapters/coreBridge'
export { isComplianceVerified, VendorNotEnabledError, vendorStubs } from './adapters/vendorStubs'
export type { RealVendorConfig, VendorStub } from './adapters/vendorStubs'
export { computeAgreement, minimumKappa, renderAgreementReport } from './agreement'
export type { CuisineAgreement, GroupAgreement } from './agreement'
export { defaultEvaluationConfig } from './config'
export type { EvaluationConfig, PassRule } from './config'
export { costOf, parsePriceTable } from './cost'
export type { Price, PriceTable } from './cost'
export { GoldSetError, csvColumns, parseCsvRows, parseGoldSet, parseGoldSetCsv, parseGoldSetJson } from './goldSet'
export type { GoldItem, GoldSet, LabelSet, LabellerRecord } from './goldSet'
export {
  bootstrapCi,
  cohensKappa,
  countSetOverlap,
  exactSetMatchRate,
  f1FromCounts,
  isExactSetMatch,
  microF1,
  perGroupMetrics,
  quantile,
  sumCounts,
} from './metrics'
export type { BootstrapOptions, ConfidenceInterval, GroupMetrics, SetCounts, SetPair } from './metrics'
export { mealPhotoPrompt, promptVersion } from './prompt'
export { renderMarkdownReport } from './report'
export type { ReportContext } from './report'
export { runEvaluation, summarise } from './runner'
export type { CuisineVerdict, EvaluationResult, ItemOutcome, ItemStatus, RunOptions, SliceSummary } from './runner'
export { extractionJsonSchema, validateExtraction, validateExtractionValue } from './schema'
export type { DrinkItem, ExtractionOutput, RejectReason, ValidationResult } from './schema'
export * from './taxonomy'
export { defaultAlcoholByVolume, gramsPerStandardDrink, isAlcoholic, toStandardDrinks } from './units'
export { realVendorInstructions } from './vendorSetup'
