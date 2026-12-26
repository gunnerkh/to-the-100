import { act, fireEvent, screen } from '@testing-library/react-native'
import { router, Stack, useNavigationContainerRef } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { Text } from 'react-native'
import AreaRoute from './app/area/[pillar]/index'
import QuitPlanRoute from './app/quit-plan/index'
import { setUpCheckIn } from './checkInTestHarness'

// RF-207: closing the quit plan with the real routes and navigator (quit-plan 2.2, 2.3).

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
type Routes = { name: string; key: string; params?: { pillar?: string }; state?: { routes: Routes } }[]
const screens = (): Routes => {
  const routes = root.getRootState().routes as Routes
  return routes[0]?.state?.routes ?? routes
}
const stack = () => screens().map(({ name, params }) => params?.pillar ?? name)

const start = async (initialUrl = '/') => {
  // The harness clock is Monday 30 November 2026: day 1, so stopping asks no question.
  const app = setUpCheckIn({ tobacco: { status: 'quitting', quitDate: '2026-11-30', products: ['cigarettes'], smokingAtHome: false, answeredOn: '2026-11-20', stoppedAgo: null } })
  const Layout = () => {
    root = useNavigationContainerRef()
    return (
      <app.Providers>
        <Stack screenOptions={{ headerShown: false }} />
      </app.Providers>
    )
  }
  await renderRouter({ _layout: Layout, index: () => <Text>Home</Text>, 'area/[pillar]/index': AreaRoute, 'quit-plan/index': QuitPlanRoute }, { initialUrl })
  await settle()
}

const stopPlan = async () => {
  await press('quit.screen.stop')
  await press('quit.stop.confirm')
}

it('over another area: that page stays, and Back from Smoke-free returns to it', async () => {
  await start()
  await open('/area/food')
  const food = screens()[1]?.key
  await open('/quit-plan')
  await stopPlan()
  expect(stack()).toEqual(['index', 'food', 'smokeFree'])
  expect(screens()[1]?.key).toBe(food)
  await act(async () => router.back())
  expect(stack()).toEqual(['index', 'food'])
})

it('over Smoke-free: back to that page', async () => {
  await start()
  await open('/area/smokeFree')
  const smokeFree = screens()[1]?.key
  await open('/quit-plan')
  await stopPlan()
  expect(stack()).toEqual(['index', 'smokeFree'])
  expect(screens()[1]?.key).toBe(smokeFree)
})

it('with another area opened over Smoke-free: back to Smoke-free, not that area turned into it', async () => {
  await start()
  await open('/area/smokeFree')
  const smokeFree = screens()[1]?.key
  await open('/area/food')
  await open('/quit-plan')
  await stopPlan()
  expect(stack()).toEqual(['index', 'smokeFree'])
  expect(screens()[1]?.key).toBe(smokeFree)
})

it('opened by a link with nothing under it: Smoke-free takes its place', async () => {
  await start('/quit-plan')
  await stopPlan()
  expect(stack()).toEqual(['smokeFree'])
})
