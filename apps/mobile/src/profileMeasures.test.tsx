import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { createCheckInRepository, createScoreSnapshotRepository, createSetupAnswersRepository, type SqlDatabase } from '@tothe100/platform-storage'
import { router, Stack } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { AccessibilityInfo, Text } from 'react-native'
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
  drinkDays?: number
  url?: string
  region?: string
  consent?: boolean
  language?: 'en' | 'az' | 'ja'
}

const known = { ...emptyAnswers.profile, birthYear: 1965, sex: 'male', heightCm: 175, wheelchair: false } as const

const insert = (db: SqlDatabase, [kind, day, value]: Measure) =>
  db.run('INSERT INTO periodic_answers (id, answer_type, answered_on, value, updated_at) VALUES (?, ?, ?, ?, ?)', [newTestId(), kind, day, value, `${day}T10:00:00.000Z`])

const start = async ({ profile = {}, onboarding = {}, measures = [], drinkDays = 0, url = '/profile', region = 'GB', consent, language }: Setup = {}) => {
  const units = createMemoryUnits(region)
  const app = await setUpAreasToAdd({
    onboarding: { ...onboarding, profile: { ...known, ...profile } },
    consent,
    language,
    services: { units: units.setting },
    seed: async (db) => {
      for (const measure of measures) await insert(db, measure)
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
