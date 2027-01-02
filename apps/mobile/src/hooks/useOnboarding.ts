import type { SendEmailCodeResult, VerifyEmailCodeResult } from '@tothe100/platform-auth'
import type { HealthAdapter, HealthPermissionStatus } from '@tothe100/platform-health'
import type { ScoringConfig } from '@tothe100/core-scoring'
import { healthSaveRefusalOf, isHealthErasedError, StorageError } from '@tothe100/platform-storage'
import type { HealthImportFloor } from '@tothe100/platform-sync'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { consentMarketFor, type ConsentMarket } from '../consts'
import type { HealthLink } from '../healthAccess'
import type { PauseReason } from '../healthConsent'
import type { HealthWeightService } from '../healthWeight'
import type { HealthAgreementSource, ReadWorkouts } from '../healthWorkouts'
import type { LanguageSetting } from '../languageChoice'
import type { NeedHelpServices } from '../needHelpServiceTypes'
import { emptyAnswers, type AlcoholAnswer, type HealthConnection, type HealthConsentState, type OnboardingAnswers } from '../onboardingAnswers'
import { withoutHealthAnswers, withoutSetupHealthAnswers, withProfileAskedAgain, type OnboardingStep } from '../onboardingFlow'
import { choicesNotIn, choicesStillIn, firstStep, withChangedChoices, withGivenChoices, withSetupChoices, withSyncedProfile, type GivenChoices, type HealthAgreement, type LoadedOnboarding, type OnboardingSnapshot, type OnboardingStore, type SaveSnapshotOptions, type SyncedProfile, type SyncedSetupAnswers } from '../onboardingStore'
import { needsHealthAgreement, type FromHealthApp, type ProfileChange, type SaveProfile } from '../profileFields'
import type { ProfileFromHealth } from '../profileFromHealth'
import { logStorageFailure } from '../storageFailureLog'
import type { ProductEventName } from '../sync'
import { useExternalReload } from './useExternalReload'
import type { UnitChoiceSetting } from './useUnits'
import { useHealthAccess, type HealthConnectAnswer } from './useHealthAccess'
import { newNotice, type Notice } from './useReadOnShow'

export type SignInProvider = 'apple' | 'google' | 'email'

// "unavailable": this sign-in is not set up in this build, so the data stays on the phone (onboarding rules).
// "otherAccount": signed in, but the information on this phone belongs to another account (RF-126).
export type SignInResult = 'signedIn' | 'otherAccount' | 'cancelled' | 'unavailable'

// Sign-in with a code sent by email (Supabase Auth through platform-auth).
export type EmailSignIn = {
  sendCode: (email: string) => Promise<SendEmailCodeResult>
  verifyCode: (email: string, code: string) => Promise<VerifyEmailCodeResult | 'otherAccount'>
}

// Platform services the onboarding screens use, injected so tests can pass fakes.
export type HealthAnswersDiffer = {
  // The marked answers the person has not been told about, once a running sync pass has ended.
  read: () => Promise<readonly string[]>
  // "OK" and Back. Stores no consent decision.
  markSeen: (ids: readonly string[]) => Promise<void>
  onChange: (listener: () => void) => () => void
}

export type OnboardingServices = {
  healthAdapter: HealthAdapter
  // The latest weight from the health app (healthWeight.ts): the check-in asks for it. Left out: none is read (tests).
  readLatestWeight?: HealthWeightService['readLatest']
  // The workouts for the score (healthWorkouts.ts). Left out: they are switched off, and none are read.
  readWorkouts?: ReadWorkouts
  // Which weeks the recorded strength days may count for, after an answer from another phone (useCurrentAgreement).
  healthAgreementDays?: HealthAgreementSource
  // Profile's Delete on a weight from the health app. `undefined`: it can't be deleted (tests).
  deleteHealthWeight: HealthWeightService['deleteWeight'] | undefined
  // The same reads for Connected data: they reject where `healthAdapter` answers "no data" for what is held back, and
  // don't start once `isWanted` says no (`createFlooredHealthAdapter`).
  healthReader: (isWanted: () => boolean) => HealthAdapter
  // From when Health may be read after "Delete my health information", and whether it may be read at all now (decision
  // 53): `healthAdapter` answers "no data" for what it holds back, and Connected data must not say that. `undefined`: no limit
  // (tests).
  healthImportFloor: (() => Promise<HealthImportFloor>) | undefined
  // The details in the health app that Profile asks about (profileFromHealth.ts). Left out: the card never shows.
  profileFromHealth?: ProfileFromHealth
  timeZone: string
  region: string | null
  now: () => Date
  openUrl: (url: string) => Promise<void>
  requestNotificationPermission: () => Promise<void>
  // Apple and Google; "email" answers "unavailable" when emailSignIn is null.
  signIn: (provider: SignInProvider) => Promise<SignInResult>
  // null when this build has no backend: the email button then behaves like the other unavailable ones.
  emailSignIn: EmailSignIn | null
  // Whether that way to sign in is set up in this build: every sign-in screen shows only those. Left out: all (tests).
  canSignInWith?: (provider: SignInProvider) => boolean
  // Whether Snap or say can read a meal: with a server, or in a development build (its fake reader). When false, the app
  // doesn't offer Snap or say. Left out: true (tests).
  canReadMeals?: boolean
  // False when this build has no backend: Home then shows no "Offline · will sync" note (MF-07), the save step says the
  // information is only on this phone, and Welcome has no sign-in link. Left out: true.
  hasBackend?: boolean
  // Whether a session is stored (any provider). Always false without a backend.
  isSignedIn: () => Promise<boolean>
  // Two answers about health information of which nobody can tell the order (RF-226): Home says so once. `undefined`: never (tests).
  healthAnswersDiffer: HealthAnswersDiffer | undefined
  // The health agreement in setup is on the screen: asks for a sync pass, as `AiConsentGate.healthText` does (RF-226).
  // `undefined`: nothing (tests).
  onHealthTextShown: (() => void) | undefined
  // Called when that may have changed (RF-126). Returns an unsubscribe. `undefined`: never (tests).
  onAccountChange: ((listener: () => void) => () => void) | undefined
  // True once after the start-up wipe finished an account deletion: onboarding screen 1 shows `deletedNotice`
  // (other-screens 3). Reading it clears it. Left out: never shown.
  takeDeletedNotice?: () => Promise<boolean>
  // The automatic Need help sheet for the "Something else" text (need-help.md 4.1). `undefined`: no sheet (tests only).
  needHelp: NeedHelpServices | undefined
  // The app's language, for the button on onboarding screen 1. Left out: no button (tests only).
  language?: Pick<LanguageSetting, 'language' | 'choose'>
  // kg or lb, cm or ft and in. Left out: the region's units, and no choice under the number fields (tests only).
  units?: UnitChoiceSetting
  // Once after a sign-out (`signedOut`) or the account mismatch delete (`mismatchDone`): onboarding screen 1 shows that
  // notice (other-screens, "Sign out and the account mismatch screen"). Reading it clears it. Left out: never shown.
  takeWelcomeNotice?: () => Promise<'signedOut' | 'mismatchDone' | null>
  // Tries to delete left-over meal photo files; false: one is still on the phone, and onboarding screen 1 says so (RF-158).
  // `undefined`: none (tests).
  clearPhotoFiles: (() => boolean) | undefined
  // The same for the app's copy of an export file (RF-183).
  clearExportFolder: (() => Promise<boolean>) | undefined
  // Whether a health deletion may still have to be sent from this phone: the lines about those files are then shorter
  // (RF-183). Asked only when one is left. `undefined`: no (tests).
  mayEraseWait: (() => Promise<boolean>) | undefined
  // A product event (RF-22): the first score reveal sends `first_score_seen`, at most once per install, only with the
  // product-improvement consent. Left out: nothing is recorded (tests).
  recordProductEvent?: (name: ProductEventName) => void
  // The check-in day of the last app open (RF-53): Home's "Welcome back" counts from the later of it and the last
  // check-in. On this phone only, never synced or exported. Left out: the last check-in alone (tests).
  lastAppOpenDay?: LastAppOpenDayStore
  // The shipped scoring config versions, oldest first, for the "Scoring updated" check (score display rules row 6).
  // Left out: core-scoring's `scoringConfigHistory` (only v1 today, so the line never shows). Tests pass an older one.
  scoringConfigHistory?: readonly ScoringConfig[]
}

export type LastAppOpenDayStore = {
  // While a wipe runs and until the app has reset: the database is closed or about to be (RF-311).
  isStopped?: () => boolean
  read: () => Promise<string | null>
  record: (checkInDay: string) => Promise<void>
}

export type OnboardingStatus = 'loading' | 'error' | 'ready'

export type StoredAlcohol = { answer: AlcoholAnswer | null }

export type OnboardingContextValue = {
  status: OnboardingStatus
  answers: OnboardingAnswers
  // Where the health-data consent stands (null: not asked yet; only 'granted' means on). Read again whenever it changes
  // outside onboarding (the store's onExternalChange), so it is never a stale copy.
  healthConsent: HealthConsentState | null
  // The market whose health-data text is shown and saved with the answer: the saved one once there is one (RF-127).
  // Use it, not the phone's region, for anything that depends on the market.
  consentMarket: ConsentMarket
  // This build's health-data text is too old to ask with: "Update the app" in its place (RF-130).
  needsAppUpdate: boolean
  // Set while health information is off only because a stored "yes" waits for a new answer or an app update (RF-156).
  pauseReason: PauseReason | null
  // Whether this phone is connected to Apple Health or Health Connect (RF-155). Null while health information is off, and
  // until the phone's status was read.
  healthLink: HealthLink | null
  // What the phone said last. Undefined: not read yet, or health information is off. Null: it couldn't be read.
  healthStatus: HealthPermissionStatus | null | undefined
  // Goes up when what the phone allows changed: read Health again.
  healthAccessVersion: number
  // Goes up each time the phone's health permission was checked, at start and on each return to the app (RF-190).
  healthCheckCount: number
  // Reads the phone's status again, without a prompt.
  checkHealthStatus: () => Promise<void>
  // Asks the phone and saves its answer, also when it comes after the screen closed. Only after a stored "yes".
  connectHealth: () => Promise<HealthConnectAnswer>
  // Whether this phone is connected, asked now: straight after a "yes", when `healthLink` may not know yet.
  checkHealthLink: () => Promise<HealthLink>
  currentStep: OnboardingStep
  completed: boolean
  // When onboarding first finished (ISO time); Home counts the first days from it.
  completedAt: string | null
  // The alcohol answer as it is stored; `answers.alcohol` is ahead of it while a save waits or after one that failed. Storing it
  // can fill in the check-in from drinks logged earlier (RF-214), so the score waits for this one (useCheckIn). A new object
  // for each change, so changed and changed back is noticed too.
  storedAlcohol: StoredAlcohol
  // This phone's health erase count, read just before the `answers` held here were read (RF-101). A write made from
  // these answers passes it as `unlessHealthErasedSince`. Undefined when the store does not read it (tests).
  answersHealthEraseCount: number | undefined
  // Goes up each time setup's health answers were cleared after a "no" (RF-248), also when a "yes" came with it and
  // `healthConsent` never changed: what is typed about health goes too.
  setupHealthClearCount: number
  // True when the last write to the encrypted database failed; the next successful write clears it.
  saveError: boolean
  // The last failed save: a new one each time an answer isn't saved, and the same one on the pages after it.
  saveErrorNotice: Notice | null
  services: OnboardingServices
  // After a health erase `change` runs again, on the answers read after it (RF-160), so it takes everything but the new
  // answer from its argument. `guard`: for a change the person didn't make now; after an erase since that count it is
  // dropped instead (RF-134).
  update: (change: (answers: OnboardingAnswers) => OnboardingAnswers, guard?: EraseGuard) => void
  // The same for an answer on a health page of setup. When the health agreement stopped counting in the meantime, also on
  // another phone, nothing is saved and the answers are what is stored (RF-248).
  updateHealthAnswer: (change: (answers: OnboardingAnswers) => OnboardingAnswers) => void
  // A health answer given after setup (Areas to add, Profile). Resolves false when it could not be stored, and rejects when
  // the health agreement refused it (`healthSaveRefusalOf`, RF-250). Both times the answers are then what is stored, so the
  // question still counts as unanswered. `isClearing`: only takes an answer away, which is never refused.
  saveAnswer: (change: (answers: OnboardingAnswers) => OnboardingAnswers, options?: { isClearing?: boolean }) => Promise<boolean>
  // Deletes the weight from setup, on this phone or, when its one-time copy ran just now, in the account. No copy brings it
  // back afterwards. False: it is still there.
  deleteSetupWeight: (weightKg: number) => Promise<boolean>
  // Birth year, sex, height, wheelchair or "Hide my weight numbers", given or cleared after setup: also written to the synced profile.
  // Rejects like `saveAnswer`, for a new answer about the wheelchair only.
  editProfile: SaveProfile
  goToStep: (step: OnboardingStep) => void
  // Both reject when the write fails, so the screen can stay where it is and say so. `language` is the screen's. Answers
  // where the consent stands afterwards: a "yes" isn't stored when a newer text is required.
  recordHealthConsent: (granted: boolean, language: string) => Promise<HealthConsentState | null>
  complete: () => Promise<void>
  retry: () => void
}

export const OnboardingContext = createContext<OnboardingContextValue | null>(null)

export const useOnboarding = (): OnboardingContextValue => {
  const value = useContext(OnboardingContext)
  if (!value) throw new Error('useOnboarding must be used inside OnboardingProvider')
  return value
}

const initialSnapshot: OnboardingSnapshot = { answers: emptyAnswers, currentStep: firstStep, completed: false }

// The synced profile row, or null without one (or when it cannot be read: the answers then stay as they are).
const readSyncedProfile = async (store: OnboardingStore | null): Promise<SyncedProfile | null> =>
  (await store?.loadProfile?.().catch(() => null)) ?? null

// The synced setup answers, or null without them, as for the profile.
const readSetupChoices = async (store: OnboardingStore | null): Promise<SyncedSetupAnswers | null> =>
  (await store?.loadSetupChoices?.().catch(() => null)) ?? null

const isHealthConsentOffError = (error: unknown): boolean => error instanceof StorageError && error.code === 'healthConsentRequired'

type EraseGuard = { unlessHealthErasedSince?: number }
type SnapshotChange = { change: (current: OnboardingSnapshot) => OnboardingSnapshot; guard?: EraseGuard; needsHealthConsent?: boolean }

// Loads the saved answers once, keeps them in memory, and writes every change to the store in order.
export const useOnboardingState = (
  openStore: () => Promise<OnboardingStore>,
  services: OnboardingServices,
): OnboardingContextValue => {
  const [status, setStatus] = useState<OnboardingStatus>('loading')
  const [snapshot, setSnapshot] = useState<OnboardingSnapshot>(initialSnapshot)
  const [healthConsent, setHealthConsent] = useState<HealthConsentState | null>(null)
  const [consentMarket, setConsentMarket] = useState<ConsentMarket>(() => consentMarketFor(services.region))
  const [needsAppUpdate, setNeedsAppUpdate] = useState(false)
  const [pauseReason, setPauseReason] = useState<PauseReason | null>(null)
  const [completedAt, setCompletedAt] = useState<string | null>(null)
  const [answersHealthEraseCount, setAnswersHealthEraseCount] = useState<number | undefined>(undefined)
  const [storedAlcohol, setStoredAlcohol] = useState<StoredAlcohol>({ answer: null })
  const noteStoredAlcohol = useCallback((answer: AlcoholAnswer | null) => setStoredAlcohol((current) => (current.answer === answer ? current : { answer })), [])
  const [setupHealthClearCount, setSetupHealthClearCount] = useState(0)
  const [saveErrorNotice, setSaveErrorNotice] = useState<Notice | null>(null)
  const saveError = saveErrorNotice !== null
  const [attempt, setAttempt] = useState(0)
  const storeRef = useRef<OnboardingStore | null>(null)
  const snapshotRef = useRef<OnboardingSnapshot>(initialSnapshot)
  // The health erase count of the answers in `snapshotRef`: every save from them carries it (RF-160).
  const eraseCountRef = useRef<number | undefined>(undefined)
  // Changes in `snapshotRef` that are not stored yet, oldest first.
  const unsavedChanges = useRef<SnapshotChange[]>([])
  // The newest health answer of setup in memory that no save has stored yet, also after a save that failed. While there is
  // one, every save asks for the health agreement (RF-248).
  const heldHealthAnswer = useRef<SnapshotChange | null>(null)
  // How often health answers were dropped because the agreement had stopped: a save from before that still holds them.
  const dropCount = useRef(0)
  // The setup answers and review day the person gave or removed and that no save has stored yet (RF-210): a failed save
  // keeps them for the next one.
  const unsavedChoices = useRef<GivenChoices>({})
  // Why the health agreement last refused an answer. Another one that waited then is dropped with it.
  const lastRefusal = useRef<unknown>(null)
  const writeQueue = useRef<Promise<void>>(Promise.resolve())
  const waitingAnswers = useRef(0)
  // A change outside onboarding, heard during the first load and not read yet.
  const hasMissedChange = useRef(false)

  useEffect(() => {
    let isActive = true
    let unsubscribe: (() => void) | undefined
    setStatus('loading')
    const load = async () => {
      try {
        const store = await openStore()
        if (!isActive) return
        // Heard from before the first read (RF-131), as in useCheckIn: an erase during this load would otherwise leave the
        // old answers and erase count here, and no score would be saved until the next change. `useExternalReload`
        // takes over once this is ready.
        unsubscribe = store.onExternalChange?.(() => {
          hasMissedChange.current = true
        })
        // Not cleared: they stay unused without an agreement, and finishing setup or the next start tries again.
        await store.clearRefusedAnswers().catch((error: unknown) => logStorageFailure('onboarding', error))
        let read: LoadedOnboarding
        do {
          hasMissedChange.current = false
          read = await store.load()
          if (!isActive) return
        } while (hasMissedChange.current)
        const { healthConsent: storedConsent, consentMarket: storedMarket, needsAppUpdate: storedNeedsUpdate, pauseReason: storedPauseReason, completedAt: storedCompletedAt, healthEraseCount, ...loaded } = read
        storeRef.current = store
        snapshotRef.current = loaded
        eraseCountRef.current = healthEraseCount
        setSnapshot(loaded)
        noteStoredAlcohol(loaded.answers.alcohol)
        setHealthConsent(storedConsent)
        setPauseReason(storedPauseReason)
        setConsentMarket(storedMarket)
        setNeedsAppUpdate(storedNeedsUpdate)
        setCompletedAt(storedCompletedAt)
        setAnswersHealthEraseCount(healthEraseCount)
        setStatus('ready')
      } catch (error) {
        // Logged in development builds only, without key material; release builds show the error state alone.
        logStorageFailure('onboarding', error)
        if (isActive) setStatus('error')
      }
    }
    void load()
    return () => {
      isActive = false
      unsubscribe?.()
    }
  }, [openStore, attempt, noteStoredAlcohol])

  // Writes run one after another. The returned promise rejects if this write fails; the queue goes on.
  // `isStepOnly`: only the page changed. That failure, or that of an answer while another answer waits, isn't read out again (RF-186).
  const enqueueStrict = useCallback((write: (store: OnboardingStore) => Promise<void>, isStepOnly = false): Promise<void> => {
    const store = storeRef.current
    if (!store) return Promise.reject(new Error('Onboarding store is not open'))
    const isSameFailure = isStepOnly || waitingAnswers.current > 0
    if (!isStepOnly) waitingAnswers.current += 1
    const next = writeQueue.current.then(() => write(store))
    writeQueue.current = next.then(
      () => {
        if (!isStepOnly) waitingAnswers.current -= 1
        setSaveErrorNotice(null)
      },
      () => {
        if (!isStepOnly) waitingAnswers.current -= 1
        setSaveErrorNotice((current) => (isSameFailure && current ? current : newNotice()))
      },
    )
    return next
  }, [])

  // A save was refused: a health erase came after the answers in memory were read. Reads the stored ones and makes the
  // changes that still wait on them, so no deleted answer is saved again (RF-160).
  const readAfterErase = useCallback(async (store: OnboardingStore): Promise<OnboardingSnapshot> => {
    const { answers, currentStep, completed, healthEraseCount } = await store.load()
    const stored = { answers, currentStep, completed }
    snapshotRef.current = stored
    noteStoredAlcohol(answers.alcohol)
    heldHealthAnswer.current = unsavedChanges.current.filter(({ needsHealthConsent }) => needsHealthConsent).at(-1) ?? null
    unsavedChoices.current = {}
    for (const { change, guard } of unsavedChanges.current) {
      if (guard !== undefined && guard.unlessHealthErasedSince !== healthEraseCount) continue
      const before = snapshotRef.current
      snapshotRef.current = change(before)
      // Change by change: "No or rarely" and then "Yes" still removes the three alcohol answers.
      unsavedChoices.current = withChangedChoices(unsavedChoices.current, before.answers, snapshotRef.current.answers, before.completed)
    }
    eraseCountRef.current = healthEraseCount
    setSnapshot(snapshotRef.current)
    setAnswersHealthEraseCount(healthEraseCount)
    return stored
  }, [noteStoredAlcohol])

  // Setup's health answers were cleared in the store: out of memory in the same step, or a save that waits would write them
  // back. The account's wheelchair use comes back with the next read.
  const forgetHealthAnswers = useCallback(() => {
    const { current } = snapshotRef
    if (current.completed) return
    unsavedChanges.current = unsavedChanges.current.filter(({ needsHealthConsent }) => !needsHealthConsent)
    heldHealthAnswer.current = null
    dropCount.current += 1
    setSetupHealthClearCount((count) => count + 1)
    const answers = withoutSetupHealthAnswers(current.answers, null)
    if (JSON.stringify(answers) === JSON.stringify(current.answers)) return
    snapshotRef.current = { ...current, answers }
    unsavedChoices.current = choicesStillIn(unsavedChoices.current, answers)
    setSnapshot(snapshotRef.current)
  }, [])

  const showAgreement = useCallback((agreement: HealthAgreement) => {
    setHealthConsent(agreement.healthConsent)
    setPauseReason(agreement.pauseReason)
    setConsentMarket(agreement.consentMarket)
    setNeedsAppUpdate(agreement.needsAppUpdate)
  }, [])

  // A save was refused: the health agreement stopped counting. Every health answer that waits goes, from memory too, and the
  // page then sees the agreement as it is (RF-248). Answers what is stored. When that can't be read, the answers stay held,
  // so the next save is refused too.
  const dropHealthAnswers = useCallback(
    async (store: OnboardingStore, refusal: unknown): Promise<OnboardingSnapshot> => {
      lastRefusal.current = refusal
      // After a "no" that wasn't handled yet, also with a "yes" after it. When it fails, `load` still leaves the answers out.
      const isCleared = await store.clearRefusedAnswers().catch((error: unknown) => {
        logStorageFailure('onboarding', error)
        return false
      })
      // Before the next read, which can fail: the "no" is handled now, so nothing would stop a save from memory.
      if (isCleared) forgetHealthAnswers()
      unsavedChanges.current = unsavedChanges.current.filter(({ needsHealthConsent }) => !needsHealthConsent)
      const stored = await readAfterErase(store)
      dropCount.current += 1
      showAgreement(await store.loadHealthAgreement())
      return stored
    },
    [forgetHealthAnswers, readAfterErase, showAgreement],
  )

  // Only an answer that is still the one in memory goes: one emptied since (declined, skipped) isn't the person's any more.
  // A removed one goes with the first save that is without it, also when the person answered again since.
  // `held`: the newest health answer in `toSave` that wasn't stored when `toSave` was made.
  const saveWithChoices = useCallback(async (store: OnboardingStore, toSave: OnboardingSnapshot, held: SnapshotChange | null, guard: EraseGuard & Pick<SaveSnapshotOptions, 'deletedSetupWeightKg' | 'setupProfile'>): Promise<void> => {
    const options = held ? { ...guard, needsHealthConsent: true } : guard
    const setupChoices = choicesStillIn(unsavedChoices.current, toSave.answers)
    await store.save(toSave, Object.keys(setupChoices).length > 0 ? { ...options, setupChoices } : options)
    noteStoredAlcohol(toSave.answers.alcohol)
    if (heldHealthAnswer.current === held) heldHealthAnswer.current = null
    unsavedChoices.current = choicesNotIn(unsavedChoices.current, setupChoices)
  }, [noteStoredAlcohol])

  // Rejects too when the health agreement stopped counting, so nothing of this change was stored.
  const commitStrict = useCallback(
    async (change: SnapshotChange['change'], guard?: EraseGuard, isStepOnly?: boolean, { needsHealthConsent = false, ...options }: Pick<SaveSnapshotOptions, 'deletedSetupWeightKg' | 'needsHealthConsent'> = {}): Promise<void> => {
      let isStored = true
      const unsaved: SnapshotChange = { change, guard, needsHealthConsent }
      const dropCountBefore = dropCount.current
      const next = change(snapshotRef.current)
      const savedFrom = guard ?? { unlessHealthErasedSince: eraseCountRef.current }
      unsavedChoices.current = withChangedChoices(unsavedChoices.current, snapshotRef.current.answers, next.answers, snapshotRef.current.completed)
      snapshotRef.current = next
      unsavedChanges.current = [...unsavedChanges.current, unsaved]
      if (needsHealthConsent) heldHealthAnswer.current = unsaved
      const heldInNext = heldHealthAnswer.current
      setSnapshot(next)
      // A "no" cleared this answer while its save waited, so it must not be made again.
      const isDropped = () => needsHealthConsent && !unsavedChanges.current.includes(unsaved)
      const isDone = () => {
        unsavedChanges.current = unsavedChanges.current.filter((other) => other !== unsaved)
      }
      // Setup finished since this change was made: the save must not undo that.
      const keepDone = (snapshot: OnboardingSnapshot) => (snapshotRef.current.completed ? { ...snapshot, completed: true } : snapshot)
      const saveUnlessErased = async (store: OnboardingStore, toSave: OnboardingSnapshot, held: SnapshotChange | null, from: EraseGuard) => {
        try {
          await saveWithChoices(store, keepDone(toSave), held, { ...from, ...options })
        } catch (error) {
          if (!isHealthErasedError(error)) throw error
          const stored = await readAfterErase(store)
          if (!guard && !isDropped()) await saveWithChoices(store, change(stored), needsHealthConsent ? unsaved : null, { unlessHealthErasedSince: eraseCountRef.current })
        }
      }
      await enqueueStrict(async (store) => {
        try {
          const isCurrent = dropCount.current === dropCountBefore
          await saveUnlessErased(store, isCurrent ? next : snapshotRef.current, isCurrent ? heldInNext : heldHealthAnswer.current, savedFrom)
          if (isDropped()) isStored = false
        } catch (error) {
          if (!isHealthConsentOffError(error)) throw error
          const stored = await dropHealthAnswers(store, error)
          // Refused only for another change's health answer: this one is saved without it.
          if (needsHealthConsent) isStored = false
          else await saveUnlessErased(store, change(stored), null, guard ?? { unlessHealthErasedSince: eraseCountRef.current })
        } finally {
          isDone()
        }
      }, isStepOnly)
      // After the queue: this is no failed save, so it sets no notice.
      if (!isStored) throw lastRefusal.current ?? new StorageError('healthConsentRequired', 'The health agreement stopped counting; nothing was written.')
    },
    [dropHealthAnswers, enqueueStrict, readAfterErase, saveWithChoices],
  )

  // Autosave of answers: a failure shows the save error banner, and the next successful write clears it.
  const commit = useCallback(
    async (change: SnapshotChange['change'], guard?: EraseGuard, isStepOnly?: boolean): Promise<void> => commitStrict(change, guard, isStepOnly).catch(() => undefined),
    [commitStrict],
  )

  const update = useCallback(
    (change: (answers: OnboardingAnswers) => OnboardingAnswers, guard?: EraseGuard) => {
      void commit((current) => ({ ...current, answers: change(current.answers) }), guard)
    },
    [commit],
  )

  const updateHealthAnswer = useCallback(
    (change: (answers: OnboardingAnswers) => OnboardingAnswers) => {
      void commitStrict((current) => ({ ...current, answers: change(current.answers) }), undefined, false, { needsHealthConsent: true }).catch(() => undefined)
    },
    [commitStrict],
  )

  const saveChange = useCallback(
    async (change: (answers: OnboardingAnswers) => OnboardingAnswers, options: Pick<SaveSnapshotOptions, 'deletedSetupWeightKg' | 'needsHealthConsent'>): Promise<boolean> => {
      try {
        await commitStrict((current) => ({ ...current, answers: change(current.answers) }), undefined, false, options)
        return true
      } catch (error) {
        // The answers are what is stored already.
        if (healthSaveRefusalOf(error) !== null) throw error
        if (isHealthConsentOffError(error)) return false
        // The answers on screen go back to what is stored.
        const store = storeRef.current
        if (store) await readAfterErase(store).catch(() => undefined)
        return false
      }
    },
    [commitStrict, readAfterErase],
  )

  const saveAnswer = useCallback(
    (change: (answers: OnboardingAnswers) => OnboardingAnswers, { isClearing = false }: { isClearing?: boolean } = {}) => saveChange(change, { needsHealthConsent: !isClearing }),
    [saveChange],
  )

  // Out of memory in the same step as the tap: no other save can write it back from there.
  const deleteSetupWeight = useCallback(
    (weightKg: number) =>
      saveChange((answers) => (answers.profile.weightKg === weightKg ? { ...answers, profile: { ...answers.profile, weightKg: null } } : answers), { deletedSetupWeightKg: weightKg }),
    [saveChange],
  )

  const editProfile = useCallback(
    async (change: ProfileChange, fromHealthApp?: FromHealthApp): Promise<boolean> => {
      const withChange = (answers: OnboardingAnswers) => ({ ...answers, profile: { ...answers.profile, ...change } })
      const options = { needsHealthConsent: needsHealthAgreement(change) }
      // Without the synced profile there is no place for the card's mark.
      if (!storeRef.current?.editProfile) return fromHealthApp ? false : saveChange(withChange, options)
      let refusal: unknown = null
      try {
        await enqueueStrict(async (store) => {
          try {
            await store.editProfile?.(change, fromHealthApp)
          } catch (error) {
            if (!isHealthConsentOffError(error)) throw error
            refusal = error
            await dropHealthAnswers(store, error)
          }
        })
      } catch (error) {
        if (fromHealthApp && isHealthErasedError(error)) throw error
        return false
      }
      if (refusal !== null) throw refusal
      // The profile row is what a restart shows (RF-89), so the answer is saved even if this copy isn't, also when the
      // agreement stops in between.
      await saveChange(withChange, options).catch(() => false)
      return true
    },
    [dropHealthAnswers, enqueueStrict, saveChange],
  )

  const saveHealthConnection = useCallback(
    (connection: HealthConnection) => update((answers) => ({ ...answers, healthConnection: connection })),
    [update],
  )
  const { healthLink, healthStatus, healthAccessVersion, healthCheckCount, checkHealthStatus, connectHealth, checkHealthLink, dropPendingAnswers } = useHealthAccess({
    adapter: services.healthAdapter,
    isOn: status === 'ready' && healthConsent === 'granted',
    saved: snapshot.answers.healthConnection,
    storeRef,
    localWrites: writeQueue,
    eraseCount: eraseCountRef,
    save: saveHealthConnection,
  })

  const goToStep = useCallback(
    (step: OnboardingStep) => {
      void commit((current) => ({ ...current, currentStep: step }), undefined, true)
    },
    [commit],
  )

  // The consent row is written first; only a stored decision changes what the app may do.
  const recordHealthConsent = useCallback(
    async (granted: boolean, language: string) => {
      if (!granted) dropPendingAnswers()
      let before: HealthConsentState | null = null
      let stored: HealthAgreement | undefined
      let accountWheelchair: boolean | null = null
      let wasRefused = false
      await enqueueStrict(async (store) => {
        before = (await store.loadHealthAgreement()).healthConsent
        // Answers from before a "no" never count under a later "yes": when they can't be cleared, the "yes" isn't stored.
        wasRefused = granted && !(await store.keepsHealthAnswers())
        // Out of memory at once: storing the "yes" can fail.
        if (wasRefused && (await store.clearRefusedAnswers())) forgetHealthAnswers()
        await store.recordHealthDecision({ granted, market: consentMarket, language })
        // Before any other save, which would write them back.
        if (!granted || wasRefused) forgetHealthAnswers()
        stored = await store.loadHealthAgreement()
        if (!granted || wasRefused) accountWheelchair = (await readSyncedProfile(store))?.wheelchair ?? null
      })
      const now = stored?.healthConsent ?? null
      if (stored) showAgreement(stored)
      // After setup, turning health information off keeps the answers of Profile (decision 51).
      if (!granted) {
        await commit((current) => ({
          ...current,
          answers: current.completed ? withoutHealthAnswers(current.answers) : withoutSetupHealthAnswers(current.answers, accountWheelchair),
        }))
      }
      // Without an agreement Profile asked less, so it comes again now (RF-248).
      const isLaterYes = granted && now === 'granted' && (before === 'declined' || before === 'updateApp')
      if ((wasRefused || isLaterYes) && !snapshotRef.current.completed) {
        await commit((current) => {
          // From memory too, or the next save would write them back.
          const answers = wasRefused ? withoutSetupHealthAnswers(current.answers, accountWheelchair) : current.answers
          return { ...current, answers: isLaterYes ? withProfileAskedAgain(answers) : answers }
        })
      }
      return now
    },
    [commit, consentMarket, dropPendingAnswers, enqueueStrict, forgetHealthAnswers, showAgreement],
  )

  // The profile and the finished state are stored in one step (RF-248). From then on the synced profile row is what the
  // screens show (RF-89). An answer of this setup replaces the account's; what was left unanswered or skipped keeps the
  // account's value, so finishing never clears one.
  // After a refused save it finishes once more with the answers read after the erase (RF-160), or without the health
  // answers that may no longer be saved (RF-248); refused again, it rejects. After a "no", also from another phone, or with
  // no answer, none of setup's health answers is stored with it; after a "yes" that no longer counts they are.
  const complete = useCallback(async () => {
    const finish = async (store: OnboardingStore) => {
      const guard = { unlessHealthErasedSince: eraseCountRef.current }
      const keepsHealthAnswers = await store.keepsHealthAnswers()
      // Setup doesn't finish when this can't be read: the account's values would be cleared.
      const synced = await store.loadProfile?.()
      const choices = await readSetupChoices(store)
      // The account's wheelchair use comes back with the profile row below.
      const allowed = (answers: OnboardingAnswers) => (keepsHealthAnswers ? answers : withoutSetupHealthAnswers(answers, null))
      // From a save that failed: newer than the account's.
      const waiting = choicesStillIn(unsavedChoices.current, allowed(snapshotRef.current.answers))
      const asFinished = (current: OnboardingSnapshot) => ({
        ...current,
        answers: withSetupChoices(withSyncedProfile(allowed(current.answers), synced, false), withGivenChoices(choices, waiting), true),
        completed: true,
      })
      await saveWithChoices(store, asFinished(snapshotRef.current), heldHealthAnswer.current, { ...guard, setupProfile: { keepsHealthAnswers } })
      snapshotRef.current = asFinished(snapshotRef.current)
      setSnapshot(snapshotRef.current)
    }
    await enqueueStrict(async (store) => {
      try {
        await finish(store)
      } catch (error) {
        if (isHealthConsentOffError(error)) await dropHealthAnswers(store, error)
        else if (isHealthErasedError(error)) await readAfterErase(store)
        else throw error
        await finish(store)
      }
    })
    setCompletedAt((current) => current ?? services.now().toISOString())
  }, [dropHealthAnswers, enqueueStrict, readAfterErase, saveWithChoices, services])

  // A health-data grant or withdrawal outside onboarding (Me, Snap or say, the consent screens, another phone): read
  // the decision from the consents table again, so Home, the check-in and meal logs follow it at once (bug A4). A pull
  // of the profile lays the synced profile over the answers the same way (RF-89). A health erase clears the stored
  // onboarding health answers (tobacco, main focus, baseline, weight…): the answers are read again from the store too,
  // so Home rescores at once (MF-21) and nothing writes the old answers back from memory (MF-20). Local writes are
  // flushed first (useExternalReload), so the stored answers are never older than the ones on screen.
  // `load` lays the synced profile over the stored answers already. Unchanged answers keep their object, so nothing
  // downstream reloads for a consent change alone.
  // A "no" from another phone takes setup's health answers first (RF-248). When that fails, the "no" itself is still read.
  // It waits its turn among this screen's writes, so none of them can put the answers back.
  const clearRefused = useCallback((store: OnboardingStore) => {
    writeQueue.current = writeQueue.current.then(async () => {
      try {
        if (await store.clearRefusedAnswers()) forgetHealthAnswers()
      } catch (error) {
        logStorageFailure('onboarding', error)
      }
    })
  }, [forgetHealthAnswers])
  const loadExternal = useCallback((store: OnboardingStore) => store.load(), [])
  const applyExternal = useCallback(({ healthConsent: consent, consentMarket: market, needsAppUpdate: needsUpdate, pauseReason: reason, answers: stored, healthEraseCount }: LoadedOnboarding) => {
    if (consent !== 'granted' || healthEraseCount !== eraseCountRef.current) dropPendingAnswers()
    eraseCountRef.current = healthEraseCount
    showAgreement({ healthConsent: consent, pauseReason: reason, consentMarket: market, needsAppUpdate: needsUpdate })
    setAnswersHealthEraseCount(healthEraseCount)
    heldHealthAnswer.current = null
    noteStoredAlcohol(stored.alcohol)
    const current = snapshotRef.current
    if (JSON.stringify(stored) === JSON.stringify(current.answers)) return
    snapshotRef.current = { ...current, answers: stored }
    // No save is running here, so what waits is from a failed one. An answer that is gone from the screen with it doesn't come
    // back later, and a removed one isn't deleted after all when Skip leaves its question empty.
    unsavedChoices.current = choicesStillIn(unsavedChoices.current, stored)
    setSnapshot(snapshotRef.current)
  }, [dropPendingAnswers, noteStoredAlcohol, showAgreement])
  useExternalReload({ isReady: status === 'ready', storeRef, localWrites: writeQueue, hasMissedChange, prepare: clearRefused, load: loadExternal, apply: applyExternal })

  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  return useMemo(
    () => ({
      status,
      answers: snapshot.answers,
      healthConsent,
      consentMarket,
      needsAppUpdate,
      pauseReason,
      healthLink,
      healthStatus,
      healthAccessVersion,
      healthCheckCount,
      checkHealthStatus,
      connectHealth,
      checkHealthLink,
      currentStep: snapshot.currentStep,
      completed: snapshot.completed,
      completedAt,
      answersHealthEraseCount,
      storedAlcohol,
      setupHealthClearCount,
      saveError,
      saveErrorNotice,
      services,
      update,
      updateHealthAnswer,
      saveAnswer,
      deleteSetupWeight,
      editProfile,
      goToStep,
      recordHealthConsent,
      complete,
      retry,
    }),
    [status, snapshot, healthConsent, consentMarket, needsAppUpdate, pauseReason, healthLink, healthStatus, healthAccessVersion, healthCheckCount, checkHealthStatus, connectHealth, checkHealthLink, completedAt, answersHealthEraseCount, storedAlcohol, setupHealthClearCount, saveError, saveErrorNotice, services, update, updateHealthAnswer, saveAnswer, deleteSetupWeight, editProfile, goToStep, recordHealthConsent, complete, retry],
  )
}
