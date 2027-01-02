// Test helper only: nothing in the app imports this file.
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import type { HealthProfileDetail, HealthProfileDetails } from '@tothe100/platform-health'
import { eraseHealthData, noteProfileDetailNotSaved, readAnsweredProfileDetails, readHealthEraseCount, type SqlDatabase } from '@tothe100/platform-storage'
import { setUpAreasToAdd } from './areasToAddTestHarness'
import { ProfileScreen } from './components'
import { healthAgreementCheck, openOnboardingRepository } from './healthConsent'
import { createFlooredHealthAdapter } from './healthImportFloor'
import { emptyAnswers, type OnboardingAnswers, type ProfileAnswers } from './onboardingAnswers'
import { createFakeHealthAdapter } from './onboardingTestHarness'
import { createProfileFromHealth, type ProfileFromHealth } from './profileFromHealth'
import { createMemoryUnits } from './unitTestHarness'

export const nothingFound: HealthProfileDetails = { birthYear: null, sex: null, heightCm: null, wheelchair: null }

export type CardSetup = {
  found?: Partial<HealthProfileDetails>
  profile?: Partial<ProfileAnswers>
  healthConnection?: OnboardingAnswers['healthConnection']
  consent?: boolean
  region?: string
  language?: 'en' | 'az' | 'ja'
  // The same phone, opened again.
  restartOn?: SqlDatabase
  isPulled?: boolean
  // In place of the reading.
  read?: () => Promise<HealthProfileDetails>
  isSwitchedOn?: boolean
}

/** Profile on the app's own stores and database, with the card's own service on a health app that has `found`. */
export const openProfile = async ({ found = {}, profile = {}, healthConnection = 'connected', consent = true, region = 'GB', language, restartOn, isPulled = true, read, isSwitchedOn = true }: CardSetup = {}) => {
  const opened: { db: SqlDatabase | null } = { db: restartOn ?? null }
  const database = () => {
    if (!opened.db) throw new Error('The database is not open yet')
    return opened.db
  }
  const healthApp = createFakeHealthAdapter('ios')
  const readDetails = jest.fn<Promise<HealthProfileDetails>, [readonly HealthProfileDetail[] | undefined]>(async (details) => {
    const inHealthApp = { ...nothingFound, ...(read ? await read() : found) }
    // Only what was asked for, as the real one.
    return { ...nothingFound, ...Object.fromEntries((details ?? []).map((detail) => [detail, inHealthApp[detail]])) }
  })
  const order: string[] = []
  const service: ProfileFromHealth = createProfileFromHealth({
    readerFor: (isWanted) =>
      createFlooredHealthAdapter(
        { ...healthApp, readProfileDetails: (details) => (order.push('read'), readDetails(details)) },
        async () => (order.push('floor'), { canReadHealth: true, healthImportSince: null }),
        async () => (order.push('agreement'), openOnboardingRepository(database()).hasHealthConsent()),
        isWanted,
      ),
    hasFinishedFirstPull: async () => isPulled,
    readHealthEraseCount: () => readHealthEraseCount(database()),
    readAnswered: () => readAnsweredProfileDetails(database()),
    noteNotSaved: (detail, unlessHealthErasedSince) => noteProfileDetailNotSaved(database(), detail, { checkHealthAgreement: healthAgreementCheck('GB'), unlessHealthErasedSince }),
  })
  const app = await setUpAreasToAdd({
    onboarding: { healthConnection, profile: { ...emptyAnswers.profile, ...profile } },
    consent,
    language,
    restartOn,
    services: { region, units: createMemoryUnits(region).setting, profileFromHealth: isSwitchedOn ? service : undefined },
  })
  opened.db = app.db
  const view = await render(
    <app.Providers>
      <ProfileScreen onBack={jest.fn()} onOpen={jest.fn()} />
    </app.Providers>,
  )
  const close = async () => void (await view.unmount())
  return { ...app, close, readDetails, order }
}

export const cardId = 'me.profile.fromHealth'
export const itemId = (field: string, end = '') => `${cardId}.item.${field}${end}`
export const ready = () => screen.findByTestId('me.profile')
export const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 30)))
export const press = (testID: string) => fireEvent.press(screen.getByTestId(testID))
export const isShown = (testID: string) => screen.queryByTestId(testID) !== null
export const spokenOf = (testID: string): string => screen.getByTestId(testID).props.accessibilityLabel.replace(/\u00A0/g, ' ')
export const marksOf = async (db: SqlDatabase) => (await readAnsweredProfileDetails(db)).slice()
export const erase = (db: SqlDatabase) => eraseHealthData(db, { at: '2026-12-02T14:00:00.000Z', serverErasePending: false })
