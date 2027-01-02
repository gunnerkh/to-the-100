import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import { Stack } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import type { ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { StyleSheet } from 'react-native'
import ExtrasRoute from './app/extras'
import { addDays } from './checkInAnswers'
import { checkInRecord, setUpCheckIn, type CheckInSetup } from './checkInTestHarness'
import { CheckInProvider, CheckInSheet, ExtraBadges, HomeScreen } from './components'
import { extraOptions, minTapTarget } from './consts'
import { createMemoryExtras } from './extrasTestHarness'
import { useExtrasEveryDay } from './hooks'
import { joinCharacters } from './japaneseBreaks'
import { emptyBaseline, emptyTobacco } from './onboardingAnswers'
import { extrasEveryDayKey } from './sync'

// Extras: the badges, the setting and Adventures (docs/design/home-and-pillars.md). The checks of the spec are numbered.

let mockScreen = { fontScale: 1, width: 360 }
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: mockScreen.width, height: 800, scale: 3, fontScale: mockScreen.fontScale }),
}))

let mockExtras = createMemoryExtras()
jest.mock('./extras', () => ({
  get appExtrasEveryDay() {
    return mockExtras.setting
  },
}))

beforeEach(() => {
  mockScreen = { fontScale: 1, width: 360 }
  mockExtras = createMemoryExtras()
})

// Monday 30 November 2026.
const today = '2026-11-30'
const sunday = new Date(2026, 10, 29, 15, 0)
const wednesday = new Date(2026, 10, 25, 15, 0)

const onboarding: CheckInSetup['onboarding'] = {
  tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false },
  alcohol: 'noOrRarely',
  profile: { birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: false },
  baseline: { ...emptyBaseline, closePeople: '3-5' },
}
// Six areas, so there is a number.
const scoredDays = (extras: Record<string, string[]> = {}) =>
  Array.from({ length: 10 }, (_, index) => addDays(today, -index)).map((day) =>
    checkInRecord(day, {
      extras: extras[day] ?? null,
      ...(day > addDays(today, -4)
        ? { sleepStart: new Date(`${addDays(day, -1)}T23:00:00`).toISOString(), sleepEnd: new Date(`${day}T07:00:00`).toISOString(), goodGroups: ['vegetables', 'fruit', 'fishSeafood'], limitAnswer: false }
        : null),
    }),
  )

// The app's order: the setting goes to the check-in from the layout.
const WithSetting = ({ store, children }: { store: ReturnType<typeof setUpCheckIn>['store']; children: ReactNode }) => {
  const extrasTurnedOn = useExtrasEveryDay(mockExtras.setting)
  return (
    <CheckInProvider openStore={async () => store} settings={{ quitDate: null, extrasTurnedOn }}>
      {children}
    </CheckInProvider>
  )
}

const renderHome = async (setup: CheckInSetup = {}, { withSheet = false } = {}) => {
  const { Providers, store } = setUpCheckIn({ onboarding, records: scoredDays(), ...setup })
  await render(
    <Providers>
      <WithSetting store={store}>
        <HomeScreen onOpen={jest.fn()} />
        {withSheet ? <CheckInSheet onClose={jest.fn()} onFinished={jest.fn()} onNeedHelp={jest.fn()} /> : null}
      </WithSetting>
    </Providers>,
  )
  await screen.findByTestId('home.today')
  return { store }
}
const badge = (id: string) => screen.getByTestId(`home.extras.${id}`)
const scoreNow = () => screen.getByTestId('home.score.number', { includeHiddenElements: true }).props.children as number
const textOf = (testID: string) => within(screen.getByTestId(testID)).getAllByText(/./).map((node) => [node.props.children].flat().join('')).join('|')

describe('the badges on Home', () => {
  it('checks 1 and 7: no tick, no card; a tick makes a badge with "1 day", without the score or the questions; taken back, no card', async () => {
    mockExtras = createMemoryExtras({ [extrasEveryDayKey]: 'on' })
    const { store } = await renderHome({}, { withSheet: true })
    const before = [scoreNow(), textOf('home.today')]
    expect(screen.queryByTestId('home.extras')).toBeNull()
    expect(screen.queryByText('Extras in the last 7 days')).toBeNull()

    await fireEvent.press(screen.getByTestId('checkIn.extras.option.adventure'))
    await waitFor(() => expect(badge('adventure')).toHaveTextContent(/A small adventure1\sday$/))
    expect(badge('adventure').props.accessibilityLabel).toMatch(/^A small adventure, 1\sday$/)
    expect(store.records.find(({ day }) => day === today)?.extras).toEqual(['adventure'])
    expect([scoreNow(), textOf('home.today')]).toEqual(before)

    await fireEvent.press(screen.getByTestId('checkIn.extras.option.adventure'))
    await waitFor(() => expect(screen.queryByTestId('home.extras')).toBeNull())
  })

  it('check 2: one Extra on three days is "3 days", and the score is the same as without', async () => {
    await renderHome()
    const without = scoreNow()
    await screen.unmount()
    await renderHome({ records: scoredDays({ [today]: ['waterGoal'], '2026-11-28': ['waterGoal'], '2026-11-26': ['waterGoal'] }) })
    expect(badge('waterGoal')).toHaveTextContent(/3\sdays$/)
    expect(scoreNow()).toBe(without)
  })

  it('check 3: today and the 6 days before count, the 7th day before does not', async () => {
    await renderHome({ records: scoredDays({ '2026-11-24': ['sauna'], '2026-11-23': ['sauna', 'hobby'] }) })
    expect(badge('sauna')).toHaveTextContent(/1\sday$/)
    expect(screen.queryByTestId('home.extras.hobby')).toBeNull()
  })

  it('is hidden with the areas when the score is off', async () => {
    await renderHome({ consent: false, records: scoredDays({ [today]: ['sauna'] }) })
    expect(screen.queryByTestId('home.extras')).toBeNull()
  })

  it('is no button, and says nothing about points, streaks or a number out of 7', async () => {
    await renderHome({ records: scoredDays({ [today]: ['sauna'] }) })
    expect(within(screen.getByTestId('home.extras')).queryAllByRole('button')).toEqual([])
    expect(textOf('home.extras')).not.toMatch(/point|streak|level|new|of 7|miss/i)
  })
})

describe('the look of the card', () => {
  const all = extraOptions.map(({ value }, index) => ({ extra: value, days: index + 1 }))
  const show = async (language = 'en') => {
    await render(
      <I18nextProvider i18n={createI18n({ language: language as 'en' })}>
        <ExtraBadges badges={all} title="Title" testID="home.extras" />
      </I18nextProvider>,
    )
    return screen.getAllByTestId('home.extras.row').map((row) => within(row).getAllByTestId(/^home\.extras\.(?!row)/).map((node) => (node.props.testID as string).split('.').at(-1)))
  }
  const ids = extraOptions.map(({ id }) => id)

  it.each([360, 390])('check 8: all seven stand 3, 3 and 1 at 100%% on %s wide, in the order of the check-in', async (width) => {
    mockScreen.width = width
    expect(await show()).toEqual([ids.slice(0, 3), ids.slice(3, 6), ids.slice(6)])
    expect(ids.at(-1)).toBe('adventure')
  })

  it.each([
    [360, 1.3],
    [360, 1.5],
    [360, 2],
    [390, 1.5],
    [390, 2],
  ])('check 8: on %s wide at %s they stand one under the other', async (width, fontScale) => {
    mockScreen = { width, fontScale }
    expect(await show()).toEqual(ids.map((id) => [id]))
  })

  it('each badge is one stop with its name and days; the drawing is hidden from it', async () => {
    await show()
    for (const { id } of extraOptions) {
      const stop = screen.getByTestId(`home.extras.${id}`)
      expect(stop.props.accessible).toBe(true)
      expect(stop.props.accessibilityLabel).toMatch(/^.+, \d\sdays?$/)
    }
  })

  it('Japanese: a name breaks between its words only', async () => {
    await show('ja')
    const t = createI18n({ language: 'ja' }).t
    const words = [['水分補給'], ['日焼け止め'], ['外で', '過ごす', '時間'], ['サウナ・', '温泉'], ['心を', '落ち着ける', '時間'], ['趣味の', '時間'], ['小さな', '冒険']]
    extraOptions.forEach(({ id, labelKey }, index) => {
      expect(words[index]!.join('')).toBe(t(labelKey))
      const drawn = words[index]!.map(joinCharacters).join('')
      expect(within(screen.getByTestId(`home.extras.${id}`)).getByText(drawn, { normalizer: (text) => text })).toBeOnTheScreen()
    })
  })
})

describe('the row in the check-in', () => {
  const openSheet = async (now: Date) => {
    await renderHome({ now, records: [] }, { withSheet: true })
    return textOf('home.today')
  }

  it('checks 4 and 5: on a Wednesday only while the setting is on, on Sunday always; the question count never changes', async () => {
    const off = await openSheet(wednesday)
    expect(screen.queryByTestId('checkIn.extras')).toBeNull()
    await act(async () => mockExtras.setting.turn(true))
    expect(screen.getByTestId('checkIn.extras')).toBeOnTheScreen()
    expect(textOf('home.today')).toBe(off)
    await act(async () => mockExtras.setting.turn(false))
    expect(screen.queryByTestId('checkIn.extras')).toBeNull()
    await screen.unmount()

    const sundayOff = await openSheet(sunday)
    expect(screen.getByTestId('checkIn.extras')).toBeOnTheScreen()
    await act(async () => mockExtras.setting.turn(true))
    expect(screen.getByTestId('checkIn.extras')).toBeOnTheScreen()
    expect(textOf('home.today')).toBe(sundayOff)
  })

  it('checks 7 and 9: seven chips, "A small adventure" last, each at least 48 high at 200%, and no text is cut', async () => {
    mockScreen.fontScale = 2
    await openSheet(sunday)
    const chips = screen.getAllByTestId(/^checkIn\.extras\.option\./)
    expect(chips).toHaveLength(7)
    expect(within(chips.at(-1)!).getByText('A small adventure')).toBeOnTheScreen()
    for (const chip of chips) {
      const style = StyleSheet.flatten(chip.props.style)
      expect(style.minHeight).toBeGreaterThanOrEqual(minTapTarget)
      expect([style.height, style.maxHeight]).toEqual([undefined, undefined])
      for (const text of within(chip).getAllByText(/./)) expect(text.props.numberOfLines).toBeUndefined()
    }
  })
})

describe('Me → Extras', () => {
  const settle = async () => {
    for (let round = 0; round < 5; round += 1) await act(async () => void (await jest.advanceTimersByTimeAsync(50)))
  }
  const open = async () => {
    const { Providers } = setUpCheckIn({ onboarding })
    const Layout = () => (
      <Providers>
        <Stack screenOptions={{ headerShown: false }} />
      </Providers>
    )
    await renderRouter({ _layout: Layout, index: () => null, me: () => null, extras: ExtrasRoute }, { initialUrl: '/extras' })
    await settle()
  }
  const toggle = () => screen.getByTestId('me.extras.everyDay')
  const turn = async (isOn: boolean) => {
    await fireEvent(toggle(), 'valueChange', isOn)
    await settle()
  }
  afterEach(() => jest.useRealTimers())

  it('has one switch, off at first, which saves at once; the two lines say what it does', async () => {
    await open()
    expect(screen.getByTestId('me.extras.title')).toHaveTextContent('Extras')
    expect(toggle().props.value).toBe(false)
    expect(screen.getByText('When this is off, you see them on Sundays.')).toBeOnTheScreen()
    expect(screen.getByText('Extras, like water or sunscreen, earn badges only. They never add or take away points.')).toBeOnTheScreen()

    await turn(true)
    expect([toggle().props.value, mockExtras.items.get(extrasEveryDayKey)]).toEqual([true, 'on'])
    await turn(false)
    expect([toggle().props.value, mockExtras.items.get(extrasEveryDayKey)]).toEqual([false, 'off'])
  })

  it('a failed save puts the switch back and says so; the next one that works takes the message away', async () => {
    await open()
    mockExtras.storage.isBroken = true
    await turn(true)
    expect(toggle().props.value).toBe(false)
    expect(within(screen.getByTestId('me.extras.saveError')).getByText("That wasn't saved. Try again.")).toBeOnTheScreen()
    mockExtras.storage.isBroken = false
    await turn(true)
    expect(toggle().props.value).toBe(true)
    expect(screen.queryByTestId('me.extras.saveError')).toBeNull()
  })

  it('opened by a link, Back goes to Me', async () => {
    await open()
    await fireEvent.press(screen.getByTestId('me.extras.back'))
    await settle()
    expect(screen).toHavePathname('/me')
  })
})
