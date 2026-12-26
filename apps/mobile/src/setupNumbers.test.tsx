import { router } from 'expo-router'
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library'
import { AccessibilityInfo, AppState, type AppStateStatus } from 'react-native'
import { emptyAnswers, parseAnswers, serializeAnswers, type ProfileAnswers } from './onboardingAnswers'
import { createFakeServices, createMemoryRepository, createRouteMap, storeMemoryHealthDecision } from './onboardingTestHarness'
import { createMemoryUnits } from './unitTestHarness'

// Birth year, height and weight in setup (docs/design/profile.md 5.1, tests 1, 4 and 11a-11c). Now is 29 November 2026.

const start = async ({ region = 'GB', profile = {} }: { region?: string; profile?: Partial<ProfileAnswers> } = {}) => {
  const repository = createMemoryRepository({
    currentStep: 'profile',
    answers: serializeAnswers({ ...emptyAnswers, profile: { ...emptyAnswers.profile, ...profile } }),
    completedAt: null,
    updatedAt: 't0',
  })
  storeMemoryHealthDecision(repository)
  const units = createMemoryUnits(region)
  // The region stays GB for the health agreement; only the units are of the other region.
  await renderRouter(createRouteMap(repository, createFakeServices({ units: units.setting })), { initialUrl: '/onboarding/profile' })
  await screen.findByTestId('onboarding.profile')
  const saved = () => {
    const { birthYear, heightCm, weightKg } = parseAnswers(repository.state?.answers ?? '').profile
    return { birthYear, heightCm, weightKg }
  }
  return { repository, units, saved }
}

const field = (name: string) => screen.getByTestId(`onboarding.profile.${name}`)
const type = (name: string, text: string) => fireEvent.changeText(field(`${name}.field`), text)
const leave = (name: string) => fireEvent(field(`${name}.field`), 'blur')
const press = (testID: string) => fireEvent.press(screen.getByTestId(testID))
const looksRight = () => press('onboarding.profile.continue')
const line = (name: string) => screen.queryByTestId(`onboarding.profile.${name}.error`)
const nothing = { birthYear: null, heightCm: null, weightKg: null }

let announced: jest.SpyInstance
beforeEach(() => {
  announced = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockClear().mockImplementation(() => undefined)
})
afterEach(() => jest.restoreAllMocks())

describe('leaving a field', () => {
  it('saves a number that needs no question, and an emptied field as empty; typing alone saves nothing', async () => {
    const app = await start()
    await type('weight', '72')
    expect(app.saved()).toEqual(nothing)
    await leave('weight')
    await waitFor(() => expect(app.saved().weightKg).toBe(72))
    await type('weight', '')
    await leave('weight')
    await waitFor(() => expect(app.saved().weightKg).toBeNull())
  })

  it.each(['onboarding.profile.wheelchair.no', 'onboarding.profile.sex.female', 'onboarding.profile.hideWeight.switch'])('is not needed: a tap on %s saves what is typed', async (testID) => {
    const app = await start()
    await type('weight', '72')
    if (testID.endsWith('.switch')) await fireEvent(screen.getByTestId(testID), 'valueChange', true)
    else await press(testID)
    await waitFor(() => expect(app.saved().weightKg).toBe(72))
  })

  it('is not needed: going out of the app saves what is typed, and keeps an open number open', async () => {
    const listeners: ((state: AppStateStatus) => void)[] = []
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
      listeners.push(listener as (state: AppStateStatus) => void)
      return { remove: () => void listeners.splice(listeners.indexOf(listener as (state: AppStateStatus) => void), 1) }
    })
    const app = await start()
    await type('height', '400')
    await type('weight', '72')
    await act(async () => [...listeners].forEach((listener) => listener('background')))
    await waitFor(() => expect(app.saved()).toEqual({ ...nothing, weightKg: 72 }))
    expect(line('height')).toBeNull()
    expect(field('height.field').props.value).toBe('400')
  })

  it('with a number that is refused or asked about shows nothing, and the earlier one stays saved', async () => {
    const app = await start({ profile: { heightCm: 170 } })
    await type('height', '400')
    await leave('height')
    await type('weight', '250')
    await leave('weight')
    expect(line('height')).toBeNull()
    expect(screen.queryByTestId('valueCheck.window')).toBeNull()
    expect(app.saved()).toEqual({ ...nothing, heightCm: 170 })
  })
})

describe('"Looks right"', () => {
  it('11a: the refused height alone, then the age, then the height question, then the next page', async () => {
    const app = await start()
    await type('birthYear', '2008')
    await type('height', '400')
    await looksRight()
    expect(line('height')).toBeOnTheScreen()
    expect(screen.queryByTestId('ageCheck.window')).toBeNull()

    await type('height', '240')
    expect(line('height')).toBeNull()
    await looksRight()
    expect(screen.getByTestId('ageCheck.window')).toBeOnTheScreen()
    await press('ageCheck.window.yes')
    expect(await screen.findByTestId('valueCheck.window')).toHaveTextContent(/240.cm/)
    await press('valueCheck.window.confirm')
    await screen.findByTestId('onboarding.tobacco')
    expect(app.saved()).toEqual({ birthYear: 2008, heightCm: 240, weightKg: null })
  })

  it('shows every refused line at once, and reads only the first aloud', async () => {
    await start()
    await type('birthYear', '2015')
    await type('height', '5')
    await type('weight', '900')
    await looksRight()
    for (const name of ['birthYear', 'height', 'weight']) expect(line(name)).toBeOnTheScreen()
    expect(announced.mock.calls).toEqual([['Hale is for people aged 18 and over.']])
  })

  it('test 4: "No" to the age keeps the year in the field and saves nothing; the next try asks again', async () => {
    const app = await start()
    await type('birthYear', '2008')
    await looksRight()
    await press('ageCheck.window.no')
    expect(line('birthYear')).toBeOnTheScreen()
    expect(field('birthYear.field').props.value).toBe('2008')
    expect(app.saved()).toEqual(nothing)
    await looksRight()
    expect(screen.getByTestId('ageCheck.window')).toBeOnTheScreen()
  })

  it('11c: "Change it", another number, then no question', async () => {
    const app = await start()
    await type('weight', '250')
    await looksRight()
    await press('valueCheck.window.change')
    expect(field('weight.field').props.value).toBe('250')
    expect(app.saved()).toEqual(nothing)
    await type('weight', '72')
    await looksRight()
    await screen.findByTestId('onboarding.tobacco')
    expect(app.saved().weightKg).toBe(72)
  })

  it('a confirmed number is not asked about again while another one is changed', async () => {
    const app = await start()
    await type('height', '240')
    await type('weight', '250')
    await looksRight()
    await press('valueCheck.window.confirm')
    await waitFor(() => expect(screen.getByTestId('valueCheck.window')).toHaveTextContent(/250.kg/))
    await press('valueCheck.window.change')
    await waitFor(() => expect(app.saved().heightCm).toBe(240))
    await type('weight', '72')
    await looksRight()
    await screen.findByTestId('onboarding.tobacco')
    expect(app.saved()).toEqual({ birthYear: null, heightCm: 240, weightKg: 72 })
  })

  it('with everything empty goes on', async () => {
    const app = await start()
    await looksRight()
    await screen.findByTestId('onboarding.tobacco')
    expect(app.saved()).toEqual(nothing)
  })
})

describe('leaving the page', () => {
  it('Back keeps a good number that is still being typed, and drops an open one', async () => {
    const app = await start()
    await type('height', '168')
    await type('weight', '250')
    await act(async () => router.replace('/onboarding/consent'))
    await waitFor(() => expect(app.saved()).toEqual({ ...nothing, heightCm: 168 }))
  })

  it('Skip saves nothing of what is typed', async () => {
    const app = await start()
    await type('weight', '72')
    await press('onboarding.profile.skip')
    await screen.findByTestId('onboarding.tobacco')
    expect(app.saved()).toEqual(nothing)
  })
})

describe('units', () => {
  it('feet and inches: going from one box to the other saves nothing, leaving both does', async () => {
    const app = await start({ region: 'US' })
    expect(field('height.field').props.accessibilityLabel).toMatch(/, feet$/)
    expect(field('height.field.inches').props.accessibilityLabel).toMatch(/, inches$/)
    await fireEvent(field('height.field'), 'focus')
    await type('height', '5')
    await fireEvent(field('height.field'), 'blur')
    await fireEvent(field('height.field.inches'), 'focus')
    await act(async () => jest.advanceTimersByTime(40))
    expect(app.saved()).toEqual(nothing)
    await fireEvent.changeText(field('height.field.inches'), '5')
    await fireEvent(field('height.field.inches'), 'blur')
    await waitFor(() => expect(app.saved().heightCm).toBe(165.1))
  })

  it('test 7d: a typed height is shown in the other unit and stays the height it was', async () => {
    const app = await start()
    await type('height', '164')
    await press('area.add.unit.ftIn')
    await waitFor(() => expect(field('height.field').props.value).toBe('5'))
    expect(field('height.field.inches').props.value).toBe('5')
    await press('area.add.unit.cm')
    await waitFor(() => expect(field('height.field').props.value).toBe('164'))
    await press('area.add.unit.ftIn')
    await waitFor(() => expect(field('height.field').props.value).toBe('5'))
    await leave('height')
    await looksRight()
    await screen.findByTestId('onboarding.tobacco')
    expect(app.saved().heightCm).toBe(164)
  })

  it('test 7d: 5 typed in cm becomes 5 ft, and typing again after a change counts in the new unit', async () => {
    const app = await start()
    await type('height', '5')
    await press('area.add.unit.ftIn')
    await waitFor(() => expect(app.saved().heightCm).toBe(152.4))
    expect(field('height.field').props.value).toBe('5')
    expect(field('height.field.inches').props.value).toBe('')
    await fireEvent.changeText(field('height.field.inches'), '6')
    await leave('height')
    await waitFor(() => expect(app.saved().heightCm).toBe(167.6))
  })

  it('asks about a typed height in the unit on the screen, and saves the height that was typed', async () => {
    const app = await start()
    await type('height', '240')
    await press('area.add.unit.ftIn')
    await waitFor(() => expect(field('height.field').props.value).toBe('7'))
    await looksRight()
    expect(screen.getByTestId('valueCheck.window')).toHaveTextContent(/7.ft.10.in/)
    await press('valueCheck.window.confirm')
    await screen.findByTestId('onboarding.tobacco')
    expect(app.saved().heightCm).toBe(240)
  })

  it('a typed number stays when the unit changes, and is saved in the new one; an untouched one is converted', async () => {
    const app = await start({ profile: { heightCm: 165 } })
    await type('weight', '159')
    await leave('weight')
    await waitFor(() => expect(app.saved().weightKg).toBe(159))
    await press('area.add.unit.lb')
    await waitFor(() => expect(app.saved().weightKg).toBe(72.1))
    expect(field('weight.field').props.value).toBe('159')

    await press('area.add.unit.ftIn')
    await waitFor(() => expect(field('height.field').props.value).toBe('5'))
    expect(field('height.field.inches').props.value).toBe('5')
    expect(app.saved().heightCm).toBe(165)
  })
})

it('with the weight hidden: dots, "Saved", and no number in the window', async () => {
  const app = await start({ profile: { hideWeight: true } })
  await type('weight', '72')
  expect(field('weight.field').props.secureTextEntry).toBe(true)
  expect(screen.queryByTestId('onboarding.profile.weight.saved')).toBeNull()
  await leave('weight')
  await waitFor(() => expect(app.saved().weightKg).toBe(72))
  expect(screen.getByTestId('onboarding.profile.weight.saved')).toBeOnTheScreen()
  await type('weight', '250')
  expect(screen.queryByTestId('onboarding.profile.weight.saved')).toBeNull()
  await looksRight()
  expect(screen.getByTestId('valueCheck.window')).not.toHaveTextContent(/250/)
})
