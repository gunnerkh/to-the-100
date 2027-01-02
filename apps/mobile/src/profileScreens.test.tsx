import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import type * as React from 'react'
import { AccessibilityInfo, StyleSheet, type ViewStyle } from 'react-native'
import { setUpAreasToAdd } from './areasToAddTestHarness'
import { ProfileEntryScreen, ProfileScreen } from './components'
import { emptyAnswers, type ProfileAnswers } from './onboardingAnswers'
import type { ProfileField } from './profileFields'
import { createMemoryUnits } from './unitTestHarness'

// Me → Profile, the first card (docs/design/profile.md). Now is 2 December 2026.

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockFontScale }),
}))
jest.mock('expo-router', () => ({ ...jest.requireActual<object>('expo-router'), useFocusEffect: jest.requireActual<typeof React>('react').useEffect }))

beforeEach(() => {
  mockFontScale = 1
  jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => undefined)
})
afterEach(() => jest.restoreAllMocks())

const known = { birthYear: 1965, sex: 'female', heightCm: 165, wheelchair: false } as const
type Setup = { profile?: Partial<ProfileAnswers>; region?: string; consent?: boolean; language?: 'en' | 'az' | 'ja' }

const setUp = async ({ profile = {}, region = 'GB', consent, language }: Setup) => {
  const units = createMemoryUnits(region)
  const app = await setUpAreasToAdd({ onboarding: { profile: { ...emptyAnswers.profile, ...profile } }, consent, language, services: { units: units.setting } })
  return { ...app, units }
}

const showProfile = async (setup: Setup = {}) => {
  const app = await setUp(setup)
  const onOpen = jest.fn()
  const onBack = jest.fn()
  await render(
    <app.Providers>
      <ProfileScreen onBack={onBack} onOpen={onOpen} />
    </app.Providers>,
  )
  return { ...app, onOpen, onBack }
}

const press = (testID: string) => fireEvent.press(screen.getByTestId(testID))
const labelOf = (field: string) => screen.getByTestId(`me.profile.${field}`).props.accessibilityLabel.replace(/\u00A0/g, ' ')

describe('Profile', () => {
  it('shows every answer, read with its label', async () => {
    const app = await showProfile({ profile: known })
    await waitFor(() => expect(labelOf('birthYear')).toMatch(/, 1965$/))
    expect(labelOf('sex')).toMatch(/, Female$/)
    expect(labelOf('height')).toMatch(/, 165 cm$/)
    expect(labelOf('wheelchair')).toMatch(/, No$/)
    await act(() => app.units.setting.chooseLength('ftIn'))
    expect(labelOf('height')).toMatch(/, 5 ft 5 in$/)
    await press('me.profile.height')
    expect(app.onOpen).toHaveBeenCalledWith('height')
  })

  it('says "—" for an empty answer, and in words for the screen reader', async () => {
    await showProfile()
    await waitFor(() => expect(screen.getByTestId('me.profile.birthYear')).toHaveTextContent(/—/))
    expect(labelOf('birthYear')).not.toMatch(/—/)
  })

  it('test 11: without the health agreement there is no wheelchair row', async () => {
    await showProfile({ profile: known, consent: false })
    await waitFor(() => expect(labelOf('height')).toMatch(/165 cm$/))
    expect(screen.queryByTestId('me.profile.wheelchair')).toBeNull()
  })

  it('puts the value under its label when they do not fit, and from 150% text', async () => {
    await showProfile({ profile: known })
    const texts = () => screen.getByTestId('me.profile.sex.texts')
    const layout = (width: number) => ({ nativeEvent: { layout: { width, height: 20, x: 0, y: 0 } } })
    await fireEvent(texts(), 'layout', layout(200))
    await fireEvent(screen.getByTestId('me.profile.sex.measured', { includeHiddenElements: true }), 'layout', layout(150))
    expect(texts()).toHaveStyle({ flexDirection: 'row' })
    await fireEvent(screen.getByTestId('me.profile.sex.measured', { includeHiddenElements: true }), 'layout', layout(201))
    expect(texts()).not.toHaveStyle({ flexDirection: 'row' })
  })
})

const openEntry = async (field: ProfileField, setup: Setup = {}, answer = true) => {
  const app = await setUp(setup)
  const save = jest.fn(async () => answer)
  const onClose = jest.fn()
  await render(
    <app.Providers>
      <ProfileEntryScreen field={field} save={save} onOpenQuitPlan={jest.fn()} onClose={onClose} />
    </app.Providers>,
  )
  await screen.findByTestId(`profile.edit.${field}`)
  return { ...app, save, onClose }
}
const type = (field: ProfileField, text: string) => fireEvent.changeText(screen.getByTestId(`profile.edit.${field}.field`), text)
const isClosed = ({ onClose }: { onClose: jest.Mock }) => waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))

describe('one answer', () => {
  it('another field on the same page: no hook is skipped (RF-300)', async () => {
    const complained = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    const { Providers, save, onClose } = await openEntry('birthYear')
    try {
      await screen.rerender(
        <Providers>
          <ProfileEntryScreen field="wheelchair" save={save} onOpenQuitPlan={jest.fn()} onClose={onClose} />
        </Providers>,
      )
      await screen.findByTestId('profile.edit.wheelchair')
      const complaints = complained.mock.calls.map(([message]) => String(message))
      expect(complaints.filter((message) => message.includes('order of Hooks'))).toEqual([])
    } finally {
      complained.mockRestore()
    }
  })

  it('birth year: saved and closed', async () => {
    const app = await openEntry('birthYear')
    expect(screen.queryByTestId('profile.edit.birthYear.clear')).toBeNull()
    await type('birthYear', '1960')
    await press('profile.edit.birthYear.save')
    await isClosed(app)
    expect(app.save.mock.calls).toEqual([[{ birthYear: 1960 }]])
  })

  it('an empty field, a refused year and "No" to the age each have their line and save nothing', async () => {
    const app = await openEntry('birthYear')
    const line = () => screen.getByTestId('profile.edit.birthYear.error')
    await press('profile.edit.birthYear.save')
    expect(line()).toHaveTextContent(/Enter a number first\.$/)
    await type('birthYear', '2015')
    expect(screen.queryByTestId('profile.edit.birthYear.error')).toBeNull()
    await press('profile.edit.birthYear.save')
    expect(line()).toBeOnTheScreen()
    await type('birthYear', '2008')
    await press('profile.edit.birthYear.save')
    await press('ageCheck.window.no')
    expect(line()).toBeOnTheScreen()
    expect(screen.getByTestId('profile.edit.birthYear.field').props.value).toBe('2008')
    expect(app.save).not.toHaveBeenCalled()
    await press('profile.edit.birthYear.save')
    await press('ageCheck.window.yes')
    await isClosed(app)
    expect(app.save.mock.calls).toEqual([[{ birthYear: 2008 }]])
  })

  it('height: an unusual one is asked about, in the unit it was typed in', async () => {
    const app = await openEntry('height', { region: 'US' })
    await type('height', '7')
    await fireEvent.changeText(screen.getByTestId('profile.edit.height.field.inches'), '10')
    await press('profile.edit.height.save')
    expect(screen.getByTestId('valueCheck.window')).toHaveTextContent(/7.ft.10.in/)
    await press('valueCheck.window.change')
    expect(app.save).not.toHaveBeenCalled()
    await press('profile.edit.height.save')
    await press('valueCheck.window.confirm')
    await isClosed(app)
    expect(app.save.mock.calls).toEqual([[{ heightCm: 238.8 }]])
  })

  it('test 7d: a typed height is shown in the other unit and saved as it was typed; 5 in cm becomes 5 ft', async () => {
    const app = await openEntry('height')
    const boxes = () => ['', '.inches'].map((end) => screen.queryByTestId(`profile.edit.height.field${end}`)?.props.value as string | undefined)
    await type('height', '164')
    await press('area.add.unit.ftIn')
    await waitFor(() => expect(boxes()).toEqual(['5', '5']))
    await press('area.add.unit.cm')
    await waitFor(() => expect(boxes()).toEqual(['164', undefined]))
    await type('height', '5')
    await press('area.add.unit.ftIn')
    await waitFor(() => expect(boxes()).toEqual(['5', '']))
    await press('area.add.unit.cm')
    await waitFor(() => expect(boxes()).toEqual(['152.4', undefined]))
    await type('height', '164')
    await press('area.add.unit.ftIn')
    await waitFor(() => expect(boxes()).toEqual(['5', '5']))
    await press('profile.edit.height.save')
    await isClosed(app)
    expect(app.save.mock.calls).toEqual([[{ heightCm: 164 }]])
  })

  it.each([
    { fontScale: 1.4, direction: 'row' },
    { fontScale: 1.5, direction: undefined },
    { fontScale: 1.95, direction: undefined },
  ])('test 7e: the feet and inches boxes at $fontScale text: $direction', async ({ fontScale, direction }) => {
    mockFontScale = fontScale
    await openEntry('height', { region: 'US' })
    expect((StyleSheet.flatten(screen.getByTestId('profile.edit.height.field.boxes').props.style) as ViewStyle).flexDirection).toBe(direction)
  })

  it('test 7b: the two boxes are read as "Height, feet" and "Height, inches"', async () => {
    await openEntry('height', { region: 'US' })
    expect(screen.getByLabelText('Height, feet')).toBe(screen.getByTestId('profile.edit.height.field'))
    expect(screen.getByLabelText('Height, inches')).toBe(screen.getByTestId('profile.edit.height.field.inches'))
    // The visible "ft" and "in" are not read.
    expect(screen.queryByText('ft')).toBeNull()
    expect(screen.queryByText('in')).toBeNull()
  })

  it('a saved height that is only looked at in another unit is not written again', async () => {
    const app = await openEntry('height', { profile: known })
    await waitFor(() => expect(screen.getByTestId('profile.edit.height.field').props.value).toBe('165'))
    await press('area.add.unit.ftIn')
    await waitFor(() => expect(screen.getByTestId('profile.edit.height.field').props.value).toBe('5'))
    await press('profile.edit.height.save')
    await isClosed(app)
    expect(app.save).not.toHaveBeenCalled()
  })

  it('test 7: "Clear" clears at once and closes', async () => {
    const app = await openEntry('height', { profile: known })
    await fireEvent.press(await screen.findByTestId('profile.edit.height.clear'))
    await isClosed(app)
    expect(app.save.mock.calls).toEqual([[{ heightCm: null }]])
  })

  it('sex and wheelchair: a tap saves and closes', async () => {
    const app = await openEntry('sex', { profile: known })
    await press('profile.edit.sex.answer.preferNotToSay')
    await isClosed(app)
    expect(app.save.mock.calls).toEqual([[{ sex: 'unspecified' }]])
  })

  it.each([
    ['birthYear', 'save'],
    ['wheelchair', 'answer.yes'],
  ] as const)('%s that can not be saved: the screen stays and says so', async (field, button) => {
    const app = await openEntry(field, {}, false)
    if (field === 'birthYear') await type(field, '1960')
    await press(`profile.edit.${field}.${button}`)
    expect(await screen.findByTestId(`profile.edit.${field}.error`)).toHaveTextContent(/That wasn't saved\. Try again\.$/)
    expect(app.onClose).not.toHaveBeenCalled()
  })
})
