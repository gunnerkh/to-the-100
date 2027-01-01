import { createTobaccoRepository, type TobaccoInput } from '@tothe100/platform-storage'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { Stack } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { Text } from 'react-native'
import AddEntryRoute from './app/add/[question]'
import AddRoute from './app/add/index'
import AreaRoute from './app/area/[pillar]/index'
import ProfileEntryRoute from './app/profile/[field]'
import { newTestId, setUpAreasToAdd } from './areasToAddTestHarness'
import { HomeScreen, NotSavedToastHost } from './components'
import { storeHealthDecision } from './healthConsentTestHarness'
import { useCheckIn, useOpenAreaLink } from './hooks'
import { notSavedToast } from './notSavedToast'
import { openTestDatabase } from './sync/testDatabase'

// RF-285: a tobacco answer that is too old to count, from "Add" to the answer and back, with the app's own routes, stores and
// database. Today is Wednesday 2 December 2026.

// RF-120: sql.js compiles its WebAssembly on the first open.
beforeAll(async () => {
  await (await openTestDatabase()).close()
})

afterEach(async () => {
  await act(async () => notSavedToast.dismiss())
})

// renderRouter turns fake timers on.
const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(100)))
const press = async (testID: string) => {
  await fireEvent.press(await screen.findByTestId(testID))
  await settle()
}
const pressAll = async (...parts: string[]) => {
  for (const part of parts) await press(`me.tobacco.${part}`)
}

const old = '2025-11-02'
const never: TobaccoInput = { status: 'never', quitDate: null, products: [], smokingAtHome: false, answeredOn: old, stoppedAgo: null }
const former: TobaccoInput = { ...never, status: 'former', stoppedAgo: '1to5' }
const smoker: TobaccoInput = { ...never, status: 'current', products: ['cigarettes'] }

const HomeRoute = () => {
  const open = useOpenAreaLink()
  return <HomeScreen onOpen={(link) => (link.to === 'addQuestion' ? open(link) : undefined)} />
}

const start = async (row: TobaccoInput, initialUrl: string) => {
  const app = await setUpAreasToAdd()
  await createTobaccoRepository(app.db).save(row, { updatedAt: '2025-11-02T10:00:00.000Z', newId: newTestId })
  const seen: { points?: number | null } = {}
  const Probe = () => {
    const { score } = useCheckIn()
    const smokeFree = score.status === 'ready' ? score.result.pillars.find(({ id }) => id === 'smokeFree') : undefined
    seen.points = smokeFree?.measured ? Math.round(smokeFree.fraction! * smokeFree.weight) : null
    return null
  }
  const Layout = () => (
    <app.Providers>
      <Probe />
      <Stack screenOptions={{ headerShown: false }} />
      <NotSavedToastHost />
    </app.Providers>
  )
  const router = await renderRouter(
    {
      _layout: Layout,
      index: HomeRoute,
      'add/index': AddRoute,
      'add/[question]': AddEntryRoute,
      'area/[pillar]/index': AreaRoute,
      'profile/index': () => <Text>Profile</Text>,
      'profile/[field]': ProfileEntryRoute,
      'quit-plan/index': () => <Text>Plan</Text>,
    },
    { initialUrl },
  )
  await settle()
  const stored = async () => {
    const live = await app.tobacco.load()
    return live && { status: live.status, stoppedAgo: live.stoppedAgo, quitDate: live.quitDate, answeredOn: live.answeredOn }
  }
  return { ...app, seen, stored, path: () => router.getPathname() }
}

const isTicked = (part: string) => {
  const { accessibilityState } = screen.getByTestId(`me.tobacco.${part}`).props as { accessibilityState?: { checked?: boolean; selected?: boolean } }
  return accessibilityState?.checked ?? accessibilityState?.selected ?? false
}
const ranges = ['stopped.under1y', 'stopped.1to5y', 'stopped.5to15y', 'stopped.over15y']

describe('"Add" opens the saved answer, and Save and Back return to where the person was', () => {
  const places = [
    ['Home', '/', 'home.areasToAdd.add'],
    ['the list', '/add', 'area.add.row.tobacco.button'],
    ['the Smoke-free page', '/area/smokeFree', 'area.detail.nextStep.addNow'],
  ] as const

  it.each(places)('%s: Save', async (_name, url, add) => {
    const app = await start(never, url)
    expect(app.seen.points).toBeNull()
    await press(add)
    expect(app.path()).toBe('/add/tobacco')
    expect([isTicked('answer.never'), isTicked('smokeAtHome.no')]).toEqual([true, true])
    await pressAll('save')
    expect(app.path()).toBe(url)
    expect(await app.stored()).toMatchObject({ status: 'never', answeredOn: '2026-12-02' })
    expect(app.seen.points).toBe(13)
    // Nothing asks for it any more.
    expect(screen.queryByText(/Last added/)).toBeNull()
  })

  it.each(places)('%s: Back', async (_name, url, add) => {
    const app = await start(never, url)
    await press(add)
    await pressAll('back')
    expect(app.path()).toBe(url)
    expect(await app.stored()).toMatchObject({ answeredOn: old })
  })

  it('says when it was last added', async () => {
    await start(never, '/add')
    expect(screen.getByTestId('area.add.row.tobacco')).toHaveTextContent(/Last added November 2025\. You can add a new one\./)
  })

  it('from a link, both lead Home', async () => {
    const app = await start(never, '/add/tobacco')
    expect(app.path()).toBe('/add/tobacco')
    await pressAll('save')
    expect(app.path()).toBe('/')
  })

  // RF-250: as on the other pages of "Add".
  it('the health agreement refuses the save: the page closes to Home, the toast says why, and nothing is stored', async () => {
    const app = await start(never, '/add')
    await press('area.add.row.tobacco.button')
    await storeHealthDecision(app.db, { granted: false, recordedAt: '2026-12-02T14:59:00.000Z' })
    await pressAll('save')
    expect(app.path()).toBe('/')
    expect(screen.getByTestId('notSaved.toast')).toHaveTextContent(/That wasn't saved, because health information is off\.$/)
    expect(await app.stored()).toMatchObject({ status: 'never', answeredOn: old })
  })

  it.each([
    ['an answer that still counts', { ...never, answeredOn: '2025-11-03' }],
    ['"Yes", however old', smoker],
  ])('%s: /add/tobacco closes, as before', async (_name, row) => {
    const app = await start(row, '/add/tobacco')
    expect(app.path()).toBe('/')
  })
})

describe('"When did you stop?"', () => {
  it.each(['under1', '1to5', '5to15'] as const)('%s, too old: starts empty, and needs an answer', async (stoppedAgo) => {
    const app = await start({ ...former, stoppedAgo }, '/add/tobacco')
    expect([isTicked('answer.usedTo'), isTicked('smokeAtHome.no')]).toEqual([true, true])
    expect(ranges.map(isTicked)).toEqual([false, false, false, false])
    await pressAll('save')
    expect(screen.getByTestId('me.tobacco.error')).toHaveTextContent(/Choose an answer for each question first\.$/)
    expect(await app.stored()).toMatchObject({ stoppedAgo, answeredOn: old })
  })

  it('the same range again counts as answered today', async () => {
    const app = await start(former, '/add/tobacco')
    await pressAll('stopped.1to5y', 'save')
    expect(app.path()).toBe('/')
    expect(await app.stored()).toEqual({ status: 'former', stoppedAgo: '1to5', quitDate: null, answeredOn: '2026-12-02' })
    expect(app.seen.points).toBe(9)
  })

  it('empty from Profile too', async () => {
    await start(former, '/profile/tobacco')
    expect(ranges.map(isTicked)).toEqual([false, false, false, false])
  })

  it.each<[string, Partial<TobaccoInput>, string]>([
    ['"More than 15 years ago"', { stoppedAgo: 'over15' }, 'stopped.over15y'],
    ['an exact quit date', { stoppedAgo: null, quitDate: '2024-05-01' }, 'stopped.1to5y'],
    ['an answer that still counts', { answeredOn: '2025-11-03' }, 'stopped.1to5y'],
  ])('%s stays filled', async (_name, change, ticked) => {
    await start({ ...former, ...change }, '/profile/tobacco')
    expect(isTicked(ticked)).toBe(true)
  })

  it('an exact quit date stays when the same answer is saved', async () => {
    const app = await start({ ...former, stoppedAgo: null, quitDate: '2024-05-01' }, '/add/tobacco')
    await pressAll('save')
    expect(await app.stored()).toEqual({ status: 'former', stoppedAgo: null, quitDate: '2024-05-01', answeredOn: '2026-12-02' })
  })
})

describe('the Smoke-free page always offers to change the answer', () => {
  it.each([
    ['never', { ...never, answeredOn: '2026-11-20' }],
    ['used to', { ...former, answeredOn: '2026-11-20' }],
    ['yes, however old', smoker],
    ['a running quit plan', { ...smoker, status: 'quitting' as const, quitDate: '2026-11-21' }],
  ])('%s: the link opens it, and Back returns here', async (_name, row) => {
    const app = await start(row, '/area/smokeFree')
    expect(screen.getByTestId('area.detail.changeTobacco').props.accessibilityLabel).toBe('Change answer: Tobacco and nicotine')
    await press('area.detail.changeTobacco')
    expect(app.path()).toBe('/profile/tobacco')
    await pressAll('back')
    expect(app.path()).toBe('/area/smokeFree')
  })
})
