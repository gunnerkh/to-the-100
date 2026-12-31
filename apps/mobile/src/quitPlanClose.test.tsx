import { act, fireEvent, screen } from '@testing-library/react-native'
import { StorageError } from '@tothe100/platform-storage'
import { router, Stack, useNavigationContainerRef } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { Text } from 'react-native'
import AreaRoute from './app/area/[pillar]/index'
import QuitDateRoute from './app/quit-plan/date'
import QuitPlanRoute from './app/quit-plan/index'
import { setUpCheckIn } from './checkInTestHarness'
import { notSavedToast } from './notSavedToast'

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

// The harness clock is Monday 30 November 2026, or `now`. Day 1 by default, so stopping asks no question.
const start = async (initialUrl = '/', { quitDate = '2026-11-30', now }: { quitDate?: string; now?: () => Date } = {}) => {
  const app = setUpCheckIn({ tobacco: { status: 'quitting', quitDate, products: ['cigarettes'], smokingAtHome: false, answeredOn: '2026-11-20', stoppedAgo: null }, services: now ? { now } : {} })
  let readAgain = () => undefined as void
  const store = app.quitPlanStore
  if (!store) throw new Error('No quit plan store')
  store.onExternalChange = (listener) => {
    readAgain = listener
    return () => undefined
  }
  const Layout = () => {
    root = useNavigationContainerRef()
    return (
      <app.Providers>
        <Stack screenOptions={{ headerShown: false }} />
      </app.Providers>
    )
  }
  await renderRouter({ _layout: Layout, index: () => <Text>Home</Text>, 'area/[pillar]/index': AreaRoute, 'quit-plan/index': QuitPlanRoute, 'quit-plan/date': QuitDateRoute }, { initialUrl })
  await settle()
  // Another phone removed the plan, and sync brought it here.
  const stopElsewhere = async () => {
    if (store.row) store.row = { ...store.row, status: 'current', quitDate: null }
    await act(async () => readAgain())
    await settle()
  }
  return { store, stopElsewhere }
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

describe('leaving the date page while the new date is saved', () => {
  const startSave = async () => {
    const { store } = await start()
    await open('/quit-plan')
    await press('quit.screen.changeDate')
    await press('quit.setup.option.tomorrow')
    const { save: write } = store
    let finish: () => void = () => undefined
    const held = new Promise<void>((resolve) => (finish = resolve))
    jest.spyOn(store, 'save').mockImplementation(async (row) => (await held, write(row)))
    await press('quit.setup.confirm')
    return async () => {
      await act(async () => finish())
      await settle()
      expect(store.row?.quitDate).toBe('2026-12-01')
    }
  }

  it('Back: the plan page under it stays, with the message', async () => {
    const finish = await startSave()
    await press('quit.setup.back')
    await finish()
    expect(stack()).toEqual(['index', 'quit-plan/index'])
    expect(screen.getByTestId('quit.toast')).toHaveTextContent(/Quit date changed\./)
  })

  it('another page opened on top: that one stays, and Back from it leads to the plan', async () => {
    const finish = await startSave()
    await open('/area/food')
    await finish()
    expect(stack()).toEqual(['index', 'quit-plan/index', 'quit-plan/date', 'food'])
    await act(async () => router.back())
    await settle()
    expect(stack()).toEqual(['index', 'quit-plan/index'])
  })
})

// The page used to keep its loading sign for ever.
describe('another phone removes the plan while its page is open', () => {
  it('the page closes to Smoke-free, without a message', async () => {
    const { stopElsewhere } = await start()
    await open('/quit-plan')
    await stopElsewhere()
    expect(stack()).toEqual(['index', 'smokeFree'])
    expect(screen.queryByTestId('quit.toast')).toBeNull()
  })

  it('with the stop window open: the same', async () => {
    const { stopElsewhere } = await start()
    await open('/quit-plan')
    await press('quit.screen.stop')
    await stopElsewhere()
    expect(stack()).toEqual(['index', 'smokeFree'])
  })

  it.each([
    ['the toast says it on the next page', false, 'healthOff'],
    ['not when the person closed the window first', true, null],
  ])('with "That wasn\'t saved" in the stop window: %s (RF-250)', async (_name, closesFirst, said) => {
    const { store, stopElsewhere } = await start('/', { quitDate: '2026-11-19' })
    await open('/quit-plan')
    await press('quit.screen.stop')
    jest.spyOn(store, 'save').mockRejectedValue(new StorageError('healthConsentRequired', 'RF-250', { refusedAs: 'healthOff' }))
    await press('quit.stop.answer.yes')
    expect(screen.getByTestId('notSaved.line')).toBeOnTheScreen()
    expect(notSavedToast.current()).toBeNull()
    if (closesFirst) await press('quit.stop.keep')
    await stopElsewhere()
    expect(stack()).toEqual(['index', 'smokeFree'])
    expect(notSavedToast.current()).toBe(said)
    notSavedToast.dismiss()
  })

  it('with the date page on top: that one stays, and Back leads to Smoke-free', async () => {
    const { stopElsewhere } = await start()
    await open('/quit-plan')
    await press('quit.screen.changeDate')
    await stopElsewhere()
    expect(stack()).toEqual(['index', 'quit-plan/index', 'quit-plan/date'])
    await press('quit.setup.back')
    expect(stack()).toEqual(['index', 'smokeFree'])
  })
})

// 6.3: the plan ended at its first anniversary while the date screen was open over it.
it.each([
  ['no Smoke-free page is open: Smoke-free takes the place of both plan screens', [], ['index', 'smokeFree']],
  ['another area is open: that page stays under Smoke-free', ['/area/food'], ['index', 'food', 'smokeFree']],
] as const)('changing the date of a plan that has just ended, %s', async (_name, under, expected) => {
  let clock = new Date(2026, 10, 30, 15, 0)
  await start('/', { quitDate: '2025-12-01', now: () => clock })
  for (const href of under) await open(href)
  await open('/quit-plan')
  await press('quit.screen.changeDate')
  expect(stack().slice(-2)).toEqual(['quit-plan/index', 'quit-plan/date'])
  clock = new Date(2026, 11, 1, 4, 0)
  await press('quit.setup.option.tomorrow')
  await press('quit.setup.confirm')
  expect(stack()).toEqual(expected)
})
