import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import type * as React from 'react'
import { AccessibilityInfo } from 'react-native'
import { storeHealthDecision } from './healthConsentTestHarness'
import { joinCharacters } from './japaneseBreaks'
import { cardId, erase, isShown, itemId, marksOf, nothingFound, openProfile, press, ready, settle, spokenOf } from './profileFromHealthTestHarness'

// Profile's card of details found in the health app (docs/design/profile.md 10), on the app's own stores. Now is 2 December 2026.

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockFontScale }),
}))
// The test renderer has no native views: the test ID stands for the view.
jest.mock('react-native', () =>
  Object.setPrototypeOf({ findNodeHandle: (view: { props: { testID?: string } }) => view.props.testID ?? null }, jest.requireActual('react-native')),
)
jest.mock('expo-router', () => ({ ...jest.requireActual<object>('expo-router'), useFocusEffect: jest.requireActual<typeof React>('react').useEffect }))

beforeEach(() => {
  mockFontScale = 1
  jest.spyOn(console, 'warn').mockImplementation(() => undefined)
  jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => undefined)
})
afterEach(() => jest.restoreAllMocks())

const fields = ['birthYear', 'sex', 'height', 'wheelchair']
const shownFields = () => fields.filter((field) => isShown(itemId(field)))
const all = { birthYear: 1962, sex: 'female', heightCm: 164, wheelchair: false } as const
const answered = (field: string) => waitFor(() => expect(screen.getByTestId(itemId(field, '.result'))).toBeOnTheScreen())

describe('what it asks about', () => {
  it('one part for each detail, in the order of the rows; nothing is saved without a tap', async () => {
    const app = await openProfile({ found: all })
    await ready()
    expect(screen.getByTestId(cardId)).toHaveTextContent(/^Save in your profile\?Found in Apple Health\. You don't have to answer\./)
    expect(shownFields()).toEqual(fields)
    expect(spokenOf(itemId('height'))).toBe('Height, 164 cm')
    expect(screen.queryByTestId(/selected|all/i)).toBeNull()
    await app.close()
    expect(await app.profile.load()).toMatchObject({ birthYear: null, sex: null, heightCm: null, wheelchair: null })
    expect(await app.queued()).toEqual([])
    expect(await marksOf(app.db)).toEqual([])
  })

  it('different from the profile: what is there now, in the same element', async () => {
    await openProfile({ found: { heightCm: 168, sex: 'male', birthYear: 1961 }, profile: { ...all } })
    await ready()
    expect(spokenOf(itemId('height'))).toBe('Height, 168 cm. In your profile now: 164 cm. Saving replaces it.')
    expect(spokenOf(itemId('sex'))).toBe('Sex, Male. In your profile now: Female. Saving replaces it.')
    expect(spokenOf(itemId('birthYear'))).toBe('Birth year, 1961. In your profile now: 1962. Saving replaces it.')
  })

  it.each([
    ['the same as the profile', { found: all, profile: all }],
    ['the same as shown, in feet and inches', { found: { heightCm: 165.3 }, profile: { heightCm: 165 }, region: 'US' }],
    ['"Prefer not to say"', { found: { sex: 'female' as const }, profile: { sex: 'unspecified' as const } }],
    ['the own answer about the wheelchair, yes', { found: { wheelchair: false }, profile: { wheelchair: true } }],
    ['the own answer about the wheelchair, no', { found: { wheelchair: true }, profile: { wheelchair: false } }],
    ['a height outside the limits', { found: { heightCm: 20 } }],
    ['a birth year of a child', { found: { birthYear: 2015 } }],
    ['an impossible birth year', { found: { birthYear: 1850 } }],
    ['nothing found', { found: nothingFound }],
    ['a reading that fails', { read: async () => Promise.reject(new Error('not allowed')) }],
    ['before the first full download', { found: all, isPulled: false }],
  ])('no card: %s', async (_, setup) => {
    await openProfile(setup)
    await ready()
    await settle()
    expect(isShown(cardId)).toBe(false)
  })

  it('wheelchair: what the answer means for Activity stands above the buttons', async () => {
    const app = await openProfile({ found: { wheelchair: true } })
    await ready()
    expect(spokenOf(itemId('wheelchair'))).toMatch(/^Wheelchair, Yes\. .*can't measure Activity yet/)
    await app.close()
    await openProfile({ found: { wheelchair: false } })
    await ready()
    expect(spokenOf(itemId('wheelchair'))).toBe("Wheelchair, No. Activity isn't counted until this is saved in your profile.")
  })
})

describe('when it reads', () => {
  it('asks for the health agreement last, right before the reading', async () => {
    const { order } = await openProfile({ found: all })
    await ready()
    expect(order).toEqual(['floor', 'agreement', 'read'])
  })

  it.each([
    ['switched off', { isSwitchedOn: false }],
    ['health information off', { consent: false }],
    ['the health app not connected', { healthConnection: null }],
    ['before the first full download', { isPulled: false }],
  ])('%s: nothing is read', async (_, setup) => {
    const { readDetails } = await openProfile({ found: all, ...setup })
    await ready()
    await settle()
    expect(readDetails).not.toHaveBeenCalled()
    expect(isShown(cardId)).toBe(false)
  })

  it('reads only what it may ask about', async () => {
    const { readDetails } = await openProfile({ found: all, profile: { sex: 'unspecified', wheelchair: true } })
    await ready()
    expect(readDetails.mock.calls).toEqual([[['birthYear', 'heightCm']]])
  })

  it('a slow reading: Profile opens without the card, and it does not appear later', async () => {
    let finish = () => undefined as void
    const { readDetails } = await openProfile({ read: () => new Promise((resolve) => void (finish = () => resolve({ ...nothingFound, heightCm: 164 }))) })
    await waitFor(() => expect(readDetails).toHaveBeenCalled())
    expect(isShown('me.profile.loading')).toBe(true)
    await screen.findByTestId('me.profile', {}, { timeout: 2000 })
    await act(async () => finish())
    await settle()
    expect(isShown(cardId)).toBe(false)
  })
})

describe('"Save"', () => {
  it('saves as if it was typed, shows "Saved" until the page is closed, and never asks again', async () => {
    const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined)
    const app = await openProfile({ found: { heightCm: 168, birthYear: 1962 }, profile: { heightCm: 164 } })
    await ready()
    await press(itemId('height', '.save'))
    await answered('height')
    expect(screen.getByTestId(itemId('height', '.result'))).toHaveTextContent('Saved')
    expect(announce).toHaveBeenCalledWith('Saved')
    await waitFor(() => expect(focus).toHaveBeenLastCalledWith(itemId('height', '.result')))
    // The sentence about replacing is over, and the row below has the new value.
    expect(spokenOf(itemId('height'))).toBe('Height, 168 cm')
    expect(isShown(itemId('height', '.save'))).toBe(false)
    expect(spokenOf('me.profile.height')).toMatch(/168 cm$/)
    expect(await app.profile.load()).toMatchObject({ heightCm: 168, birthYear: null })
    expect(await app.queued()).toEqual(['profile'])
    expect(await marksOf(app.db)).toEqual(['heightCm'])
    await app.close()
    // Another value in the health app, and the row changed by hand.
    await app.profile.save({ heightCm: 150 }, { updatedAt: '2026-12-02T15:00:00.000Z', newId: () => 'x' })
    const again = await openProfile({ restartOn: app.db, found: { heightCm: 171, birthYear: 1962 } })
    await ready()
    expect(shownFields()).toEqual(['birthYear'])
    expect(again.readDetails.mock.calls[0]![0]).not.toContain('heightCm')
  })

  it('wheelchair "Yes" from the card is saved', async () => {
    const app = await openProfile({ found: { wheelchair: true } })
    await ready()
    await press(itemId('wheelchair', '.save'))
    await answered('wheelchair')
    expect(await app.profile.load()).toMatchObject({ wheelchair: true })
  })

  it('a birth year of 18 this year: asks the age first; "No" and leaving save nothing and leave no mark', async () => {
    const app = await openProfile({ found: { birthYear: 2008 } })
    await ready()
    await press(itemId('birthYear', '.save'))
    await press('ageCheck.window.no')
    expect(screen.getByTestId(itemId('birthYear', '.error'))).toBeOnTheScreen()
    await settle()
    expect(await app.profile.load()).toMatchObject({ birthYear: null })
    expect(await marksOf(app.db)).toEqual([])
    await press(itemId('birthYear', '.save'))
    expect(isShown(itemId('birthYear', '.error'))).toBe(false)
    await press('ageCheck.window.yes')
    await answered('birthYear')
    expect(await app.profile.load()).toMatchObject({ birthYear: 2008 })
  })

  it('an unusual height: "Is this right?" first; "Change it" saves nothing and leaves no mark', async () => {
    const app = await openProfile({ found: { heightCm: 238 } })
    await ready()
    await press(itemId('height', '.save'))
    await press('valueCheck.window.change')
    await settle()
    expect(isShown(itemId('height', '.save'))).toBe(true)
    expect(await app.profile.load()).toMatchObject({ heightCm: null })
    expect(await marksOf(app.db)).toEqual([])
    await press(itemId('height', '.save'))
    await press('valueCheck.window.confirm')
    await answered('height')
    expect(await app.profile.load()).toMatchObject({ heightCm: 238 })
  })

  it('a failed save says so, keeps the buttons and leaves no mark; the next tap works', async () => {
    const app = await openProfile({ found: { heightCm: 168 } })
    await ready()
    await app.db.execute("CREATE TRIGGER stop BEFORE UPDATE ON profile BEGIN SELECT RAISE(ABORT, 'disk full'); END")
    await press(itemId('height', '.save'))
    await screen.findByTestId(itemId('height', '.error'))
    expect(screen.getByTestId(itemId('height', '.error'))).toHaveTextContent(/That wasn't saved\. Try again\./)
    expect(isShown(itemId('height', '.result'))).toBe(false)
    expect(await marksOf(app.db)).toEqual([])
    await app.db.execute('DROP TRIGGER stop')
    await press(itemId('height', '.save'))
    await answered('height')
    expect(isShown(itemId('height', '.error'))).toBe(false)
  })
})

describe('after an answer', () => {
  const layout = (height: number) => ({ nativeEvent: { layout: { width: 300, height, x: 0, y: 0 } } })

  it.each(['.save', '.dontSave'])('%s: the part keeps the height it had, so nothing below it moves up', async (button) => {
    await openProfile({ found: { heightCm: 168 }, profile: { heightCm: 164 } })
    await ready()
    const part = () => screen.getByTestId(itemId('height', '.part'))
    await fireEvent(part(), 'layout', layout(243))
    await press(itemId('height', button))
    await answered('height')
    expect(part()).toHaveStyle({ minHeight: 243 })
    // It is drawn again at that height: that changes nothing.
    await fireEvent(part(), 'layout', layout(243))
    expect(part()).toHaveStyle({ minHeight: 243 })
  })

  it.each(['.save', '.dontSave'])('%s: the result stands in the middle of where the buttons were, also when the note above it goes', async (button) => {
    await openProfile({ found: { heightCm: 168 }, profile: { heightCm: 164 } })
    await ready()
    const detail = () => screen.getByTestId(itemId('height'))
    await fireEvent(screen.getByTestId(itemId('height', '.part')), 'layout', layout(560))
    await fireEvent(detail(), 'layout', layout(300))
    expect(detail()).not.toHaveStyle({ minHeight: 300 })
    await press(itemId('height', button))
    await answered('height')
    // Without the note it is drawn lower than it was held.
    await fireEvent(detail(), 'layout', layout(300))
    expect(detail()).toHaveStyle({ minHeight: 300 })
    expect(screen.getByTestId(itemId('height', '.resultRoom'))).toHaveStyle({ flexGrow: 1, justifyContent: 'center' })
  })

  it('the focus goes to the result once iPhone has closed the question, or to "Save" when nothing was saved', async () => {
    const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
    await openProfile({ found: { heightCm: 238 } })
    await ready()
    await press(itemId('height', '.save'))
    // The window's own view, whose closing iPhone reports.
    let window = screen.getByTestId('valueCheck.window.confirm').parent
    while (window && typeof window.props.onDismiss !== 'function') window = window.parent
    const closed = window!.props.onDismiss as () => void
    await press('valueCheck.window.change')
    await act(async () => closed())
    expect(focus).toHaveBeenLastCalledWith(itemId('height', '.save'))
    await press(itemId('height', '.save'))
    await press('valueCheck.window.confirm')
    await answered('height')
    // The result's own focus comes a frame later.
    await waitFor(() => expect(focus).toHaveBeenLastCalledWith(itemId('height', '.result')))
    focus.mockClear()
    await act(async () => closed())
    expect(focus.mock.calls).toEqual([[itemId('height', '.result')]])
  })
})

describe('"Don\'t save"', () => {
  it('keeps the profile, says "Not saved", and the value is nowhere on the phone; not asked again', async () => {
    const app = await openProfile({ found: { heightCm: 167.3 }, profile: { heightCm: 164 } })
    await ready()
    await press(itemId('height', '.dontSave'))
    await answered('height')
    expect(screen.getByTestId(itemId('height', '.result'))).toHaveTextContent('Not saved')
    expect(await app.profile.load()).toMatchObject({ heightCm: 164 })
    expect(await app.queued()).toEqual([])
    const tables = await app.db.getAll<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")
    for (const { name } of tables) expect(JSON.stringify(await app.db.getAll(`SELECT * FROM "${name}"`))).not.toContain('167.3')
    await app.close()
    await openProfile({ restartOn: app.db, found: { heightCm: 171 } })
    await ready()
    expect(isShown(cardId)).toBe(false)
  })

  it('a mark that can not be stored: the error, and the buttons stay', async () => {
    const app = await openProfile({ found: { heightCm: 168 } })
    await ready()
    await app.db.execute("CREATE TRIGGER stop BEFORE INSERT ON sync_state BEGIN SELECT RAISE(ABORT, 'disk full'); END")
    await press(itemId('height', '.dontSave'))
    await screen.findByTestId(itemId('height', '.error'))
    expect(isShown(itemId('height', '.dontSave'))).toBe(true)
  })
})

describe.each(['.save', '.dontSave'])('a late tap on %s', (button) => {
  it('after "Delete my health information": no value, no mark, and the card goes', async () => {
    const app = await openProfile({ found: { wheelchair: true, heightCm: 168 } })
    await ready()
    await erase(app.db)
    await press(itemId('height', button))
    await waitFor(() => expect(isShown(cardId)).toBe(false))
    expect(await app.profile.load()).toMatchObject({ heightCm: null, wheelchair: null })
    expect(await marksOf(app.db)).toEqual([])
  })

  it('after the health agreement was withdrawn: the same', async () => {
    const app = await openProfile({ found: { heightCm: 168 } })
    await ready()
    await storeHealthDecision(app.db, { granted: false, recordedAt: '2026-12-02T14:00:00.000Z' })
    await press(itemId('height', button))
    await waitFor(() => expect(isShown(cardId)).toBe(false))
    expect(await app.profile.load()).toMatchObject({ heightCm: null })
    expect(await marksOf(app.db)).toEqual([])
  })
})

describe('while Profile is open', () => {
  it('an erase from another phone takes the card away', async () => {
    const app = await openProfile({ found: { heightCm: 168 } })
    await ready()
    await erase(app.db)
    await act(async () => app.setupAnswersChanges.notify())
    await waitFor(() => expect(isShown(cardId)).toBe(false))
  })

  it.each([
    ['"Prefer not to say"', 'sex', { sex: 'female' as const }, { sex: 'unspecified' as const }],
    ['the own answer about the wheelchair', 'wheelchair', { wheelchair: false }, { wheelchair: true }],
  ])('%s, given meanwhile, is not questioned', async (_, field, found, answer) => {
    const app = await openProfile({ found: { ...found, birthYear: 1962 } })
    await ready()
    expect(shownFields()).toEqual(['birthYear', field])
    await app.profile.save(answer, { updatedAt: '2026-12-02T15:00:00.000Z', newId: () => 'x' })
    await act(async () => app.setupAnswersChanges.notify())
    await waitFor(() => expect(shownFields()).toEqual(['birthYear']))
  })

  it('a part goes when the profile has the same value, and does not come back', async () => {
    const app = await openProfile({ found: { heightCm: 168, birthYear: 1962 } })
    await ready()
    const change = async (heightCm: number) => {
      await app.profile.save({ heightCm }, { updatedAt: '2026-12-02T15:00:00.000Z', newId: () => 'x' })
      await act(async () => app.setupAnswersChanges.notify())
      await waitFor(() => expect(spokenOf('me.profile.height')).toMatch(new RegExp(`${heightCm} cm$`)))
    }
    await change(168)
    expect(shownFields()).toEqual(['birthYear'])
    await change(150)
    expect(shownFields()).toEqual(['birthYear'])
  })
})

describe('reading and large text', () => {
  it('the title is a heading, and each button says what it is about', async () => {
    await openProfile({ found: { heightCm: 168 } })
    await ready()
    expect(screen.getByRole('header', { name: 'Save in your profile?' })).toBeOnTheScreen()
    expect(spokenOf(itemId('height', '.save'))).toBe('Save: Height, 168 cm')
    expect(spokenOf(itemId('height', '.dontSave'))).toBe("Don't save: Height, 168 cm")
  })

  const measure = async (widths: readonly [number, number]) => {
    const layout = (width: number) => ({ nativeEvent: { layout: { width, height: 56, x: 0, y: 0 } } })
    await fireEvent(screen.getByTestId(itemId('height', '.room')), 'layout', layout(300))
    for (const [index, width] of widths.entries()) await fireEvent(screen.getByTestId(itemId('height', `.measured.${index}`), { includeHiddenElements: true }), 'layout', layout(width))
  }

  it('the buttons share a line only when both fit; from 150% text they never do', async () => {
    const app = await openProfile({ found: { heightCm: 168 } })
    await ready()
    await measure([90, 140])
    expect(screen.getByTestId(itemId('height', '.buttons'))).toHaveStyle({ flexDirection: 'row' })
    // The text was made larger while the page is open: the next time it is drawn, they are below each other.
    mockFontScale = 1.5
    await app.db.execute("CREATE TRIGGER stop BEFORE INSERT ON sync_state BEGIN SELECT RAISE(ABORT, 'disk full'); END")
    await press(itemId('height', '.dontSave'))
    await screen.findByTestId(itemId('height', '.error'))
    expect(screen.getByTestId(itemId('height', '.buttons'))).not.toHaveStyle({ flexDirection: 'row' })
    await app.close()
  })

  it('a label that does not fit, or 150% text from the start: below each other', async () => {
    const app = await openProfile({ found: { heightCm: 168 } })
    await ready()
    await measure([90, 150])
    expect(screen.getByTestId(itemId('height', '.buttons'))).not.toHaveStyle({ flexDirection: 'row' })
    await app.close()
    mockFontScale = 1.5
    await openProfile({ found: { heightCm: 168 } })
    await ready()
    expect(screen.getByTestId(itemId('height', '.buttons'))).not.toHaveStyle({ flexDirection: 'row' })
  })

  it('Japanese: no space between sentences, and its words stay whole only where they are drawn', async () => {
    await openProfile({ found: { heightCm: 168 }, profile: { heightCm: 164 }, language: 'ja' })
    await ready()
    expect(spokenOf(itemId('height'))).toBe('身長、168 cm。現在のプロフィール：164 cm。保存すると、新しい内容に置き換わります。')
    expect(screen.getByText(joinCharacters('保存しない'), { exact: true })).toBeOnTheScreen()
    expect(screen.getByText(new RegExp(joinCharacters('見つかりました。')))).toBeOnTheScreen()
    expect(spokenOf(itemId('height', '.dontSave'))).toBe('保存しない：身長、168 cm')
  })
})
