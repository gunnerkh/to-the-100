import { fireEvent, render, screen } from '@testing-library/react-native'
import { emptyAnswers } from './checkInAnswers'
import { setUpCheckIn } from './checkInTestHarness'
import { DrinksCard } from './components/CheckInCards/DrinksCard'

// The check-in goes on to the next card after the first answer of the person. A number that a log filled in isn't that answer (RF-212).
const tap = async (answers: { drinks: number | null; drinksFromLog?: true }, choice: 'none' | '1' | '2' | '3plus') => {
  const onAnswer = jest.fn()
  const onFinished = jest.fn()
  const { Providers } = setUpCheckIn()
  await render(
    <Providers>
      <DrinksCard answers={{ ...emptyAnswers, ...answers }} day="2026-11-29" dayTag="Yesterday" locale="en-GB" onAnswer={onAnswer} onFinished={onFinished} />
    </Providers>,
  )
  await fireEvent.press(await screen.findByTestId(`checkIn.drinks.answer.${choice}`))
  return { onAnswer, onFinished }
}

describe('DrinksCard: when the check-in goes on', () => {
  it.each([
    ['the same number as the log', { drinks: 1, drinksFromLog: true }, '1', 1],
    ['another number than the log', { drinks: 1, drinksFromLog: true }, 'none', 0],
    ['the first answer', { drinks: null }, '2', 2],
  ] as const)('%s: saved, and on to the next card', async (_name, answers, choice, saved) => {
    const { onAnswer, onFinished } = await tap(answers, choice)
    expect(onAnswer).toHaveBeenCalledWith({ drinks: saved })
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['a 5 from the log', { drinks: 5, drinksFromLog: true }, 5],
    ['a 1 from the log', { drinks: 1, drinksFromLog: true }, 3],
  ] as const)('"3 or more" after %s: saved, and the card stays for the exact number', async (_name, answers, saved) => {
    const { onAnswer, onFinished } = await tap(answers, '3plus')
    expect(onAnswer).toHaveBeenCalledWith({ drinks: saved })
    expect(onFinished).not.toHaveBeenCalled()
  })

  it("a change of the person's own answer stays on the card; the same answer saves nothing", async () => {
    const changed = await tap({ drinks: 1 }, '2')
    expect(changed.onAnswer).toHaveBeenCalledWith({ drinks: 2 })
    expect(changed.onFinished).not.toHaveBeenCalled()
    await screen.unmount()
    const same = await tap({ drinks: 1 }, '1')
    expect(same.onAnswer).not.toHaveBeenCalled()
    expect(same.onFinished).not.toHaveBeenCalled()
  })
})
