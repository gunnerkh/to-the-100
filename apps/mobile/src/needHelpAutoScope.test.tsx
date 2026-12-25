import { fireEvent, render, screen } from '@testing-library/react-native'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { checkInRecord, setUpCheckIn } from './checkInTestHarness'
import { CheckInSheet } from './components'

// RF-44, need-help T4 and T5 (self-harm sheet test plan SH-N2): the automatic Need help sheet opens only on explicit
// words the person typed or said, never from a score or a questionnaire answer. "Very low" mood every day and the
// lowest WHO-5 answers must never open it; the manual "Need help?" link stays as it always is.

const sourceRoot = __dirname

const sourceFiles = (directory: string): string[] =>
  readdirSync(directory).flatMap((name) => {
    const path = join(directory, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.(ts|tsx)$/.test(name) && !/\.test\.(ts|tsx)$/.test(name) ? [path] : []
  })

// A barrel file only re-exports (`export { … } from './x'`, `export * from './x'`, on one line or several); it
// can't call anything, so it is not a "user". Anything else left in the file makes it a user.
const isBarrel = (path: string): boolean =>
  readFileSync(path, 'utf8')
    .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
    .replace(/export\s+(type\s+)?(\{[^}]*\}|\*)\s+from\s+'[^']+';?/g, '')
    .trim() === ''

const filesUsing = (pattern: RegExp): string[] =>
  sourceFiles(sourceRoot)
    .filter((path) => pattern.test(readFileSync(path, 'utf8')))
    .map((path) => relative(sourceRoot, path))
    .sort()

describe('the automatic Need help sheet is wired only to typed or spoken text (T4, T5)', () => {
  it('only the shared hook imports anything from core-self-harm-check or names the matcher', () => {
    expect(filesUsing(/core-self-harm-check|\bhasSelfHarmLanguage\b/)).toEqual(['hooks/useAutoHelpSheet.ts'])
  })

  // Snap ("Type it", "Say it") and onboarding screen 1 ("Something else") are the two free-text places (need-help 4.1).
  // A new user of the hook must be a free-text field, added here with its own test (PR checklist, SH-M8).
  it('only Snap and onboarding "Something else" use the hook and the sheet', () => {
    const users = filesUsing(/\buseAutoHelpSheet\b|<AutoHelpSheet\b/).filter(
      (path) =>
        path !== 'hooks/useAutoHelpSheet.ts' && !path.startsWith('components/NeedHelpScreen/') && !isBarrel(join(sourceRoot, path)),
    )
    expect(users).toEqual(['components/OnboardingSteps/WelcomeStep.tsx', 'components/SnapScreen/SnapScreen.tsx'])
  })

  it('no check-in, mood, weekly review (WHO-5) or score file imports the matcher, the hook or the sheet', () => {
    const questionnaireFiles = sourceFiles(sourceRoot)
      .map((path) => relative(sourceRoot, path))
      .filter((path) => /CheckIn|checkIn|WeeklyReview|weeklyReview|Score|score|who5|Mood|mood/.test(path))
    expect(questionnaireFiles.length).toBeGreaterThan(5)
    const offenders = questionnaireFiles.filter((path) =>
      /\bhasSelfHarmLanguage\b|\buseAutoHelpSheet\b|\bAutoHelpSheet\b|core-self-harm-check/.test(readFileSync(join(sourceRoot, path), 'utf8')),
    )
    expect(offenders).toEqual([])
  })
})

describe('T4: "Very low" mood every day for 14 days', () => {
  const day = (offset: number) => {
    const date = new Date(2026, 10, 30 - offset)
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  }

  it('never opens the sheet; the mood card keeps its usual "Need help?" link', async () => {
    const earlierDays = Array.from({ length: 13 }, (_, index) => checkInRecord(day(index + 1), { mood: 1, doneAt: 'done' }))
    const { Providers } = setUpCheckIn({ records: earlierDays })
    const onNeedHelp = jest.fn()
    await render(
      <Providers>
        <CheckInSheet onClose={jest.fn()} onFinished={jest.fn()} onNeedHelp={onNeedHelp} />
      </Providers>,
    )
    await screen.findByTestId('checkIn.footer.done')

    // Day 14: "Very low" again.
    await fireEvent.press(screen.getByTestId('checkIn.mood.answer.1'))
    expect(screen.getByTestId('checkIn.mood.needHelp')).toBeTruthy()
    expect(screen.queryByTestId('needHelp.screen')).toBeNull()
    await fireEvent.press(screen.getByTestId('checkIn.footer.done'))

    expect(screen.queryByTestId('needHelp.screen')).toBeNull()
    expect(screen.queryByTestId('needHelp.auto.line')).toBeNull()
    expect(onNeedHelp).not.toHaveBeenCalled()
  })

  it('the manual "Need help?" link on the mood card still opens Need help after a "Very low" answer', async () => {
    const { Providers } = setUpCheckIn({ records: [checkInRecord(day(1), { mood: 1, doneAt: 'done' })] })
    const onNeedHelp = jest.fn()
    await render(
      <Providers>
        <CheckInSheet onClose={jest.fn()} onFinished={jest.fn()} onNeedHelp={onNeedHelp} />
      </Providers>,
    )
    await screen.findByTestId('checkIn.footer.done')
    await fireEvent.press(screen.getByTestId('checkIn.mood.answer.1'))
    await fireEvent.press(screen.getByTestId('checkIn.mood.needHelp'))
    expect(onNeedHelp).toHaveBeenCalledTimes(1)
  })
})
