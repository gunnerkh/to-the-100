import type { OnboardingRepository, ProfileFields, WriteOptions } from '@tothe100/platform-storage'
import { consentLanguageOf, healthConsentVersionFor, type ConsentMarket, type HealthConsentText } from './consts'
import { acceptsHealthText, consentMarketToShow, hasNewerHealthGrant, healthConsentStateOf, needsAppUpdate, pauseReasonFor, type PauseReason } from './healthConsent'
import { parseAnswers, serializeAnswers, type HealthConsentState, type OnboardingAnswers, type ProfileAnswers } from './onboardingAnswers'
import { isOnboardingStep, type OnboardingStep } from './onboardingFlow'

export type OnboardingSnapshot = {
  answers: OnboardingAnswers
  currentStep: OnboardingStep
  completed: boolean
}

// What a restart reads back: the snapshot plus the latest health-data decision from the consents table.
// `completedAt` is when onboarding first finished (ISO time), null before that.
// `healthEraseCount` is this phone's health erase count, read before the answers (RF-101); absent without a reader.
// `consentMarket` is the market whose health-data text is shown (healthConsent.ts).
export type LoadedOnboarding = OnboardingSnapshot & HealthAgreement & { completedAt: string | null; healthEraseCount?: number }

// `needsAppUpdate`: this build's text is too old to ask with (RF-130). `healthConsent` is then 'updateApp' also for someone
// who never answered, so onboarding goes on as without consent and a restart keeps to that. `pauseReason`: only for a
// stored "yes" that no longer counts (RF-156).
export type HealthAgreement = { healthConsent: HealthConsentState | null; consentMarket: ConsentMarket; needsAppUpdate: boolean; pauseReason: PauseReason | null }

// An answer to the health-data text: the market and the language it was shown in are stored with it.
export type HealthDecision = {
  granted: boolean
  market: ConsentMarket
  language: string
}

// Everything onboarding writes. Local only: nothing here talks to a server.
export type OnboardingStore = {
  load: () => Promise<LoadedOnboarding>
  // Where the health-data consent stands now, and the market to ask in.
  loadHealthAgreement: () => Promise<HealthAgreement>
  // The synced profile row (RF-89), or null when there is none. Absent without one (tests).
  loadProfile?: () => Promise<SyncedProfile | null>
  // The health-data decision or the synced profile changed outside onboarding (Me, Snap or say, a pull from another
  // phone, a health erase). Returns an unsubscribe function. Absent when nothing outside onboarding can change them.
  onExternalChange?: (listener: () => void) => () => void
  // `guard`: after a health erase since that count nothing is stored, and it rejects with `healthErased` (RF-134, RF-160).
  save: (snapshot: OnboardingSnapshot, guard?: { unlessHealthErasedSince?: number }) => Promise<void>
  // Stores the answer with its market. The same answer to the same text again stores nothing, unless it is a "yes" that no
  // longer counts. A "yes" to a text the server no longer accepts, or over a "yes" to a newer text, is not stored
  // either. Rejects when it could not be written: callers must not act on a decision that is not stored.
  recordHealthDecision: (decision: HealthDecision) => Promise<void>
  saveProfile: (answers: OnboardingAnswers, guard?: { unlessHealthErasedSince?: number }) => Promise<void>
  // One height given after setup: only that field of the synced profile changes, queued for sync. A setting, so a health
  // erase keeps it. Absent without a synced profile (tests): the answers alone then hold it.
  saveHeight?: (heightCm: number) => Promise<void>
}

export type OnboardingStoreDependencies = {
  now: () => Date
  newId: () => string
  // Device region (also the market to ask in before one is saved) and app language, stored with the profile (architecture doc 5.1).
  region: string | null
  // Asked when the profile is saved: the person may choose another language during setup.
  language: () => string
  onHealthConsentChanged?: OnboardingStore['onExternalChange']
  // A "no" is stored: the app asks for a sync pass, so the server hears it soon (RF-131), as Me's withdrawal does.
  onConsentDeclined?: () => void
  // The synced profile (RF-89, platform-storage `ProfileRepository`). Left out: the answers alone, as before sync.
  profile?: {
    load: () => Promise<SyncedProfile | null>
    save?: (changes: Pick<ProfileFields, 'heightCm'>, options: WriteOptions) => Promise<void>
  }
  // This phone's id, stored with a profile edit, and what to do after one: ask sync for a pass.
  deviceId?: string
  onProfileSaved?: () => void
  // A pull of the profile, a merge after the first pull, or a health erase. Returns an unsubscribe function.
  onProfileChanged?: OnboardingStore['onExternalChange']
  // platform-storage `readHealthEraseCount` on the onboarding database. `load` reads it before the answers, so a write
  // made from those answers can be skipped when a health erase committed after they were read (RF-101). Left out: tests.
  readHealthEraseCount?: () => Promise<number>
  // The health-data texts of this build. Default `healthConsentText`; tests pass newer ones.
  healthConsentText?: HealthConsentText
}

// The profile fields the screens read through `answers.profile` (birth year, sex, height, wheelchair, hide weight).
// Weight stays in the answers only. The typical day is read by the weekly review store, region and language are not
// shown from the profile.
export type SyncedProfile = Pick<ProfileFields, 'birthYear' | 'sex' | 'heightCm' | 'wheelchair' | 'hideWeight'>

// The synced profile row is the source of truth once onboarding is done: it may hold another phone's answers, or the
// account's after a reinstall (RF-89). Every screen reads `answers.profile`, so the row is laid over it here. Before
// onboarding is done, the row only fills what is unanswered (a profile pulled mid-onboarding after "I already have an
// account"), so a value the person typed is never replaced and Skip does not wipe the account's answers. Hide weight
// counts as answered when either says hide. Unchanged answers come back as the same object.
export const withSyncedProfile = (answers: OnboardingAnswers, synced: SyncedProfile | null | undefined, completed: boolean): OnboardingAnswers => {
  if (!synced) return answers
  const current = answers.profile
  const profile: ProfileAnswers = completed
    ? { ...current, birthYear: synced.birthYear, sex: synced.sex, heightCm: synced.heightCm, wheelchair: synced.wheelchair, hideWeight: synced.hideWeight }
    : {
        ...current,
        birthYear: current.birthYear ?? synced.birthYear,
        sex: current.sex ?? synced.sex,
        heightCm: current.heightCm ?? synced.heightCm,
        wheelchair: current.wheelchair ?? synced.wheelchair,
        hideWeight: current.hideWeight || synced.hideWeight,
      }
  const unchanged = (Object.keys(profile) as (keyof ProfileAnswers)[]).every((key) => profile[key] === current[key])
  return unchanged ? answers : { ...answers, profile }
}

const combineSubscriptions =
  (sources: readonly (OnboardingStore['onExternalChange'] | undefined)[]): OnboardingStore['onExternalChange'] => {
    const present = sources.filter((source): source is NonNullable<typeof source> => source !== undefined)
    if (present.length === 0) return undefined
    return (listener) => {
      const unsubscribes = present.map((subscribe) => subscribe(listener))
      return () => unsubscribes.forEach((unsubscribe) => unsubscribe())
    }
  }

// The id onboarding offers for a new profile row. platform-storage swaps this old fixed id for a random uuid (the
// server's ids are uuids, migration 15); an existing row keeps its id.
export const localProfileId = 'local-profile'

export const firstStep: OnboardingStep = 'welcome'

export const createOnboardingStore = (
  repository: OnboardingRepository,
  { now, newId, region, language, onHealthConsentChanged, onConsentDeclined, profile: syncedProfile, onProfileChanged, deviceId, onProfileSaved, readHealthEraseCount, healthConsentText: text }: OnboardingStoreDependencies,
): OnboardingStore => {
  // The first completion time is kept; later saves never move it.
  let completedAt: string | null = null

  const loadHealthAgreement = async (): Promise<HealthAgreement> => {
    const facts = await repository.healthConsentFacts()
    const needsUpdate = needsAppUpdate(facts, region, text)
    return {
      healthConsent: healthConsentStateOf(facts, text) ?? (needsUpdate ? 'updateApp' : null),
      consentMarket: consentMarketToShow(facts, region),
      needsAppUpdate: needsUpdate,
      pauseReason: pauseReasonFor(facts, text),
    }
  }

  const loadProfile = syncedProfile ? () => syncedProfile.load() : undefined

  return {
    load: async () => {
      // Before the answers: an erase that commits after this read is then always seen as one since the answers (RF-101).
      const healthEraseCount = await readHealthEraseCount?.()
      const [state, agreement, synced] = await Promise.all([repository.loadState(), loadHealthAgreement(), loadProfile?.()])
      completedAt = state?.completedAt ?? null
      return {
        answers: withSyncedProfile(parseAnswers(state?.answers), synced, completedAt !== null),
        currentStep: state && isOnboardingStep(state.currentStep) ? state.currentStep : firstStep,
        completed: completedAt !== null,
        ...agreement,
        completedAt,
        healthEraseCount,
      }
    },

    loadHealthAgreement,

    loadProfile,

    onExternalChange: combineSubscriptions([onHealthConsentChanged, onProfileChanged]),

    save: async ({ answers, currentStep, completed }, guard) => {
      const timestamp = now().toISOString()
      const nextCompletedAt = completed ? (completedAt ?? timestamp) : null
      await repository.saveState(
        {
          currentStep,
          answers: serializeAnswers(answers),
          completedAt: nextCompletedAt,
          updatedAt: timestamp,
        },
        guard,
      )
      completedAt = nextCompletedAt
    },

    recordHealthDecision: async ({ granted, market, language: shownIn }) => {
      if (granted) {
        const facts = await repository.healthConsentFacts()
        if (hasNewerHealthGrant(facts, market, text) || !acceptsHealthText(facts, market, text)) return
      }
      await repository.recordHealthDecision({
        granted,
        market,
        version: healthConsentVersionFor(market, text),
        language: consentLanguageOf(shownIn),
        recordedAt: now().toISOString(),
        newId,
        skipsRepeat: true,
      })
      if (!granted) onConsentDeclined?.()
    },

    // A profile row that already exists (pulled from the account mid-onboarding) keeps its values for what the person
    // left unanswered: finishing onboarding never blanks the account's profile.
    // Onboarding only: it fills blanks and can never clear a field. A future Me edit screen must not reuse this merge,
    // or a field the person deliberately clears would be refilled from the account (Kataoka, #273).
    saveProfile: async (answers, guard) => {
      const { profile } = withSyncedProfile(answers, await loadProfile?.(), false)
      await repository.saveProfile(
        {
          id: localProfileId,
          birthYear: profile.birthYear,
          sex: profile.sex,
          heightCm: profile.heightCm,
          wheelchair: profile.wheelchair,
          region,
          language: language(),
          hideWeight: profile.hideWeight,
        },
        now().toISOString(),
        guard,
      )
    },

    saveHeight: syncedProfile?.save
      ? async (heightCm) => {
          await syncedProfile.save?.({ heightCm }, { updatedAt: now().toISOString(), newId, deviceId })
          onProfileSaved?.()
        }
      : undefined,
  }
}
