import { act, fireEvent, screen } from '@testing-library/react-native'
import { router, Stack, useNavigationContainerRef } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { Text } from 'react-native'
import { createAiConsentGate, type AiConsentGate } from './aiConsent'
import AreaRoute from './app/area/[pillar]/index'
import WhyMattersRoute from './app/area/[pillar]/why'
import HealthConsentRoute from './app/health-consent'
import ScoreInfoRoute from './app/how-score-works'
import { setUpCheckIn } from './checkInTestHarness'
import { createHealthConsentChanges } from './healthConsentChanges'
import { createHealthPhone } from './healthPhoneTestHarness'

// RF-206: "How your score works" on an area page and its Why page, with the real routes and navigator (pillar-detail 2.2).

let mockGate: AiConsentGate
jest.mock('./aiConsentServices', () => ({ appAiConsentGate: () => mockGate }))

// renderRouter turns fake timers on.
const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(50)))
const press = async (testID: string) => {
  await fireEvent.press(await screen.findByTestId(testID))
  await settle()
}
const open = async (href: Parameters<typeof router.push>[0]) => {
  await act(async () => router.push(href))
  await settle()
}

let root: ReturnType<typeof useNavigationContainerRef>
type Routes = { name: string; key: string; state?: { routes: Routes } }[]
const screens = (): Routes => {
  const routes = root.getRootState().routes as Routes
  return routes[0]?.state?.routes ?? routes
}
const stack = () => screens().map(({ name }) => name)

const area = 'area/[pillar]/index'
const why = 'area/[pillar]/why'
const score = 'how-score-works'

const openHome = async ({ consent = true } = {}) => {
  const changes = createHealthConsentChanges()
  const app = setUpCheckIn({ consent, services: { healthAdapter: createHealthPhone('ios').adapter }, onHealthConsentChanged: changes.subscribe })
  let ids = 0
  mockGate = createAiConsentGate({
    openConsents: async () => app.repository,
    openSync: async () => null,
    newId: () => `new-${(ids += 1)}`,
    now: () => new Date('2026-12-23T10:00:00.000Z'),
    region: 'GB',
    onHealthConsentChanged: changes.notify,
  })
  const Layout = () => {
    root = useNavigationContainerRef()
    return (
      <app.Providers>
        <Stack screenOptions={{ headerShown: false }} />
      </app.Providers>
    )
  }
  await renderRouter(
    { _layout: Layout, index: () => <Text>Home</Text>, [area]: AreaRoute, [why]: WhyMattersRoute, [score]: ScoreInfoRoute, 'health-consent': HealthConsentRoute },
    { initialUrl: '/' },
  )
  await settle()
}

describe('the score page is not open below', () => {
  it('Home, area, score page: Back is the area page, then Home', async () => {
    await openHome()
    await open('/area/sleep')
    await press('area.detail.howScoreWorks')
    expect(stack()).toEqual(['index', area, score])
    await act(async () => router.back())
    expect(stack()).toEqual(['index', area])
    expect(await screen.findByTestId('area.detail.howScoreWorks')).toBeOnTheScreen()
    await act(async () => router.back())
    expect(stack()).toEqual(['index'])
  })

  it('from the Why page: Back is the Why page', async () => {
    await openHome()
    await open('/area/sleep')
    await open('/area/sleep/why')
    await press('area.why.howScoreWorks')
    expect(stack()).toEqual(['index', area, why, score])
    await act(async () => router.back())
    expect(await screen.findByTestId('area.why')).toBeOnTheScreen()
  })
})

describe('the score page is open below: back to that one, and the stack does not grow', () => {
  it('score page, area, score page, twice round', async () => {
    await openHome()
    await open('/how-score-works')
    const first = screens()[1]?.key
    for (let round = 0; round < 2; round += 1) {
      await press('scoreInfo.area.sleep')
      expect(stack()).toEqual(['index', score, area])
      await press('area.detail.howScoreWorks')
      expect(stack()).toEqual(['index', score])
      expect(screens()[1]?.key).toBe(first)
    }
  })

  it('with the Why page in between, from either page', async () => {
    await openHome()
    await open('/how-score-works')
    const first = screens()[1]?.key
    await press('scoreInfo.area.sleep')
    await open('/area/sleep/why')
    await press('area.why.howScoreWorks')
    expect(stack()).toEqual(['index', score])
    expect(screens()[1]?.key).toBe(first)

    await press('scoreInfo.area.sleep')
    await open('/area/sleep/why')
    await press('area.why.back')
    await press('area.detail.howScoreWorks')
    expect(stack()).toEqual(['index', score])
  })

  it('opened from an area page: that area is still under the score page after going round', async () => {
    await openHome()
    await open('/area/food')
    await press('area.detail.howScoreWorks')
    await press('scoreInfo.area.sleep')
    await press('area.detail.howScoreWorks')
    expect(stack()).toEqual(['index', area, score])
  })

  it('with the health agreement and the Connect step in between', async () => {
    await openHome({ consent: false })
    await open('/how-score-works')
    const first = screens()[1]?.key
    await open('/area/sleep')
    await open('/health-consent')
    await press('snap.healthConsent.checkbox')
    await press('snap.healthConsent.agree')
    await press('me.connectHealth.notNow')
    expect(stack()).toEqual(['index', score, area])
    await press('area.detail.howScoreWorks')
    expect(stack()).toEqual(['index', score])
    expect(screens()[1]?.key).toBe(first)
  })
})
