import { checkInDayFor } from '@tothe100/core-scoring'
import type { DrinkingSetupQuestionId, OnboardingRepository, ProfileFields, ProfileInput, SetupChoiceChanges, SetupChoices, WriteOptions } from '@tothe100/platform-storage'
import { setupAnswerChoices } from '@tothe100/platform-sync'
import { consentLanguageOf, healthConsentVersionFor, type ConsentMarket, type HealthConsentText } from './consts'
import { acceptsHealthText, consentMarketToShow, hasNewerHealthGrant, healthConsentStateOf, needsAppUpdate, pauseReasonFor, type PauseReason } from './healthConsent'
import { defaultRhythm, emptyDrinking, parseAnswers, serializeAnswers, type DrinkingAnswers, type DrinkingQuestion, type HealthConsentState, type OnboardingAnswers, type ProfileAnswers, type ReviewDay } from './onboardingAnswers'
import { isOnboardingStep, withoutSetupHealthAnswers, type OnboardingStep } from './onboardingFlow'
import { needsHealthAgreement, type FromHealthApp, type ProfileChange } from './profileFields'
import { chosenReviewDay, historyFromSetup, reviewDayEntryFor, type ReviewDayEntry, type ReviewDayHistory, type ReviewDaysStore } from './reviewDays'
import { accountReviewDays } from './reviewDaysStore'
import { drinksAnswerFor } from './snapItems'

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

// What the person answered, changed or removed (null) now, of the answers that have rows in the account (RF-210).
export type GivenChoices = SetupChoiceChanges & { reviewDay?: ReviewDay }

// The account's setup answers. `isCopied`: this phone's own were copied there, so only the rows count from then on.
export type SyncedSetupAnswers = { choices: SetupChoices; isCopied: boolean }

export type SaveSnapshotOptions = { unlessHealthErasedSince?: number; needsHealthConsent?: boolean; setupProfile?: { keepsHealthAnswers: boolean }; setupChoices?: GivenChoices; deletedSetupWeightKg?: number }

// Everything onboarding writes. Local only: nothing here talks to a server.
export type OnboardingStore = {
  load: () => Promise<LoadedOnboarding>
  // Where the health-data consent stands now, and the market to ask in.
  loadHealthAgreement: () => Promise<HealthAgreement>
  // The synced profile row (RF-89), or null when there is none. Absent without one (tests).
  loadProfile?: () => Promise<SyncedProfile | null>
  // The synced setup answers (RF-210). Absent without them (tests).
  loadSetupChoices?: () => Promise<SyncedSetupAnswers>
  // The health-data decision, the synced profile or the synced setup answers changed outside onboarding (Me, Snap or say, a
  // pull from another phone, a health erase). Returns an unsubscribe function. Absent when nothing outside onboarding can
  // change them.
  onExternalChange?: (listener: () => void) => () => void
  // `guard`: after a health erase since that count nothing is stored, and it rejects with `healthErased` (RF-134, RF-160).
  // `needsHealthConsent`: with the health-data consent off nothing is stored, and it rejects with `healthConsentRequired`
  // (RF-248).
  // `setupProfile`: setup finishes, and `answers.profile` goes to the profile row in the same step, so both are stored or
  // neither. With `keepsHealthAnswers` it rejects the same way after a "no" or with no answer, but not after a "yes" that no
  // longer counts; without it wheelchair use stays out of the row.
  // `setupChoices`: what the person answered, changed or removed now of the setup answers (RF-210). Only that
  // goes to the account's rows, never an answer that is merely in memory. The review day too, when the account has one.
  // With an alcohol answer, drinks logged in the last 7 days fill in the check-in in the same step (RF-214): read it again.
  // `deletedSetupWeightKg`: the person deleted this weight from setup, also when it was copied to the account just now.
  save: (snapshot: OnboardingSnapshot, options?: SaveSnapshotOptions) => Promise<void>
  // Stores the answer with its market. The same answer to the same text again stores nothing, unless it is a "yes" that no
  // longer counts. A "yes" to a text the server no longer accepts, or over a "yes" to a newer text, is not stored
  // either. Rejects when it could not be written: callers must not act on a decision that is not stored. A "no" during setup
  // also clears its health answers, in the same step.
  recordHealthDecision: (decision: HealthDecision) => Promise<void>
  // Health answers of an unfinished setup go after any "no" not handled yet, also from another phone or with a "yes" after it,
  // or when there is no answer (RF-248). True when they went. Rejects, with nothing cleared, when that can't be read.
  clearRefusedAnswers: () => Promise<boolean>
  // Whether the health answers of this setup may be kept, by the same rule.
  keepsHealthAnswers: () => Promise<boolean>
  // Answers given or cleared after setup: only those fields of the synced profile change, queued for sync. Unlike
  // finishing setup it can clear one. Absent without a synced profile (tests): the answers alone then hold them.
  // Wheelchair use needs the health-data consent, as in `save` (RF-248).
  // `fromHealthApp`: as in `SaveProfile`.
  editProfile?: (change: ProfileChange, fromHealthApp?: FromHealthApp) => Promise<void>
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
    save?: (changes: ProfileChange, options: WriteOptions & { needsHealthConsent?: boolean; isFromHealthApp?: boolean }) => Promise<void>
  }
  // This phone's id, stored with a profile edit, and what to do after one: ask sync for a pass.
  deviceId?: string
  onProfileSaved?: () => void
  // A pull of the profile, a merge after the first pull, or a health erase. Returns an unsubscribe function.
  onProfileChanged?: OnboardingStore['onExternalChange']
  // The synced setup answers (RF-210, platform-storage `SetupAnswersRepository`). Left out: the answers alone.
  // `isCopied` left out: not yet (tests).
  setupAnswers?: { load: () => Promise<SetupChoices>; isCopied?: () => Promise<boolean> }
  // A pull of the setup answers, or their one-time copy. Returns an unsubscribe function.
  onSetupAnswersChanged?: OnboardingStore['onExternalChange']
  // The account's review days (RF-210): setup repeated on a new phone shows and changes them. Left out: the answers alone.
  // `hasUnknownReviewDay`: the account has one only a newer app knows.
  reviewDays?: ReviewDaysStore
  hasUnknownReviewDay?: () => Promise<boolean>
  // Setup was finished now: the app asks for a pass, which copies the setup answers to the account.
  onSetupFinished?: () => void
  // platform-storage `readHealthEraseCount` on the onboarding database. `load` reads it before the answers, so a write
  // made from those answers can be skipped when a health erase committed after they were read (RF-101). Left out: tests.
  readHealthEraseCount?: () => Promise<number>
  // The health-data texts of this build. Default `healthConsentText`; tests pass newer ones.
  healthConsentText?: HealthConsentText
}

// The profile fields the screens read through `answers.profile` (birth year, sex, height, wheelchair, hide weight).
// Weight is in the answers until its one-time copy to the periodic answers (RF-210). The typical day is read by the weekly
// review store, region and language are not shown from the profile.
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

const knownChoice = <Choice extends string>(choices: readonly Choice[], value: string | undefined): Choice | null =>
  choices.find((choice) => choice === value) ?? null

// The three alcohol questions as rows.
const drinkingRows = { days: 'alcohol_days', usual: 'alcohol_usual', most: 'alcohol_most' } as const satisfies Record<DrinkingQuestion, DrinkingSetupQuestionId>

const drinkingRowEntries = Object.entries(drinkingRows) as [DrinkingQuestion, DrinkingSetupQuestionId][]

const drinkingFrom = (choices: SetupChoices): DrinkingAnswers => ({
  days: knownChoice(setupAnswerChoices.alcohol_days, choices.alcohol_days),
  usual: knownChoice(setupAnswerChoices.alcohol_usual, choices.alcohol_usual),
  most: knownChoice(setupAnswerChoices.alcohol_most, choices.alcohol_most),
})

// The synced setup answers over the stored ones, by the same rule as the profile: the row wins once setup is done, and
// before that it only fills what is unanswered. Before the one-time copy there is often no row, and the stored answer
// counts. After it only the rows count: no row means not answered, or cleared on another phone. The three alcohol
// answers only with "Yes". Unchanged answers come back as the same object.
export const withSetupChoices = (answers: OnboardingAnswers, synced: SyncedSetupAnswers | null | undefined, completed: boolean): OnboardingAnswers => {
  if (!synced) return answers
  const { choices, isCopied } = synced
  const pick = <Answer>(row: Answer | null, own: Answer | null): Answer | null => {
    if (!completed) return own ?? row
    return isCopied ? row : (row ?? own)
  }
  const alcohol = pick(knownChoice(setupAnswerChoices.alcohol, choices.alcohol), answers.alcohol)
  const mainFocus = pick(knownChoice(setupAnswerChoices.main_focus, choices.main_focus), answers.mainFocus)
  const [rows, own] = [drinkingFrom(choices), answers.drinking]
  const drinking: DrinkingAnswers =
    alcohol === 'yes' ? { days: pick(rows.days, own.days), usual: pick(rows.usual, own.usual), most: pick(rows.most, own.most) } : emptyDrinking
  const isSameDrinking = drinkingRowEntries.every(([question]) => drinking[question] === own[question])
  if (alcohol === answers.alcohol && mainFocus === answers.mainFocus && isSameDrinking) return answers
  return { ...answers, alcohol, mainFocus, drinking: isSameDrinking ? own : drinking }
}

// "No or rarely" removes all three. "Clear" removes one, and is only there after setup: in setup an answer goes empty with
// Skip, which never deletes the account's. After setup, "Yes" after "No or rarely" also removes the unanswered ones: another
// phone's late answers may be saved here and not cleaned up yet (appSync.ts), and they would count again.
const changedDrinking = (before: OnboardingAnswers, after: OnboardingAnswers, completed: boolean): GivenChoices => {
  if (after.alcohol === 'noOrRarely') {
    const isNew = before.alcohol !== 'noOrRarely'
    return isNew ? Object.fromEntries(drinkingRowEntries.map(([, row]) => [row, null])) : {}
  }
  if (after.alcohol !== 'yes') return {}
  const startsAgain = completed && before.alcohol === 'noOrRarely'
  return Object.fromEntries(
    drinkingRowEntries.flatMap(([question, row]) => {
      const answer = after.drinking[question]
      const isChanged = answer !== before.drinking[question] && (answer !== null || completed)
      return isChanged || (startsAgain && answer === null) ? [[row, answer]] : []
    }),
  )
}

// What the person changed between two states of the answers. An answer that went empty (Skip, or health information
// declined) isn't one: it never deletes the account's. `completed`: setup is done.
export const changedSetupChoices = (before: OnboardingAnswers, after: OnboardingAnswers, completed: boolean): GivenChoices => ({
  ...(after.alcohol !== null && after.alcohol !== before.alcohol ? { alcohol: after.alcohol } : {}),
  ...(after.mainFocus !== null && after.mainFocus !== before.mainFocus ? { main_focus: after.mainFocus } : {}),
  ...changedDrinking(before, after, completed),
  // Skip puts `defaultRhythm` itself back: the default Sunday isn't a choice, and never replaces a saved review day.
  ...(after.rhythm !== defaultRhythm && after.rhythm.reviewDay !== before.rhythm.reviewDay ? { reviewDay: after.rhythm.reviewDay } : {}),
})

const answerOf = (answers: OnboardingAnswers): Required<{ [Choice in keyof GivenChoices]: GivenChoices[Choice] | null }> => ({
  alcohol: answers.alcohol,
  main_focus: answers.mainFocus,
  alcohol_days: answers.drinking.days,
  alcohol_usual: answers.drinking.usual,
  alcohol_most: answers.drinking.most,
  reviewDay: answers.rhythm.reviewDay,
})

// The choices that are still what `answers` says: one emptied or changed since isn't the person's any more.
// A removed one only while the alcohol question has an answer: emptied by Skip or by declining health information, it
// would look like a delete, and those never delete the account's.
export const choicesStillIn = (choices: GivenChoices, answers: OnboardingAnswers): GivenChoices => {
  const current = answerOf(answers)
  return Object.fromEntries(Object.entries(choices).filter(([choice, answer]) => answer === current[choice as keyof GivenChoices] && (answer !== null || answers.alcohol !== null)))
}

// The choices no save has stored yet, after one more change of the answers. An alcohol question that went empty (Skip, or
// health information declined) cancels the deletes for good: a later "Yes" doesn't bring them back.
export const withChangedChoices = (waiting: GivenChoices, before: OnboardingAnswers, after: OnboardingAnswers, completed: boolean): GivenChoices => {
  const choices: GivenChoices = { ...waiting, ...changedSetupChoices(before, after, completed) }
  if (after.alcohol !== null) return choices
  return Object.fromEntries(Object.entries(choices).filter(([, answer]) => answer !== null))
}

// `choices` without those that `stored` has the same.
export const choicesNotIn = (choices: GivenChoices, stored: GivenChoices): GivenChoices =>
  Object.fromEntries(Object.entries(choices).filter(([choice, answer]) => stored[choice as keyof GivenChoices] !== answer))

// The account's answers with the choices no save has stored yet: those are newer.
export const withGivenChoices = (synced: SyncedSetupAnswers | null, given: GivenChoices): SyncedSetupAnswers | null => {
  if (synced === null) return null
  const choices = Object.fromEntries(Object.entries({ ...synced.choices, ...given }).filter(([choice, answer]) => choice !== 'reviewDay' && answer !== null))
  return { ...synced, choices }
}

// During setup the account's review day is the one shown. Afterwards the screens read the days themselves (reviewDays.ts).
const withAccountReviewDay = (answers: OnboardingAnswers, account: ReviewDayHistory, completed: boolean): OnboardingAnswers => {
  if (completed || account.length === 0) return answers
  const reviewDay = chosenReviewDay(account)
  return reviewDay === answers.rhythm.reviewDay ? answers : { ...answers, rhythm: { ...answers.rhythm, reviewDay } }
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

// On the stored text. The account's wheelchair use isn't lost: `load` lays the profile row over the answers.
const clearSetupHealthAnswers = (stored: string): string => {
  const answers = serializeAnswers(parseAnswers(stored))
  const cleared = serializeAnswers(withoutSetupHealthAnswers(parseAnswers(stored), null))
  return cleared === answers ? stored : cleared
}

export const createOnboardingStore = (
  repository: OnboardingRepository,
  { now, newId, region, language, onHealthConsentChanged, onConsentDeclined, profile: syncedProfile, onProfileChanged, deviceId, onProfileSaved, setupAnswers, onSetupAnswersChanged, reviewDays, hasUnknownReviewDay, onSetupFinished, readHealthEraseCount, healthConsentText: text }: OnboardingStoreDependencies,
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
  const loadSetupChoices = setupAnswers
    ? async (): Promise<SyncedSetupAnswers> => {
        // The mark first: once it is read, the rows are all there.
        const isCopied = (await setupAnswers.isCopied?.()) ?? false
        return { choices: await setupAnswers.load(), isCopied }
      }
    : undefined
  const loadReviewDays = async (): Promise<ReviewDayHistory> => (reviewDays ? accountReviewDays(await reviewDays.load(), checkInDayFor(now())) : [])

  // A day picked in setup when the account already has one. Without one it waits in the answers for its one-time copy.
  const accountReviewDayEntry = async (day: ReviewDay): Promise<ReviewDayEntry | null> => {
    const account = await loadReviewDays()
    const isChanged = account.length > 0 ? chosenReviewDay(account) !== day : ((await hasUnknownReviewDay?.()) ?? false)
    return isChanged ? reviewDayEntryFor(account.length > 0 ? account : historyFromSetup(day), checkInDayFor(now()), day) : null
  }

  const profileInputFrom = ({ profile }: OnboardingAnswers): ProfileInput => ({
    id: localProfileId,
    birthYear: profile.birthYear,
    sex: profile.sex,
    heightCm: profile.heightCm,
    wheelchair: profile.wheelchair,
    region,
    language: language(),
    hideWeight: profile.hideWeight,
  })

  return {
    load: async () => {
      // Before the answers: an erase that commits after this read is then always seen as one since the answers (RF-101).
      const healthEraseCount = await readHealthEraseCount?.()
      const [state, agreement, synced, setupChoices, account, keepsHealthAnswers] = await Promise.all([repository.loadState(), loadHealthAgreement(), loadProfile?.(), loadSetupChoices?.(), loadReviewDays(), repository.keepsSetupHealthAnswers()])
      completedAt = state?.completedAt ?? null
      const isDone = completedAt !== null
      const own = parseAnswers(state?.answers)
      // Not used while they wait to be cleared, also when clearing failed (RF-248).
      const usable = isDone || keepsHealthAnswers ? own : withoutSetupHealthAnswers(own, null)
      return {
        answers: withAccountReviewDay(withSetupChoices(withSyncedProfile(usable, synced, isDone), setupChoices, isDone), account, isDone),
        currentStep: state && isOnboardingStep(state.currentStep) ? state.currentStep : firstStep,
        completed: isDone,
        ...agreement,
        completedAt,
        healthEraseCount,
      }
    },

    loadHealthAgreement,

    loadProfile,

    loadSetupChoices,

    onExternalChange: combineSubscriptions([onHealthConsentChanged, onProfileChanged, onSetupAnswersChanged, reviewDays?.onExternalChange]),

    save: async ({ answers, currentStep, completed }, { unlessHealthErasedSince, needsHealthConsent, setupProfile, deletedSetupWeightKg, setupChoices: { reviewDay, ...setupChoices } = {} } = {}) => {
      const timestamp = now().toISOString()
      const nextCompletedAt = completed ? (completedAt ?? timestamp) : null
      const reviewDayEntry = reviewDay === undefined ? null : await accountReviewDayEntry(reviewDay)
      await repository.saveState(
        {
          currentStep,
          answers: serializeAnswers(answers),
          completedAt: nextCompletedAt,
          updatedAt: timestamp,
        },
        {
          unlessHealthErasedSince,
          needsHealthConsent,
          ...(setupProfile ? { setupProfile: { ...setupProfile, profile: profileInputFrom(answers) } } : {}),
          ...(Object.keys(setupChoices).length > 0 ? { setupChoices: { choices: setupChoices, newId, deviceId, drinksFromLogs: { today: checkInDayFor(now()), drinksFor: drinksAnswerFor } } } : {}),
          ...(reviewDayEntry ? { reviewDay: { entry: reviewDayEntry, newId, deviceId } } : {}),
          ...(deletedSetupWeightKg === undefined ? {} : { deletedSetupWeight: { weightKg: deletedSetupWeightKg, deviceId } }),
        },
      )
      if (reviewDayEntry) reviewDays?.onSaved?.()
      const isFinishedNow = completedAt === null && nextCompletedAt !== null
      completedAt = nextCompletedAt
      if (isFinishedNow) onSetupFinished?.()
    },

    recordHealthDecision: async ({ granted, market, language: shownIn }) => {
      if (granted) {
        const facts = await repository.healthConsentFacts()
        if (hasNewerHealthGrant(facts, market, text) || !acceptsHealthText(facts, market, text)) return
      }
      await repository.recordHealthDecision(
        {
          granted,
          market,
          version: healthConsentVersionFor(market, text),
          language: consentLanguageOf(shownIn),
          recordedAt: now().toISOString(),
          newId,
          skipsRepeat: true,
        },
        granted ? {} : { clearSetupAnswers: clearSetupHealthAnswers },
      )
      if (!granted) onConsentDeclined?.()
    },

    clearRefusedAnswers: () => repository.clearRefusedSetupAnswers(clearSetupHealthAnswers),

    keepsHealthAnswers: repository.keepsSetupHealthAnswers,

    editProfile: syncedProfile?.save
      ? async (change, fromHealthApp) => {
          await syncedProfile.save?.(change, {
            updatedAt: now().toISOString(),
            newId,
            deviceId,
            needsHealthConsent: needsHealthAgreement(change),
            ...(fromHealthApp ? { isFromHealthApp: true, unlessHealthErasedSince: fromHealthApp.healthEraseCount } : {}),
          })
          onProfileSaved?.()
        }
      : undefined,
  }
}
