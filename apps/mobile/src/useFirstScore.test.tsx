import { render, waitFor } from '@testing-library/react-native'
import { setUpCheckIn } from './checkInTestHarness'
import { useFirstScore, useOnboarding } from './hooks'
import { firstStepIdeaFor } from './weeklyReview'

jest.mock('./weeklyReview', () => {
  const actual = jest.requireActual('./weeklyReview')
  return { ...actual, firstStepIdeaFor: jest.fn(actual.firstStepIdeaFor) }
})

const FirstScore = () => {
  useFirstScore()
  return null
}
// The hook takes the answers as they are when the screen opens, so it mounts after they have loaded, as in the app.
const WhenLoaded = () => (useOnboarding().status === 'ready' ? <FirstScore /> : null)

// Alcohol isn't measured on day 1 for someone who drinks, so the screen can't show this; the input is checked instead.
describe('useFirstScore (RF-146)', () => {
  it.each([
    ['yes', true],
    ['noOrRarely', false],
    [null, false],
  ] as const)('setup answer %s: the alcohol-free day may never be offered on day 1', async (alcohol, drinksAlcohol) => {
    const { Providers } = setUpCheckIn({ onboarding: { alcohol } })
    jest.mocked(firstStepIdeaFor).mockClear()
    await render(
      <Providers>
        <WhenLoaded />
      </Providers>,
    )
    await waitFor(() => expect(firstStepIdeaFor).toHaveBeenCalledTimes(1))
    expect(firstStepIdeaFor).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ canOfferAlcoholFreeDay: false, drinksAlcohol }))
  })
})
