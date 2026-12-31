import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import { createHealthNumbersRepository, type HealthNumberInput } from '@tothe100/platform-storage'
import { StyleSheet } from 'react-native'
import { areasNow, newTestId, setUpAreasToAdd, type AreasToAddSetup } from './areasToAddTestHarness'
import { AreaDetailScreen, AreasToAddScreen, HomeScreen } from './components'
import { openTestDatabase } from './sync/testDatabase'

// A saved blood sugar reading that is left out of the score isn't "not added" (docs/design/health-numbers.md 5.2), and
// the links of that card at large text. Now is Wednesday 2 December 2026.

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockFontScale }),
}))

const saved = 'Saved, not measured right now'
const notAdded = 'Not added yet'
const notCounted = /^Not counted yet\./
const lastValidDay = '2025-12-02'
const dayAfterValid = '2025-12-01'

const sugar = (change: Partial<HealthNumberInput> = {}): HealthNumberInput => ({
  numberType: 'hba1c', value: 39, valueSecondary: null, unit: 'mmol/mol', measuredOn: '2026-11-20', inTargetRange: 'yes', source: 'manual', ...change,
})
const pressure: HealthNumberInput = { ...sugar(), numberType: 'blood_pressure', value: 128, valueSecondary: 82, unit: 'mmHg' }

type Options = { readings: readonly HealthNumberInput[]; isLeftOut?: boolean; setup?: AreasToAddSetup }
const setUp = async ({ readings, isLeftOut = true, setup }: Options) => {
  const app = await setUpAreasToAdd({
    ...setup,
    seed: async (db) => {
      for (const reading of readings) await createHealthNumbersRepository(db).insertReading(reading, { updatedAt: '2026-11-25T10:00:00.000Z', newId: newTestId })
    },
  })
  const saveChoice = async (leftOut: boolean) => {
    await app.readingSettings.saveSettings(leftOut ? { bloodSugarLeftOut: true, bloodSugarLeftOutOn: '2026-12-02' } : { bloodSugarLeftOut: false }, { updatedAt: areasNow.toISOString(), newId: newTestId })
    app.readingChanges.notify()
  }
  if (isLeftOut) await saveChoice(true)
  return { ...app, saveChoice }
}
const renderArea = async (options: Options) => {
  const app = await setUp(options)
  await render(
    <app.Providers>
      <AreaDetailScreen pillar="healthNumbers" onOpen={jest.fn()} onBack={jest.fn()} leaveOutBloodSugar={app.saveChoice} />
    </app.Providers>,
  )
  await screen.findByTestId(/^area\.detail\.state\.(notAdded|partial|full)$/)
  return app
}
const renderHome = async (options: Options) => {
  const app = await setUp(options)
  await render(<app.Providers><HomeScreen onOpen={jest.fn()} /></app.Providers>)
  await screen.findByTestId(/^home\.score\.state\.(building|number|off)$/)
  return app
}
const homeLabel = () => screen.getByTestId('home.area.healthNumbers').props.accessibilityLabel as string
const press = async (testID: string) => {
  await fireEvent.press(screen.getByTestId(testID))
  await act(async () => undefined)
}
const isNotCountedShown = () => within(screen.getByTestId('area.detail.points')).queryByText(notCounted) !== null

beforeAll(async () => {
  await (await openTestDatabase()).close()
})
beforeEach(() => {
  mockFontScale = 1
})

describe('the Health numbers page with blood sugar left out', () => {
  it.each(['yes', 'no', 'not_sure'] as const)('a reading answered "%s": saved, not measured right now, also for the screen reader', async (inTargetRange) => {
    await renderArea({ readings: [sugar({ inTargetRange })] })
    expect(screen.getByTestId('area.detail.level')).toHaveTextContent(saved)
    expect(screen.getByTestId('area.detail.header').props.accessibilityLabel).toBe(`Health numbers. ${saved}.`)
    expect(isNotCountedShown()).toBe(false)
    for (const id of ['area.detail.weight', 'area.detail.whyMatters', 'area.detail.howScoreWorks']) expect(screen.getByTestId(id)).toBeOnTheScreen()
  })

  it('the next step stays blood pressure, with its button', async () => {
    await renderArea({ readings: [sugar()] })
    expect(screen.queryByTestId('area.detail.nextStep.saved')).toBeNull()
    expect(screen.getByTestId('area.detail.nextStep')).toHaveTextContent(/blood pressure/i)
    expect(within(screen.getByTestId('area.detail.nextStep')).getByRole('button')).toBeOnTheScreen()
  })

  it('the last day of the 12 months still says saved', async () => {
    await renderArea({ readings: [sugar({ measuredOn: lastValidDay })] })
    expect(screen.getByTestId('area.detail.level')).toHaveTextContent(saved)
  })

  it.each([
    ['a reading of 12 months and one day', [sugar({ measuredOn: dayAfterValid })]],
    ['no reading', []],
    ['only an old reading of another number', [{ ...pressure, measuredOn: dayAfterValid }]],
  ])('%s: not added yet', async (_, readings) => {
    await renderArea({ readings })
    expect(screen.getByTestId('area.detail.level')).toHaveTextContent(notAdded)
    expect(isNotCountedShown()).toBe(true)
  })

  it('another number that counts: the level, not "saved"', async () => {
    await renderArea({ readings: [sugar(), pressure] })
    expect(screen.getByTestId('area.detail.levelPill')).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.header').props.accessibilityLabel).not.toMatch(/not measured/)
    expect(screen.queryByText(saved)).toBeNull()
  })

  it('follows both links: "Leave blood sugar out" and "Count it again"', async () => {
    await renderArea({ readings: [sugar()], isLeftOut: false })
    expect(screen.queryByText(saved)).toBeNull()
    await press('area.detail.reading.bloodSugar.leaveOut')
    await waitFor(() => expect(screen.getByTestId('area.detail.level')).toHaveTextContent(saved))
    // A tap within half a second of the change is ignored.
    await act(async () => new Promise((resolve) => setTimeout(resolve, 550)))
    await press('area.detail.reading.bloodSugar.addBack')
    await waitFor(() => expect(screen.getByTestId('area.detail.levelPill')).toBeOnTheScreen())
    expect(screen.queryByText(saved)).toBeNull()
  })
})

describe('Home and Areas to add', () => {
  it("Home's label says saved, and nothing of blood sugar; back in the score it is measured", async () => {
    const app = await renderHome({ readings: [sugar()] })
    expect(homeLabel()).toBe('Health numbers, saved, not measured right now')
    await act(async () => app.saveChoice(false))
    await waitFor(() => expect(homeLabel()).not.toMatch(/not measured|not added/))
  })

  it("Home's label stays not added yet with only an older reading", async () => {
    await renderHome({ readings: [sugar({ measuredOn: dayAfterValid })] })
    expect(homeLabel()).toBe('Health numbers, not added yet')
  })

  it('Areas to add keeps Health numbers, and the same count', async () => {
    const list = async (readings: readonly HealthNumberInput[]) => {
      const app = await setUp({ readings })
      await render(<app.Providers><AreasToAddScreen onOpen={jest.fn()} onBack={jest.fn()} onHome={jest.fn()} /></app.Providers>)
      await screen.findByTestId('area.add.measured')
      const rows = screen.getAllByTestId(/^area\.add\.row\.[A-Za-z]+$/).map((row) => row.props.testID as string)
      await screen.unmount()
      return rows
    }
    const without = await list([])
    expect(without).toContain('area.add.row.healthNumbers')
    expect(await list([sugar()])).toEqual(without)
  })
})

describe('the links of "What counts" at large text', () => {
  const addReading = 'area.detail.readingAdd.bloodPressure'
  const leaveOut = 'area.detail.reading.bloodSugar.leaveOut'
  const addBack = 'area.detail.reading.bloodSugar.addBack'
  const seeAll = 'area.detail.readings.seeAll'
  const styleOf = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style)
  const marginAbove = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).parent?.props.style)?.marginTop ?? 0

  it.each([
    [1, undefined, 0],
    [1.49, undefined, 0],
    [1.5, 8, 8],
    [2, 8, 8],
  ])('text at %s: padding %s in every link, %s above the two that follow a link', async (fontScale, padding, margin) => {
    mockFontScale = fontScale
    await renderArea({ readings: [sugar()], isLeftOut: false })
    for (const id of [addReading, 'area.detail.readingAdd.bloodSugar', leaveOut, seeAll]) expect(styleOf(id)).toMatchObject({ minHeight: 48 })
    expect([addReading, 'area.detail.readingAdd.bloodSugar', leaveOut, seeAll].map((id) => styleOf(id).paddingVertical)).toEqual([padding, padding, padding, padding])
    expect([marginAbove(leaveOut), marginAbove(seeAll)]).toEqual([margin, margin])
    await press(leaveOut)
    await screen.findByTestId(addBack)
    expect(styleOf(addBack)).toMatchObject({ minHeight: 48 })
    expect(styleOf(addBack).paddingVertical).toBe(padding)
  })

  it('other links on the page keep their size', async () => {
    mockFontScale = 2
    await renderArea({ readings: [sugar()] })
    expect(styleOf('area.detail.whyMatters').paddingVertical).toBeUndefined()
  })
})
