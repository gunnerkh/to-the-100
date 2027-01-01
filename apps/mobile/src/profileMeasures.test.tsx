import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { currentScoringConfig } from '@tothe100/core-scoring'
import { createCheckInRepository, createHealthWeightRepository, createScoreSnapshotRepository, createSetupAnswersRepository, type SqlDatabase } from '@tothe100/platform-storage'
import { router, Stack } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { AccessibilityInfo, StyleSheet, Text } from 'react-native'
import AreaRoute from './app/area/[pillar]/index'
import AddEntryRoute from './app/add/[question]'
import ProfileEntryRoute from './app/profile/[field]'
import AlcoholRoute from './app/profile/alcohol'
import ProfileRoute from './app/profile/index'
import WaistsRoute from './app/profile/waists'
import WeightsRoute from './app/profile/weights'
import { newTestId, setUpAreasToAdd } from './areasToAddTestHarness'
import { addDays } from './checkInAnswers'
import { HealthNumbersToastHost, healthNumbersToast } from './components'
import { spacing } from './consts'
import { storeHealthDecision } from './healthConsentTestHarness'
import { useCheckIn, useFocusOffer, useOnboarding } from './hooks'
import { joinCharacters } from './japaneseBreaks'
import { emptyAnswers, type OnboardingAnswers, type ProfileAnswers } from './onboardingAnswers'
import { createFakeHealthAdapter, safeAreaMetrics } from './onboardingTestHarness'
import { openTestDatabase } from './sync/testDatabase'
import { createMemoryUnits } from './unitTestHarness'

// Me → Profile, the second and third card with the app's own routes, stores and database (docs/design/profile.md 1, 2, 6
// and 7.4). Now is Wednesday 2 December 2026; setup finished on 20 November.

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockFontScale }),
}))
// The test renderer has no native views, so here findNodeHandle answers with the view's test ID or its text.
jest.mock('react-native', () =>
  Object.setPrototypeOf(
    { findNodeHandle: (view: { props?: { testID?: string; children?: unknown } } | null) => view?.props?.testID ?? view?.props?.children ?? null },
    jest.requireActual('react-native'),
  ),
)

beforeAll(async () => {
  await (await openTestDatabase()).close()
})
beforeEach(() => {
  mockFontScale = 1
})
afterEach(() => {
  healthNumbersToast.dismiss()
  jest.restoreAllMocks()
})

const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(100)))
const press = async (testID: string) => {
  await fireEvent.press(await screen.findByTestId(testID))
  await settle()
}

type Kind = 'weight' | 'waist'
type Measure = [kind: Kind, day: string, value: number]
type Setup = {
  profile?: Partial<ProfileAnswers>
  onboarding?: Partial<OnboardingAnswers>
  measures?: Measure[]
  // From the health app, oldest first.
  healthWeights?: [day: string, kg: number][]
  // After the measures and the weights above.
  seedDb?: (db: SqlDatabase) => Promise<void>
  drinkDays?: number
  url?: string
  region?: string
  consent?: boolean
  language?: 'en' | 'az' | 'ja'
}

const known = { ...emptyAnswers.profile, birthYear: 1965, sex: 'male', heightCm: 175, wheelchair: false } as const

const insert = (db: SqlDatabase, [kind, day, value]: Measure) =>
  db.run('INSERT INTO periodic_answers (id, answer_type, answered_on, value, updated_at) VALUES (?, ?, ?, ?, ?)', [newTestId(), kind, day, value, `${day}T10:00:00.000Z`])

// As the app does after a reading of the health app. Without `arePastDaysSaved` an older weight stays next to the newest.
const readWeights = (db: SqlDatabase, weights: readonly [day: string, kg: number][], arePastDaysSaved = false) =>
  createHealthWeightRepository(db).settleReading(
    { weights: weights.map(([day, kg]) => ({ day, kg })), fromDay: '2026-08-01', toDay: '2026-12-02', isAllowed: true },
    { today: '2026-12-02', arePastDaysSaved, updatedAt: '2026-12-02T09:00:00.000Z', newId: newTestId },
  )

const start = async ({ profile = {}, onboarding = {}, measures = [], healthWeights = [], seedDb, drinkDays = 0, url = '/profile', region = 'GB', consent, language }: Setup = {}) => {
  const units = createMemoryUnits(region)
  const app = await setUpAreasToAdd({
    onboarding: { ...onboarding, profile: { ...known, ...profile } },
    consent,
    language,
    services: { units: units.setting },
    seed: async (db) => {
      for (const measure of measures) await insert(db, measure)
      for (let count = 1; count <= healthWeights.length; count += 1) await readWeights(db, healthWeights.slice(0, count))
      await seedDb?.(db)
      for (let back = 0; back < drinkDays; back += 1) await createCheckInRepository(db).saveAnswers(addDays('2026-12-02', -back), { drinks: 2 }, { updatedAt: 't', newId: newTestId })
    },
  })
  const seen: { score?: ReturnType<typeof useCheckIn>['score']; lowBmi?: boolean; onboarding?: ReturnType<typeof useOnboarding> } = {}
  const Probe = () => {
    seen.score = useCheckIn().score
    seen.lowBmi = useFocusOffer().lowBmi
    seen.onboarding = useOnboarding()
    return null
  }
  const Layout = () => (
    <app.Providers>
      <Stack screenOptions={{ headerShown: false }} />
      <HealthNumbersToastHost />
      <Probe />
    </app.Providers>
  )
  const view = await renderRouter(
    {
      _layout: Layout,
      index: () => <Text>Home</Text>,
      me: () => <Text>Me</Text>,
      'profile/index': ProfileRoute,
      'profile/[field]': ProfileEntryRoute,
      'profile/weights': WeightsRoute,
      'profile/waists': WaistsRoute,
      'profile/alcohol': AlcoholRoute,
      'add/[question]': AddEntryRoute,
      'area/[pillar]/index': AreaRoute,
    },
    { initialUrl: url },
  )
  await settle()
  const body = () => (seen.score?.status === 'ready' ? (seen.score.result.pillars.find(({ id }) => id === 'body') ?? null) : null)
  const live = async (kind: Kind) =>
    (await app.db.getAll<{ value: number }>('SELECT value FROM periodic_answers WHERE deleted = 0 AND answer_type = ? ORDER BY answered_on DESC', [kind])).map(({ value }) => value)
  return { ...app, units, seen, body, live, path: () => view.getPathname() }
}

const plain = (text: string) => text.replace(/\u00A0/g, ' ')
const rowLabel = (row: string) => plain(screen.getByTestId(`me.profile.${row}`).props.accessibilityLabel)
// Drawn texts and screen reader labels and hints, everything on the screen and in an open window.
const everythingSaid = () => {
  const said: string[] = []
  const walk = (node: unknown): void => {
    if (typeof node === 'string') said.push(node)
    else if (Array.isArray(node)) node.forEach(walk)
    else if (node && typeof node === 'object') {
      const { props = {}, children } = node as { props?: Record<string, unknown>; children?: unknown }
      for (const name of ['accessibilityLabel', 'accessibilityHint', 'accessibilityValue', 'aria-label', 'value', 'placeholder']) {
        if (props[name] !== undefined) said.push(JSON.stringify(props[name]))
      }
      walk(children)
    }
  }
  walk(screen.toJSON())
  return plain(said.join('\n'))
}
const listed = (screenId: string) =>
  screen.queryAllByTestId(new RegExp(`^${screenId}\\.row\\d+$`)).map((row) =>
    within(row)
      .getAllByText(/./)
      .map((text) => plain(String(text.props.children)))
      .slice(0, -1)
      .join(' | '),
  )

describe('the rows', () => {
  it('show the latest that still counts, in the units of the person', async () => {
    const app = await start({ measures: [['weight', '2026-11-28', 72], ['weight', '2026-11-22', 80], ['waist', '2026-11-28', 90]], onboarding: { alcohol: 'noOrRarely' } })
    expect(rowLabel('weight')).toBe('Weight, 72 kg')
    expect(rowLabel('waist')).toBe('Waist, 90 cm')
    expect(rowLabel('alcohol')).toBe('Alcohol, No or rarely')
    await act(() => app.units.setting.chooseWeight('lb'))
    await act(() => app.units.setting.chooseLength('ftIn'))
    expect(rowLabel('weight')).toBe('Weight, 159 lb')
    expect(rowLabel('waist')).toBe('Waist, 35.4 in')
  })

  it('"—" with nothing added, and with a weight too old to count, which is still in the list', async () => {
    await start({ measures: [['weight', '2025-08-01', 72]] })
    for (const row of ['weight', 'waist', 'alcohol']) expect(rowLabel(row)).toMatch(/, not added yet$/)
    await press('me.profile.weight')
    expect(listed('me.weights')).toEqual([expect.stringMatching(/^72 kg \| Friday,? 1 August 2025$/)])
  })

  it('test 11: without the health agreement the two cards are left out', async () => {
    await start({ consent: false, measures: [['weight', '2026-11-28', 72]] })
    expect(screen.getByTestId('me.profile.height')).toBeOnTheScreen()
    for (const row of ['weight', 'waist', 'hideWeight', 'alcohol']) expect(screen.queryByTestId(`me.profile.${row}`)).toBeNull()
  })

  it.each(['/profile/weights', '/profile/waists', '/profile/alcohol'])('and a link to %s shows no number and goes to Profile', async (url) => {
    const app = await start({ consent: false, url, measures: [['weight', '2026-11-28', 72], ['waist', '2026-11-28', 90]] })
    expect(app.path()).toBe('/profile')
    expect(everythingSaid()).not.toMatch(/\b(72|90)\b/)
  })

  it('answers that can not be read: the page with "Try again", never "not added yet"', async () => {
    const app = await setUpAreasToAdd({ onboarding: { profile: known } })
    jest.spyOn(app.weekly, 'load').mockRejectedValueOnce(new Error('disk'))
    await renderRouter({ _layout: () => <app.Providers><Stack screenOptions={{ headerShown: false }} /></app.Providers>, 'profile/index': ProfileRoute }, { initialUrl: '/profile' })
    await settle()
    expect(screen.queryByTestId('me.profile.weight')).toBeNull()
    await press('onboarding.storageError.tryAgain')
    expect(rowLabel('weight')).toMatch(/not added yet$/)
  })

  it('weights that can not be read, with the weights over Profile: the title is said once, and again on the way back', async () => {
    const title = "What is saved on this phone can't be opened right now"
    const app = await setUpAreasToAdd({ onboarding: { profile: known } })
    jest.spyOn(app.weekly, 'load').mockRejectedValue(new Error('disk'))
    const Layout = () => <app.Providers><Stack screenOptions={{ headerShown: false }} /></app.Providers>
    await renderRouter({ _layout: Layout, 'profile/index': ProfileRoute, 'profile/weights': WeightsRoute }, { initialUrl: '/profile' })
    await settle()
    await act(async () => router.push('/profile/weights'))
    await settle()
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility')
    announce.mockClear()
    const shown = screen.getAllByTestId('onboarding.storageError.tryAgain', { includeHiddenElements: true })
    expect(shown).toHaveLength(2)
    await fireEvent.press(screen.getByTestId('onboarding.storageError.tryAgain'))
    await settle()
    expect(announce.mock.calls).toEqual([[title]])
    await act(async () => router.back())
    await settle()
    expect(announce.mock.calls).toEqual([[title], [title]])
  })
})

describe('"Hide my weight numbers"', () => {
  const measures: Measure[] = [['weight', '2026-11-28', 72], ['weight', '2025-06-01', 81], ['waist', '2026-11-27', 90]]
  const numbers = /\b(72|81|90|159|73)\b/

  it('works at once both ways, with no question, is in the profile row for the account, and changes nothing in the score', async () => {
    const app = await start({ measures })
    const before = app.body()?.earned
    const toggle = () => screen.getByTestId('me.profile.hideWeight')
    expect(toggle().props).toMatchObject({ accessibilityLabel: 'Hide my weight numbers', accessibilityHint: expect.stringMatching(/^Your weight and waist still count/), value: false })
    await fireEvent(toggle(), 'valueChange', true)
    await settle()
    expect(rowLabel('weight')).toBe('Weight, Added 28 November')
    expect(rowLabel('waist')).toBe('Waist, Added 27 November')
    expect(everythingSaid()).not.toMatch(numbers)
    expect((await app.profile.load())?.hideWeight).toBe(true)
    expect(await app.queued()).toEqual(['profile'])
    expect(app.body()?.earned).toBe(before)
    expect(await app.live('weight')).toEqual([72, 81])
    await fireEvent(toggle(), 'valueChange', false)
    await settle()
    expect(rowLabel('weight')).toBe('Weight, 72 kg')
    expect((await app.profile.load())?.hideWeight).toBe(false)
  })

  it('two quick taps: the last one counts', async () => {
    const app = await start({ measures })
    const toggle = screen.getByTestId('me.profile.hideWeight')
    await act(async () => {
      for (const value of [true, false]) toggle.props.onChange({ nativeEvent: { value } })
    })
    await settle()
    expect(screen.getByTestId('me.profile.hideWeight').props.value).toBe(false)
    expect((await app.profile.load())?.hideWeight).toBe(false)
  })

  it('not saved: the old value stays, and the screen says so', async () => {
    const app = await start({ measures })
    const write = jest.spyOn(app.db, 'transaction').mockRejectedValue(new Error('disk'))
    await fireEvent(screen.getByTestId('me.profile.hideWeight'), 'valueChange', true)
    await settle()
    write.mockRestore()
    expect(screen.getByTestId('me.profile.hideWeight.error')).toBeOnTheScreen()
    expect(screen.getByTestId('me.profile.hideWeight').props.value).toBe(false)
    expect(rowLabel('weight')).toBe('Weight, 72 kg')
  })

  it.each(['en', 'az', 'ja'] as const)('test 5: no number in the lists, the window, or what a screen reader says (%s)', async (language) => {
    await start({ language, measures, profile: { hideWeight: true, weightKg: 73 } })
    expect(everythingSaid()).not.toMatch(numbers)
    await press('me.profile.weight')
    expect(screen.getAllByTestId(/^me\.weights\.row\d$/)).toHaveLength(3)
    expect(everythingSaid()).not.toMatch(numbers)
    for (const index of [0, 1, 2]) {
      await press(`me.weights.row${index}.delete`)
      expect(everythingSaid()).not.toMatch(numbers)
      await press('me.weights.keep')
    }
    await press('me.weights.back')
    await press('me.profile.waist')
    await press('me.waists.row0.delete')
    expect(everythingSaid()).not.toMatch(numbers)
  })

  it('the labels then name the date, or setup', async () => {
    await start({ measures, profile: { hideWeight: true, weightKg: 73 }, url: '/profile/weights' })
    const label = (index: number) => screen.getByTestId(`me.weights.row${index}.delete`).props.accessibilityLabel
    expect(label(0)).toBe('Delete weight from Saturday 28 November')
    expect(label(1)).toBe('Delete weight from setup')
    await press('me.weights.row1.delete')
    expect(screen.getByTestId('me.weights.delete.detail')).toHaveTextContent('From setup')
  })

  it('the row says "From setup" when that is the latest', async () => {
    await start({ profile: { hideWeight: true, weightKg: 73 } })
    expect(rowLabel('weight')).toBe('Weight, From setup')
  })
})

describe('the list of weights', () => {
  const measures: Measure[] = [['weight', '2026-12-01', 172], ['weight', '2026-11-28', 72]]

  it('newest first, each with its date, and the one from setup without', async () => {
    await start({ measures, profile: { weightKg: 73 }, url: '/profile/weights' })
    expect(listed('me.weights')).toEqual(['172 kg | Tuesday 1 December', '72 kg | Saturday 28 November', '73 kg | From setup'])
    expect(plain(screen.getByTestId('me.weights.row0.delete').props.accessibilityLabel)).toBe('Delete 172 kg, Tuesday 1 December')
    expect(plain(screen.getByTestId('me.weights.row2.delete').props.accessibilityLabel)).toBe('Delete 73 kg, from setup')
  })

  it('"Keep it" is first and keeps it; "Delete" takes it from the phone and the account', async () => {
    const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
    const said = jest.spyOn(AccessibilityInfo, 'announceForAccessibility')
    const app = await start({ measures })
    await press('me.profile.weight')
    const wrong = app.body()?.earned
    await press('me.weights.row0.delete')
    const window = screen.getByTestId('me.weights.delete')
    expect(plain(String(screen.getByTestId('me.weights.delete.detail').props.children))).toBe('172 kg · Tuesday 1 December')
    expect(within(window).getAllByRole('button').map(({ props }) => props.testID)).toEqual(['me.weights.keep', 'me.weights.confirm'])
    await press('me.weights.keep')
    expect(screen.queryByTestId('me.weights.delete')).toBeNull()
    expect(await app.live('weight')).toEqual([172, 72])

    await press('me.weights.row0.delete')
    await press('me.weights.confirm')
    expect(screen.queryByTestId('me.weights.delete')).toBeNull()
    expect(listed('me.weights')).toEqual(['72 kg | Saturday 28 November'])
    expect(await app.live('weight')).toEqual([72])
    expect(await app.queued()).toEqual(['periodic_answers'])
    expect(app.requestSync).toHaveBeenCalled()
    expect(said).toHaveBeenCalledWith('Weight deleted.')
    expect(focus.mock.calls.at(-1)?.[0]).toBe('Weight')
    expect(app.body()?.earned).not.toBe(wrong)
    await press('me.weights.back')
    expect(rowLabel('weight')).toBe('Weight, 72 kg')
    expect(focus.mock.calls.at(-1)?.[0]).toBe('me.profile.weight')
  })

  it('test 6: with the last one gone Body is not measured, never 0', async () => {
    const app = await start({ measures: [['weight', '2026-11-28', 72]], url: '/profile/weights' })
    expect(app.body()?.measured).toBe(true)
    await press('me.weights.row0.delete')
    await press('me.weights.confirm')
    expect(app.body()?.measured).toBe(false)
    expect(app.body()?.fraction ?? null).toBeNull()
    expect(screen.getByTestId('me.weights.empty')).toHaveTextContent('Not added yet')
    expect(screen.getByTestId('me.weights.add')).toBeOnTheScreen()
  })

  it('the low-weight protection follows the last known weight, however old, and ends with the last one', async () => {
    // 50 kg at 175 cm is a low BMI, 80 kg isn't.
    const app = await start({ measures: [['weight', '2026-12-01', 80], ['weight', '2025-03-01', 50]], url: '/profile/weights' })
    expect(app.seen.lowBmi).toBe(false)
    await press('me.weights.row0.delete')
    await press('me.weights.confirm')
    expect(app.seen.lowBmi).toBe(true)
    expect(app.body()?.measured).toBe(false)
    await press('me.weights.row0.delete')
    await press('me.weights.confirm')
    expect(app.seen.lowBmi).toBe(false)
  })

  it('not deleted: the window stays open and says so, and everything is still there', async () => {
    const app = await start({ measures, profile: { weightKg: 73 }, url: '/profile/weights' })
    for (const index of [0, 2]) {
      await press(`me.weights.row${index}.delete`)
      const write = jest.spyOn(app.db, 'transaction').mockRejectedValue(new Error('disk'))
      await press('me.weights.confirm')
      write.mockRestore()
      expect(screen.getByTestId('me.weights.delete.error')).toHaveTextContent(/Couldn't delete it\. Try again\.$/)
      await press('me.weights.keep')
      expect(listed('me.weights')).toHaveLength(3)
      expect(screen.queryByTestId('me.weights.delete.error')).toBeNull()
    }
    expect(await app.live('weight')).toEqual([172, 72])
    expect((await app.storedAnswers()).profile.weightKg).toBe(73)
  })

  it('"Add weight" adds one and comes back; it can be deleted at once', async () => {
    const app = await start({ url: '/profile/weights' })
    await press('me.weights.add')
    expect(app.path()).toBe('/add/weight')
    await fireEvent.changeText(screen.getByTestId('area.add.field'), '75')
    await press('area.add.save')
    expect(app.path()).toBe('/profile/weights')
    expect(listed('me.weights')).toEqual(['75 kg | Wednesday 2 December'])
    await press('me.weights.row0.delete')
    await press('me.weights.confirm')
    expect(await app.live('weight')).toEqual([])
    expect(listed('me.weights')).toEqual([])
  })

  // The phone's own bar at the bottom is part of the footer's height.
  it.each([
    ['weight', 'me.weights', 1.45, 98],
    ['waist', 'me.waists', 1, 98],
    ['weight', 'me.weights', 1.5, safeAreaMetrics.insets.bottom],
    ['waist', 'me.waists', 1.95, safeAreaMetrics.insets.bottom],
  ] as const)('the message after a deleted %s (%s) at text size %s stands %s and a little from the bottom, never over the add button', async (kind, list, fontScale, below) => {
    mockFontScale = fontScale
    await start({ measures: [[kind, '2026-11-28', 72]] })
    await press(`me.profile.${kind}`)
    await fireEvent(screen.getByTestId(`${list}.footer`), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 98 } } })
    await press(`${list}.row0.delete`)
    await press(`${list}.confirm`)
    expect(screen.getByTestId('home.toast.healthNumbers')).toHaveStyle({ bottom: below + spacing.item })
    // Adding one at once: "Save" is in the same place.
    await press(`${list}.add`)
    expect(screen.getByTestId('home.toast.healthNumbers')).toHaveStyle({ bottom: below + spacing.item })
    await press('area.add.back')
    await press(`${list}.back`)
    expect(screen.getByTestId('home.toast.healthNumbers')).toHaveStyle({ bottom: spacing.section })
  })

  it('from 150% text "Delete" stands under the number and its date', async () => {
    mockFontScale = 1.95
    await start({ measures, url: '/profile/weights' })
    expect(screen.getByTestId('me.weights.row0')).toHaveStyle({ flexDirection: 'column' })
  })
})

describe('the weight from setup', () => {
  const from = { profile: { weightKg: 73 }, url: '/profile/weights' }

  it('not copied yet: "From setup" in the window too. Deleted, it leaves the answers in memory, and no later save or copy brings it back', async () => {
    const app = await start(from)
    expect(app.body()?.measured).toBe(true)
    await press('me.weights.row0.delete')
    expect(plain(String(screen.getByTestId('me.weights.delete.detail').props.children))).toBe('73 kg · From setup')
    await press('me.weights.confirm')
    expect(listed('me.weights')).toEqual([])
    expect(app.seen.onboarding?.answers.profile.weightKg).toBeNull()
    expect(app.body()?.measured).toBe(false)
    // Another screen saves the answers it has.
    await act(async () => app.seen.onboarding?.update((answers) => ({ ...answers, reasons: [] })))
    await settle()
    await storeHealthDecision(app.db, { granted: false })
    await storeHealthDecision(app.db, { granted: true })
    await createSetupAnswersRepository(app.db).settleSetupAnswers({ updatedAt: 't', newId: newTestId })
    expect((await app.storedAnswers()).profile.weightKg).toBeNull()
    expect(await app.live('weight')).toEqual([])
  })

  it('copied while the list was open: the delete takes the row in the account', async () => {
    const app = await start(from)
    await press('me.weights.row0.delete')
    await createSetupAnswersRepository(app.db).settleSetupAnswers({ updatedAt: 't', newId: newTestId })
    expect(await app.live('weight')).toEqual([73])
    await press('me.weights.confirm')
    expect(await app.live('weight')).toEqual([])
    expect(listed('me.weights')).toEqual([])
    expect(app.body()?.measured).toBe(false)
  })

  it('in memory from setup and already a row: shown once, with its date, and deleted from both', async () => {
    const app = await start({ ...from, measures: [['weight', '2026-11-20', 73]] })
    expect(listed('me.weights')).toEqual(['73 kg | Friday 20 November'])
    await press('me.weights.row0.delete')
    await press('me.weights.confirm')
    expect(app.seen.onboarding?.answers.profile.weightKg).toBeNull()
    expect((await app.storedAnswers()).profile.weightKg).toBeNull()
    expect(await app.live('weight')).toEqual([])
    expect(listed('me.weights')).toEqual([])
  })

  it('stays when another weight is deleted', async () => {
    const app = await start({ ...from, measures: [['weight', '2026-12-01', 172]] })
    await press('me.weights.row0.delete')
    await press('me.weights.confirm')
    expect(listed('me.weights')).toEqual(['73 kg | From setup'])
    expect((await app.storedAnswers()).profile.weightKg).toBe(73)
    expect(app.body()?.measured).toBe(true)
  })
})

// Profile 6 and 6.1; tests 11h to 11k.
describe('a weight from the health app', () => {
  const note = 'This weight comes from another health app. If you delete it there, it may stay here. You can delete it here too.'
  const windowText =
    "This deletes the weight in this app, on all your phones. It isn't deleted from the health app it came from. The app won't copy a weight from that day again, but you can type one. Your score will be worked out again without the deleted weight."
  const usualText = 'Your score will be worked out again without it.'
  const two: [string, number][] = [['2026-11-28', 72.8], ['2026-12-01', 72.4]]
  const typed: Measure[] = [['weight', '2026-11-15', 73]]
  const url = '/profile/weights'

  const rowTexts = () =>
    screen.queryAllByTestId(/^me\.weights\.row\d+$/).map((row) =>
      within(row).getAllByText(/./, { includeHiddenElements: true }).map((text) => plain(String(text.props.children))),
    )
  // The one element with number, date and text.
  const said = (index: number) => plain(screen.getByTestId(`me.weights.row${index}.fromHealthApp`).props.accessibilityLabel)
  const deleteRow = async (index: number) => {
    await press(`me.weights.row${index}.delete`)
    await press('me.weights.confirm')
  }
  const saved = (app: Awaited<ReturnType<typeof start>>) => app.db.getAll('SELECT day, weight_kg AS kg FROM health_daily WHERE weight_kg IS NOT NULL ORDER BY day DESC')
  const readAgain = async (app: Awaited<ReturnType<typeof start>>, weights: [string, number][], arePastDaysSaved = false) => {
    app.healthApp.weights = weights.map(([day, kg]) => ({ day, kg }))
    await act(async () => void (await app.healthWeight.readLatest({ arePastDaysSaved, mayRead: true })))
    await settle()
  }

  it('test 11h: by date with the typed one, the text in its rows only; deleted, a new reading does not bring it back', async () => {
    const app = await start({ measures: typed, healthWeights: two })
    expect(rowLabel('weight')).toBe('Weight, 72.4 kg')
    const before = app.body()?.earned
    await press('me.profile.weight')
    expect(rowTexts()).toEqual([
      ['72.4 kg', 'Tuesday 1 December', 'Delete', note],
      ['72.8 kg', 'Saturday 28 November', 'Delete', note],
      ['73 kg', 'Sunday 15 November', 'Delete'],
    ])
    expect(screen.queryByTestId('me.weights.row2.fromHealthApp')).toBeNull()

    await deleteRow(0)
    expect(screen.queryByTestId('me.weights.delete')).toBeNull()
    expect(screen.getByTestId('home.toast.healthNumbers')).toHaveTextContent(/Weight deleted\.$/)
    expect(rowTexts().map(([number]) => number)).toEqual(['72.8 kg', '73 kg'])
    expect(await saved(app)).toEqual([{ day: '2026-11-28', kg: 72.8 }])
    expect(await app.live('weight')).toEqual([73])
    expect(await app.queued()).toEqual(['health_daily'])
    expect(app.requestSync).toHaveBeenCalled()
    await readAgain(app, [...two, ['2026-12-01', 72.6]])
    await press('me.weights.back')
    expect(rowLabel('weight')).toBe('Weight, 72.8 kg')
    expect(app.body()?.earned).toBe(before)
    expect(await saved(app)).toEqual([{ day: '2026-11-28', kg: 72.8 }])
  })

  // Dr. Fatima, 1 Jan 2027 (RF-279): both weights with their dates, each with its own Delete, and without the wrong one the
  // real one counts at once.
  it.each([['from the health app', false], ['typed', true]])('a weight with a wrong date, %s, next to the real one: deleting it makes the real one count at once', async (_name, isTyped) => {
    const app = await start({
      measures: isTyped ? [['weight', '2026-12-02', 86]] : [],
      seedDb: async (db) => {
        const add = (day: string, kg: number, isDateWrong: 0 | 1) =>
          db.run('INSERT INTO health_daily (id, day, weight_kg, date_was_wrong, updated_at) VALUES (?, ?, ?, ?, ?)', [newTestId(), day, kg, isDateWrong, `${day}T09:00:00.000Z`])
        if (isTyped) await db.run('UPDATE periodic_answers SET date_was_wrong = 1')
        else await add('2026-12-02', 86, 1)
        await add('2026-12-01', 48, 0)
        await readWeights(db, isTyped ? [['2026-12-01', 48]] : [['2026-12-02', 86], ['2026-12-01', 48]], true)
      },
    })
    expect(rowLabel('weight')).toBe('Weight, 86 kg')
    expect(app.seen.lowBmi).toBe(true)
    const before = app.body()?.earned
    await press('me.profile.weight')
    expect(rowTexts().map((texts) => texts.slice(0, 3))).toEqual([
      ['86 kg', 'Wednesday 2 December', 'Delete'],
      ['48 kg', 'Tuesday 1 December', 'Delete'],
    ])
    await deleteRow(0)
    expect(rowTexts().map(([number]) => number)).toEqual(['48 kg'])
    expect(app.seen.lowBmi).toBe(true)
    expect(app.body()?.earned).not.toBe(before)
    await press('me.weights.back')
    expect(rowLabel('weight')).toBe('Weight, 48 kg')
  })

  it('test 11i: on one day the typed one is first, and Profile shows it; the one from setup too', async () => {
    await start({ measures: [['weight', '2026-12-01', 73]], healthWeights: [['2026-12-01', 72.4]] })
    expect(rowLabel('weight')).toBe('Weight, 73 kg')
    await press('me.profile.weight')
    expect(rowTexts().map(([number]) => number)).toEqual(['73 kg', '72.4 kg'])
  })

  it.each(['en', 'az', 'ja'] as const)('test 11j: hidden, no number in Profile, the list, the window or for a screen reader (%s)', async (language) => {
    const numbers = /72[.,][48]|\b73\b/
    const app = await start({ language, profile: { hideWeight: true }, measures: typed, healthWeights: two })
    const t = app.i18n.getFixedT(language)
    expect(everythingSaid()).not.toMatch(numbers)
    await press('me.profile.weight')
    expect(everythingSaid()).not.toMatch(numbers)
    for (const index of [0, 1]) {
      expect(said(index)).toContain(plain(t('profile.weights.fromHealthApp')))
      await press(`me.weights.row${index}.delete`)
      expect(everythingSaid()).not.toMatch(numbers)
      expect(screen.getByText(t('profile.weights.deleteBodyHealthApp'))).toBeOnTheScreen()
      await press('me.weights.keep')
    }
  })

  it('test 11j: hidden, Profile says the date alone, not "Added"; the labels start with the date', async () => {
    await start({ profile: { hideWeight: true }, measures: typed, healthWeights: two })
    expect(rowLabel('weight')).toBe('Weight, 1 December')
    await press('me.profile.weight')
    expect(said(0)).toBe(`Tuesday 1 December. ${note}`)
    expect(screen.getByTestId('me.weights.row0.delete').props.accessibilityLabel).toBe('Delete weight from Tuesday 1 December')
    await press('me.weights.row0.delete')
    expect(screen.getByTestId('me.weights.delete.detail')).toHaveTextContent('Tuesday 1 December')
  })

  it('test 11k: the only one, deleted: "Not added yet", "—", and Body is not measured', async () => {
    const app = await start({ healthWeights: [['2026-12-01', 72.4]] })
    expect(app.body()?.measured).toBe(true)
    await press('me.profile.weight')
    await deleteRow(0)
    expect(screen.getByTestId('me.weights.empty')).toHaveTextContent('Not added yet')
    expect(app.body()?.measured).toBe(false)
    expect(app.body()?.fraction ?? null).toBeNull()
    await press('me.weights.back')
    expect(rowLabel('weight')).toMatch(/not added yet$/)
  })

  it('deleted with a waist there: Body counts from the waist alone', async () => {
    const app = await start({ url, measures: [['waist', '2026-11-28', 90]], healthWeights: [['2026-12-01', 72.4]] })
    await deleteRow(0)
    expect(app.body()?.measured).toBe(true)
    expect(app.body()?.components.filter(({ earned }) => earned !== null).map(({ id }) => id)).toEqual(['waistToHeight'])
  })

  it('a screen reader hears number, date and text as one, before "Delete"', async () => {
    await start({ url, healthWeights: two })
    expect(said(0)).toBe(`72.4 kg, Tuesday 1 December. ${note}`)
    // Drawn under "Delete", and not read a second time there.
    expect(within(screen.getByTestId('me.weights.row0')).getAllByText(note, { includeHiddenElements: true })).toHaveLength(1)
    expect(screen.queryAllByText(note)).toHaveLength(0)
    expect(plain(screen.getByTestId('me.weights.row0.delete').props.accessibilityLabel)).toBe('Delete 72.4 kg, Tuesday 1 December')
  })

  it('from 150% text one column: number, date, the text, then "Delete"', async () => {
    mockFontScale = 1.95
    await start({ url, healthWeights: two })
    expect(rowTexts()[0]).toEqual(['72.4 kg', 'Tuesday 1 December', note, 'Delete'])
    expect(said(0)).toBe(`72.4 kg, Tuesday 1 December. ${note}`)
  })

  it.each([1, 1.95])('4 pt between the date and the text, with text at %s times the size', async (fontScale) => {
    mockFontScale = fontScale
    await start({ url, healthWeights: two })
    const text = within(screen.getByTestId('me.weights.row0')).getByText(note, { includeHiddenElements: true })
    const { paddingTop, paddingVertical } = StyleSheet.flatten(text.parent?.props.style) ?? {}
    expect(paddingTop ?? paddingVertical).toBe(4)
  })

  describe('Japanese: the weekday stays in one piece where it is drawn, and a screen reader gets the plain text', () => {
    const joiner = '\u2060'
    const isDrawn = (text: string) => expect(screen.getByText(text, { includeHiddenElements: true })).toBeOnTheScreen()

    it.each([
      ['2026-11-23', '11月23日', '月曜日'],
      ['2026-11-24', '11月24日', '火曜日'],
      ['2026-11-25', '11月25日', '水曜日'],
      ['2026-11-26', '11月26日', '木曜日'],
      ['2026-11-27', '11月27日', '金曜日'],
      ['2026-11-28', '11月28日', '土曜日'],
      ['2026-11-29', '11月29日', '日曜日'],
    ])('%s, in the row and the window', async (day, date, weekday) => {
      await start({ url, language: 'ja', healthWeights: [[day, 72.4]] })
      isDrawn(`${date}${joinCharacters(weekday)}`)
      expect(said(0)).toContain(`72.4 kg, ${date}${weekday}. `)
      expect(screen.getByTestId('me.weights.row0.delete').props.accessibilityLabel).not.toContain(joiner)
      await press('me.weights.row0.delete')
      const detail = screen.getByTestId('me.weights.delete.detail')
      expect(plain(String(detail.props.children))).toBe(`72.4 kg · ${date}${joinCharacters(weekday)}`)
      expect(plain(detail.props.accessibilityLabel)).toBe(`72.4 kg · ${date}${weekday}`)
    })

    it('a typed weight, numbers hidden: the same', async () => {
      await start({ url, language: 'ja', profile: { hideWeight: true }, measures: typed })
      const drawn = `11月15日${joinCharacters('日曜日')}`
      expect(screen.getByText(drawn)).toHaveProp('accessibilityLabel', '11月15日日曜日')
      await press('me.weights.row0.delete')
      expect(screen.getByTestId('me.weights.delete.detail')).toHaveTextContent(drawn)
      expect(screen.getByTestId('me.weights.delete.detail')).toHaveProp('accessibilityLabel', '11月15日日曜日')
    })
  })

  it('the window has its own text for it, once, and the usual one for a typed weight', async () => {
    await start({ url, measures: typed, healthWeights: two })
    await press('me.weights.row0.delete')
    expect(plain(String(screen.getByTestId('me.weights.delete.detail').props.children))).toBe('72.4 kg · Tuesday 1 December')
    expect(screen.getByText(windowText)).toBeOnTheScreen()
    expect(screen.queryByText(usualText)).toBeNull()
    await press('me.weights.keep')
    await press('me.weights.row2.delete')
    expect(screen.getByText(usualText)).toBeOnTheScreen()
    expect(screen.queryByText(windowText)).toBeNull()
  })

  it('not deleted: the window stays open and says so', async () => {
    const app = await start({ url, healthWeights: two })
    await press('me.weights.row0.delete')
    const write = jest.spyOn(app.db, 'transaction').mockRejectedValue(new Error('disk'))
    await press('me.weights.confirm')
    write.mockRestore()
    expect(screen.getByTestId('me.weights.delete.error')).toHaveTextContent(/Couldn't delete it\. Try again\.$/)
    await press('me.weights.keep')
    expect(rowTexts()).toHaveLength(2)
    expect(await saved(app)).toHaveLength(2)
  })

  describe('the older one goes by itself while its window is open', () => {
    const openAndLose = async () => {
      const app = await start({ url, healthWeights: two })
      await press('me.weights.row1.delete')
      await readAgain(app, two, true)
      expect(rowTexts()).toHaveLength(1)
      expect(plain(String(screen.getByTestId('me.weights.delete.detail').props.children))).toBe('72.8 kg · Saturday 28 November')
      return app
    }

    it('"Delete" ends as usual, and that day is not copied again', async () => {
      const app = await openAndLose()
      await press('me.weights.confirm')
      expect(screen.queryByTestId('me.weights.delete')).toBeNull()
      expect(screen.getByTestId('home.toast.healthNumbers')).toHaveTextContent(/Weight deleted\.$/)
      await deleteRow(0)
      await readAgain(app, two)
      expect(await saved(app)).toEqual([])
      expect(screen.getByTestId('me.weights.empty')).toBeOnTheScreen()
    })

    it('"Keep it": its row is gone, so the title gets the focus', async () => {
      const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
      await openAndLose()
      const { onDismiss } = screen.getByTestId('me.weights.delete').parent?.parent?.props ?? {}
      await press('me.weights.keep')
      await act(async () => void onDismiss?.())
      expect(focus.mock.calls.at(-1)?.[0]).toBe('Weight')
    })
  })

  it('deleted on another phone while its window is open: "Delete" ends as usual here too', async () => {
    const app = await start({ url, healthWeights: [['2026-12-01', 72.4]] })
    await press('me.weights.row0.delete')
    expect(await app.healthWeights.deleteWeight('2026-12-01', { updatedAt: '2026-12-02T10:00:00.000Z' })).toBe(true)
    await press('me.weights.confirm')
    expect(screen.queryByTestId('me.weights.delete')).toBeNull()
    expect(screen.getByTestId('home.toast.healthNumbers')).toHaveTextContent(/Weight deleted\.$/)
    expect(screen.getByTestId('me.weights.empty')).toBeOnTheScreen()
  })

  it('older than 90 days: "—" in Profile, and still in the list with its text', async () => {
    await start({ healthWeights: [['2026-08-20', 72.4]] })
    expect(rowLabel('weight')).toMatch(/not added yet$/)
    await press('me.profile.weight')
    expect(rowTexts()).toEqual([['72.4 kg', expect.stringMatching(/^Thursday 20 August$/), 'Delete', note]])
  })

  describe('"From your answers" on the Body page', () => {
    it.each([
      ['is left out while it is the weight that counts', typed, [['2026-12-01', 72.4]], false],
      ['also with a waist', [['waist', '2026-11-28', 90]], [['2026-12-01', 72.4]], false],
      ['is there with a newer typed weight', [['weight', '2026-12-02', 73]], [['2026-12-01', 72.4]], true],
      ['and with only a waist once that weight is too old', [['waist', '2026-11-28', 90]], [['2026-08-20', 72.4]], true],
    ] as [string, Measure[], [string, number][], boolean][])('%s', async (_name, measures, healthWeights, isThere) => {
      const app = await start({ url: '/area/body', measures, healthWeights })
      expect(app.body()?.measured).toBe(true)
      expect(screen.getByTestId('area.detail.points')).toBeOnTheScreen()
      if (isThere) expect(screen.getByTestId('area.detail.source')).toHaveTextContent('From your answers')
      else expect(screen.queryByTestId('area.detail.source')).toBeNull()
      expect(screen.queryByText(/Apple Health/)).toBeNull()
    })
  })
})

it('waists: the same screen with its own words', async () => {
  const said = jest.spyOn(AccessibilityInfo, 'announceForAccessibility')
  const app = await start({ measures: [['waist', '2026-11-28', 90]], profile: { weightKg: 73 } })
  await press('me.profile.waist')
  expect(app.path()).toBe('/profile/waists')
  expect(listed('me.waists')).toEqual(['90 cm | Saturday 28 November'])
  await press('me.waists.row0.delete')
  expect(within(screen.getByTestId('me.waists.delete')).getByText('Delete this waist measurement?')).toBeOnTheScreen()
  await press('me.waists.confirm')
  expect(said).toHaveBeenCalledWith('Waist measurement deleted.')
  expect(await app.live('waist')).toEqual([])
  expect((await app.storedAnswers()).profile.weightKg).toBe(73)
  await press('me.waists.add')
  expect(app.path()).toBe('/add/waist')
})

it('a waist older than 400 days: Body says when it was added, and Profile still lists it', async () => {
  await start({ measures: [['waist', '2025-08-01', 90], ['weight', '2026-11-28', 72]], url: '/area/body' })
  expect(screen.getByTestId('area.detail.part.waistToHeight')).toHaveTextContent(/Last added August 2025\. You can add a new one\./)
  await act(async () => router.push('/profile/waists'))
  await settle()
  expect(listed('me.waists')).toEqual([expect.stringMatching(/^90 cm \| Friday,? 1 August 2025$/)])
})

describe('Alcohol', () => {
  it('the saved answer is ticked; a tap saves the other one and closes', async () => {
    const app = await start({ onboarding: { alcohol: 'yes' } })
    await press('me.profile.alcohol')
    expect(app.path()).toBe('/profile/alcohol')
    expect(screen.getByTestId('me.alcohol.answer.yes')).toBeSelected()
    expect(screen.queryByTestId('me.alcohol.caution', { includeHiddenElements: true })).toBeNull()
    await press('me.alcohol.answer.noOrRarely')
    expect(app.path()).toBe('/profile')
    expect(rowLabel('alcohol')).toBe('Alcohol, No or rarely')
    expect((await app.storedAnswers()).alcohol).toBe('noOrRarely')
  })

  it('test 10: drinks on 6 of 7 days: the note is there before the tap, heard with the question, and full points do not come at once', async () => {
    const app = await start({ onboarding: { alcohol: 'yes' }, drinkDays: 6, url: '/profile/alcohol' })
    const note = app.i18n.t('focusDetail.alcoholCaution')
    expect(screen.getByTestId('me.alcohol.caution', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByTestId('me.alcohol.title').props.accessibilityLabel).toMatch(new RegExp(`${note.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`))
    const alcohol = () => (app.seen.score?.status === 'ready' ? app.seen.score.result.pillars.find(({ id }) => id === 'alcohol') : undefined)
    const before = alcohol()?.fraction
    await press('me.alcohol.answer.noOrRarely')
    expect(rowLabel('alcohol')).toBe('Alcohol, No or rarely')
    expect(alcohol()?.fraction).toBe(before)
  })

  it('5 days: no note', async () => {
    await start({ onboarding: { alcohol: 'yes' }, drinkDays: 5, url: '/profile/alcohol' })
    expect(screen.getByTestId('me.alcohol.answer.yes')).toBeOnTheScreen()
    expect(screen.queryByTestId('me.alcohol.caution', { includeHiddenElements: true })).toBeNull()
  })

  // RF-219. In this direction only: from "Yes" with drinks logged, the points come from the drinks either way.
  it.each([
    ['before the copy to the account (no alcohol row)', false],
    ['after the copy to the account (an alcohol row)', true],
  ])('"No or rarely" changed to "Yes", then a restart, %s: yesterday keeps its score', async (_name, isCopied) => {
    const today = '2026-12-02'
    const yesterday = addDays(today, -1)
    const granted = { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] } as const
    const restartable = { storesScores: true, services: { healthAdapter: createFakeHealthAdapter('android', granted) } }
    const open = async (app: Awaited<ReturnType<typeof setUpAreasToAdd>>, url: string) => {
      const view = await renderRouter(
        { _layout: () => <app.Providers><Stack screenOptions={{ headerShown: false }} /></app.Providers>, 'profile/index': ProfileRoute, 'profile/alcohol': AlcoholRoute },
        { initialUrl: url },
      )
      for (let tick = 0; tick < 5; tick += 1) await settle()
      return view
    }
    const app = await setUpAreasToAdd({
      ...restartable,
      onboarding: {
        alcohol: 'noOrRarely',
        profile: { ...known, weightKg: 73 },
        tobacco: { ...emptyAnswers.tobacco, status: 'never' },
        baseline: { ...emptyAnswers.baseline, closePeople: '3-5' },
        healthConnection: 'connected',
      },
      // 7 areas with Alcohol, so there is still a number (6) without it.
      seed: async (db) => {
        for (let back = 0; back < 12; back += 1) {
          await createCheckInRepository(db).saveAnswers(addDays(today, -back), { mood: 4, goodGroups: ['vegetables', 'fruit'], limitAnswer: false }, { updatedAt: 't', newId: newTestId })
        }
        if (isCopied) await createSetupAnswersRepository(db).settleSetupAnswers({ updatedAt: '2026-11-20T10:00:00.000Z', newId: newTestId })
        // The profile is as old as the setup, so nothing but the alcohol answer can keep Alcohol on yesterday.
        await db.run("UPDATE profile SET updated_at = '2026-11-20T10:00:00.000Z'")
        // The app was open yesterday: only a day with a row is scored again (RF-223). The first start adds Alcohol.
        await createScoreSnapshotRepository(db).saveScoreSnapshot(
          yesterday,
          { score: 50, measuredCount: 6, configVersion: currentScoringConfig.version, pillarFractions: { activity: 0.5, food: 0.5, mood: 0.5, body: 0.5, familyFriends: 0.5, smokeFree: 0.5 } },
          { updatedAt: '2026-12-01T12:00:00.000Z', newId: newTestId },
        )
      },
    })
    const alcoholRow = async () => (await createSetupAnswersRepository(app.db).load()).alcohol
    const scoreOf = async (day: string) => (await createScoreSnapshotRepository(app.db).listScoreSnapshots(day, day))[0]

    const first = await open(app, '/profile/alcohol')
    expect(await alcoholRow()).toBe(isCopied ? 'noOrRarely' : undefined)
    const before = await scoreOf(yesterday)
    expect(before?.pillarFractions.alcohol).toBe(1)
    expect((await scoreOf(today))?.pillarFractions.alcohol).toBe(1)
    await press('me.alcohol.answer.yes')
    expect(await alcoholRow()).toBe(isCopied ? 'yes' : undefined)
    await first.unmount()

    await open(await setUpAreasToAdd({ ...restartable, restartOn: app.db }), '/profile')
    expect(rowLabel('alcohol')).toBe('Alcohol, Yes')
    const after = await scoreOf(yesterday)
    expect(after?.score).toBe(before?.score)
    expect(after?.pillarFractions).toEqual(before?.pillarFractions)
    const todayAfter = await scoreOf(today)
    expect(todayAfter?.pillarFractions).toHaveProperty('smokeFree')
    expect(todayAfter?.pillarFractions).not.toHaveProperty('alcohol')
  })

  it('not saved: the screen stays and says so', async () => {
    const app = await start({ onboarding: { alcohol: 'yes' }, url: '/profile/alcohol' })
    const write = jest.spyOn(app.db, 'transaction').mockRejectedValue(new Error('disk'))
    await press('me.alcohol.answer.noOrRarely')
    write.mockRestore()
    expect(screen.getByTestId('me.alcohol.message')).toBeOnTheScreen()
    expect(app.path()).toBe('/profile/alcohol')
    expect((await app.storedAnswers()).alcohol).toBe('yes')
  })
})

describe('the lines for weight and waist on the Body page (RF-296)', () => {
  const both: Measure[] = [['weight', '2026-11-28', 72.4], ['waist', '2026-11-15', 90]]
  const openBody = (setup: Setup = {}) => start({ url: '/area/body', ...setup })
  // Joined text on the screen without the no-break characters, and the whole label a screen reader hears.
  const plain = (text: string) => text.replace(/[\u00A0\u202F]/g, ' ').replace(/\u2060/g, '')
  const line = (part: 'bmi' | 'waistToHeight') => plain(String(screen.getByTestId(`area.detail.part.${part}`).props.accessibilityLabel))
  const waistHelp = 'Waist. Measured around your middle, level with your belly button'

  it('typed: the number and when it was added, on screen and for a screen reader', async () => {
    await openBody({ measures: both })
    expect(line('bmi')).toBe('Weight and height. 72.4 kg · added 28 November')
    expect(line('waistToHeight')).toBe(`${waistHelp}. 90 cm · added 15 November`)
    expect(screen.getByTestId('area.detail.part.bmi')).toHaveTextContent(/72\.4.kg · added 28 November$/)
    expect(screen.getByTestId('area.detail.part.waistToHeight')).toHaveTextContent(/90.cm · added 15 November$/)
  })

  it('in the units in use', async () => {
    await openBody({ region: 'US', measures: [['weight', '2026-11-28', 72.6], ['waist', '2026-11-15', 91.44]] })
    expect(line('bmi')).toBe('Weight and height. 160 lb · added 28 November')
    expect(line('waistToHeight')).toBe(`${waistHelp}. 36 in · added 15 November`)
  })

  it('a weight from the health app: its date, never "added"', async () => {
    await openBody({ healthWeights: [['2026-12-01', 73.1]] })
    expect(line('bmi')).toBe('Weight and height. 73.1 kg · 1 December')
  })

  it('on one day the typed weight counts, as in Profile', async () => {
    await openBody({ measures: [['weight', '2026-12-01', 72]], healthWeights: [['2026-12-01', 73.1]] })
    expect(line('bmi')).toBe('Weight and height. 72 kg · added 1 December')
  })

  it('the weight from setup', async () => {
    await openBody({ profile: { weightKg: 75 } })
    expect(line('bmi')).toBe('Weight and height. 75 kg · From setup')
  })

  it.each([
    ['typed', { measures: both }, 'Added 28 November'],
    ['from the health app', { healthWeights: [['2026-12-01', 73.1]] }, '1 December'],
    ['from setup', { profile: { weightKg: 75 } }, 'From setup'],
  ] as [string, Setup, string][])('numbers hidden, %s: no number, also not for a screen reader', async (_name, setup, shown) => {
    await openBody({ ...setup, profile: { ...setup.profile, hideWeight: true } })
    expect(line('bmi')).toBe(`Weight and height. ${shown}`)
    if (setup.measures) expect(line('waistToHeight')).toBe(`${waistHelp}. Added 15 November`)
    for (const row of ['bmi', 'waistToHeight'] as const) expect(line(row)).not.toMatch(/\d (kg|cm)/)
  })

  it('a weight older than 90 days has no number, and a waist that counts keeps its line', async () => {
    await openBody({ measures: [['weight', '2026-08-20', 72.4], ['waist', '2026-11-15', 90]] })
    expect(line('bmi')).toBe('Weight and height. Last added August 2026. You can add a new one.')
    expect(line('waistToHeight')).toBe(`${waistHelp}. 90 cm · added 15 November`)
  })

  it('a low weight has the same line as any other', async () => {
    await openBody({ measures: [['weight', '2026-11-28', 50]] })
    expect(line('bmi')).toBe('Weight and height. 50 kg · added 28 November')
  })

  it.each([
    ['az', '72,4 kq · əlavə olunub: 28 noyabr', '73,1 kq · 1 dekabr', '75 kq · Başlanğıcda əlavə olunub'],
    ['ja', '72.4 kg・11月28日に追加', '73.1 kg・12月1日', '75 kg・はじめの設定で入力'],
  ] as const)('%s: typed, from the health app, from setup', async (language, typedLine, healthLine, setupLine) => {
    await openBody({ language, measures: [['weight', '2026-11-28', 72.4]] })
    expect(line('bmi')).toContain(typedLine)
    await screen.unmount()
    await openBody({ language, healthWeights: [['2026-12-01', 73.1]] })
    expect(line('bmi')).toContain(healthLine)
    await screen.unmount()
    await openBody({ language, profile: { weightKg: 75 } })
    expect(line('bmi')).toContain(setupLine)
  })

  it('at 200% text the line wraps and is never cut off', async () => {
    mockFontScale = 2
    await openBody({ measures: both })
    for (const text of screen.getAllByText(/ · added /)) expect(text.props.numberOfLines).toBeUndefined()
  })
})
