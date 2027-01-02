import type * as PlatformHealth from '@tothe100/platform-health'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { createHealthAdapter, type HealthAdapter, type HealthDataSource } from '@tothe100/platform-health'
import type { HealthImportFloor } from '@tothe100/platform-sync'
import { Share, Text as MockText } from 'react-native'
import HealthDebugRoute from './app/debug/health'
import { createFlooredHealthAdapter } from './healthImportFloor'
import { createFakeHealthAdapter, createFakeServices, createMemoryRepository, OnboardingTestProviders } from './onboardingTestHarness'

// tothe100://debug/health, the only screen that names the data sources. The numbers are what the phone returns, also from
// before "Delete my health information" (docs/qa/device-run-2026-12-gate.md, C1 and C3); an app that only has deleted data
// is not named (RF-235).

jest.mock('expo-router', () => ({ Redirect: ({ href }: { href: string }) => <MockText>{href}</MockText> }))
jest.mock('@tothe100/platform-health', () => ({
  ...jest.requireActual<typeof PlatformHealth>('@tothe100/platform-health'),
  createHealthAdapter: jest.fn(),
}))

const daysAgo = (days: number, hour: number) => {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, hour)
}
const deletedAt = daysAgo(3, 12)

const app = (name: string): HealthDataSource => ({ id: `com.example.${name.toLowerCase()}`, name, isBuiltInDevice: false })
// When each app last wrote steps.
const stepApps = [
  { source: app('Oldwalk'), lastSteps: daysAgo(10, 9) },
  { source: app('Newwalk'), lastSteps: daysAgo(1, 9) },
]

// A phone that answers as Health Connect does: every step of the range, and the apps that wrote some since `since`.
const createPhone = (): HealthAdapter => ({
  ...createFakeHealthAdapter('android', { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] }),
  readDataSources: async (range, dataTypes = ['steps', 'sleep'], since) => ({
    steps: dataTypes.includes('steps') ? stepApps.filter(({ lastSteps }) => lastSteps >= (since ?? range.start)).map(({ source }) => source) : [],
    sleep: [],
  }),
})

const renderRoute = async (readFloor: () => Promise<HealthImportFloor>) => {
  const phone = createPhone()
  jest.mocked(createHealthAdapter).mockReturnValue(phone)
  const services = createFakeServices({
    healthAdapter: createFlooredHealthAdapter(phone, readFloor, async () => true),
    healthReader: (isWanted) => createFlooredHealthAdapter(phone, readFloor, async () => true, isWanted),
  })
  await render(
    <OnboardingTestProviders repository={createMemoryRepository()} services={services}>
      <HealthDebugRoute />
    </OnboardingTestProviders>,
  )
}

afterEach(() => {
  jest.restoreAllMocks()
})

describe('the health data check', () => {
  it('after a deletion: an app with only deleted data is named neither on the screen nor in the shared summary (RF-235)', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined })
    await renderRoute(async () => ({ canReadHealth: true, healthImportSince: deletedAt.toISOString() }))

    expect(await screen.findByText(/Newwalk/)).toBeOnTheScreen()
    expect(screen.queryByText(/Oldwalk/)).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Share summary' }))
    const summary = share.mock.calls[0]?.[0].message ?? ''
    expect(summary).toContain('Newwalk')
    expect(summary).not.toContain('Oldwalk')
  })

  it('after a deletion: the numbers stay what the phone returns', async () => {
    await renderRoute(async () => ({ canReadHealth: true, healthImportSince: deletedAt.toISOString() }))

    expect(await screen.findByText('Days with any steps: 30 of 30 (100%)')).toBeOnTheScreen()
  })

  it('without a deletion: every app is named', async () => {
    await renderRoute(async () => ({ canReadHealth: true, healthImportSince: null }))

    expect(await screen.findByText(/Oldwalk/)).toBeOnTheScreen()
    expect(screen.getByText(/Newwalk/)).toBeOnTheScreen()
  })

  it('while the time of the deletion is not known: an error with a retry, not "no apps"', async () => {
    await renderRoute(async () => ({ canReadHealth: false, reason: 'offline' }))

    expect(await screen.findByRole('button', { name: 'Try again' })).toBeOnTheScreen()
    expect(screen.queryByText(/Oldwalk/)).toBeNull()
  })
})
