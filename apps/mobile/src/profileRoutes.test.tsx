import { act, fireEvent, screen } from '@testing-library/react-native'
import { Stack } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { AccessibilityInfo, Text } from 'react-native'
import ProfileEntryRoute from './app/profile/[field]'
import ProfileRoute from './app/profile/index'
import { setUpAreasToAdd } from './areasToAddTestHarness'
import { healthConsentPurpose } from './consts'
import { emptyAnswers } from './onboardingAnswers'
import { openTestDatabase } from './sync/testDatabase'

// Me → Profile with the app's own routes, stores and database (docs/design/profile.md 1, 5).

// The test renderer has no native views, so here findNodeHandle answers with the view's test ID.
jest.mock('react-native', () =>
  Object.setPrototypeOf({ findNodeHandle: (view: { props?: { testID?: string } } | null) => view?.props?.testID ?? null }, jest.requireActual('react-native')),
)

// RF-120: sql.js compiles its WebAssembly on the first open.
beforeAll(async () => {
  await (await openTestDatabase()).close()
})
afterEach(() => jest.restoreAllMocks())

// renderRouter turns fake timers on.
const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(100)))
const press = async (testID: string) => {
  await fireEvent.press(await screen.findByTestId(testID))
  await settle()
}

const known = { ...emptyAnswers.profile, birthYear: 1965, sex: 'female', heightCm: 165, wheelchair: false, hideWeight: true } as const

const start = async (initialUrl = '/profile') => {
  const app = await setUpAreasToAdd({ onboarding: { profile: known } })
  const Layout = () => (
    <app.Providers>
      <Stack screenOptions={{ headerShown: false }} />
    </app.Providers>
  )
  const router = await renderRouter({ _layout: Layout, me: () => <Text>Me</Text>, 'profile/index': ProfileRoute, 'profile/[field]': ProfileEntryRoute }, { initialUrl })
  await settle()
  const queued = () => app.db.getAll<{ operation: string }>("SELECT operation FROM sync_outbox WHERE table_name = 'profile'")
  return { ...app, queued, path: () => router.getPathname() }
}
// Another phone's "no", stored here and not heard yet.
const withdrawUnheard = (app: Awaited<ReturnType<typeof start>>) =>
  app.onboardingRepository.recordConsent({ id: 'withdrawn', purpose: healthConsentPurpose, version: 'v', granted: false, recordedAt: '2099-01-01T00:00:00.000Z' })

const labelOf = (field: string) => screen.getByTestId(`me.profile.${field}`).props.accessibilityLabel as string

it('a changed birth year is in the profile row, queued for the account, and on the row at once; nothing else changes', async () => {
  const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
  const app = await start()
  await press('me.profile.birthYear')
  expect(app.path()).toBe('/profile/birthYear')
  await fireEvent.changeText(screen.getByTestId('profile.edit.birthYear.field'), '1960')
  await press('profile.edit.birthYear.save')
  expect(app.path()).toBe('/profile')
  expect(labelOf('birthYear')).toMatch(/, 1960$/)
  expect(await app.profile.load()).toMatchObject({ birthYear: 1960, sex: 'female', heightCm: 165, wheelchair: false, hideWeight: true })
  expect(await app.queued()).toHaveLength(1)
  expect((await app.storedAnswers()).profile.birthYear).toBe(1960)
  expect(focus.mock.calls.at(-1)?.[0]).toBe('me.profile.birthYear')
})

it('test 7: a cleared height stays cleared, in the row, the account and the answers', async () => {
  const app = await start()
  await press('me.profile.height')
  await press('profile.edit.height.clear')
  expect(labelOf('height')).toMatch(/not added yet$/)
  expect((await app.profile.load())?.heightCm).toBeNull()
  expect((await app.storedAnswers()).profile.heightCm).toBeNull()
  expect(await app.queued()).toHaveLength(1)
})

it('sex and wheelchair: a tap saves', async () => {
  const app = await start()
  await press('me.profile.sex')
  await press('profile.edit.sex.answer.preferNotToSay')
  await press('me.profile.wheelchair')
  await press('profile.edit.wheelchair.answer.yes')
  expect(app.path()).toBe('/profile')
  expect(await app.profile.load()).toMatchObject({ sex: 'unspecified', wheelchair: true })
})

it('wheelchair use, after the health agreement stopped: not saved anywhere; the height still is (RF-248)', async () => {
  const app = await start()
  await press('me.profile.wheelchair')
  await withdrawUnheard(app)
  await press('profile.edit.wheelchair.answer.yes')
  expect((await app.profile.load())?.wheelchair).toBe(false)
  expect((await app.storedAnswers()).profile.wheelchair).toBe(false)
  expect(await app.queued()).toEqual([])
  expect(screen.queryByTestId('profile.edit.wheelchair.answer.yes')).toBeNull()
  if (app.path() !== '/profile') await press('profile.edit.wheelchair.back')
  await press('me.profile.height')
  await press('profile.edit.height.clear')
  expect((await app.profile.load())?.heightCm).toBeNull()
})

it('that can not be written: the screen stays, says so, and the old answer is kept', async () => {
  const app = await start()
  await press('me.profile.sex')
  const run = jest.spyOn(app.db, 'transaction').mockRejectedValue(new Error('disk'))
  await press('profile.edit.sex.answer.male')
  expect(screen.getByTestId('profile.edit.sex.error')).toBeOnTheScreen()
  expect(app.path()).toBe('/profile/sex')
  run.mockRestore()
  expect((await app.profile.load())?.sex).toBe('female')
  await press('profile.edit.sex.back')
  expect(labelOf('sex')).toMatch(/, Female$/)
})

describe('from a link', () => {
  it('Back on Profile goes to Me', async () => {
    const app = await start()
    await press('me.profile.back')
    expect(app.path()).toBe('/me')
  })

  it('Back on one answer goes to Profile', async () => {
    const app = await start('/profile/height')
    await press('profile.edit.height.back')
    expect(app.path()).toBe('/profile')
  })

  it('a field that is not in Profile: Profile', async () => {
    expect((await start('/profile/weight')).path()).toBe('/profile')
  })
})
