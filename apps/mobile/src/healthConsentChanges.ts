import { createChangeSignal, type ChangeSignal } from './changeSignal'

// Tells the app that the health-data decision in the consents table changed outside onboarding: a grant or a
// withdrawal from Me, Snap or say, or the consent screens (bug A4). The table stays the one source of truth;
// listeners read it again rather than receive a copy of the decision.
export type HealthConsentChanges = ChangeSignal

export const createHealthConsentChanges = createChangeSignal
