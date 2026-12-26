import { createI18n } from '@tothe100/core-i18n'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { I18nextProvider } from 'react-i18next'
import { Stepper } from './components/OnboardingParts/Stepper'

const show = async (value: number | null, { min = 0, max = 20 }: { min?: number; max?: number } = {}) => {
  const onChange = jest.fn()
  await render(
    <I18nextProvider i18n={createI18n({ language: 'en' })}>
      <Stepper label="Drinks" value={value} onChange={onChange} min={min} max={max} step={1} start={2} format={String} testID="stepper" />
    </I18nextProvider>,
  )
  return onChange
}

const isOff = (button: 'increase' | 'decrease') => screen.getByTestId(`stepper.${button}`).props.accessibilityState?.disabled === true

describe('Stepper: plus and minus at the end of the range', () => {
  it.each([
    ['no value yet', null, {}, false, false],
    ['in the middle', 5, {}, false, false],
    ['at the most', 20, {}, false, true],
    ['at the least', 0, {}, true, false],
    ['more than the most, from logs', 23, {}, false, true],
    ['less than the least', 1, { min: 3 }, true, false],
    ['only one possible value', 4, { min: 4, max: 4 }, true, true],
  ])('%s', async (_name, value, range, minusOff, plusOff) => {
    await show(value, range)
    expect({ minus: isOff('decrease'), plus: isOff('increase') }).toEqual({ minus: minusOff, plus: plusOff })
  })

  it('goes to the start value from no value, with either button', async () => {
    const onChange = await show(null)
    await fireEvent.press(screen.getByTestId('stepper.decrease'))
    await fireEvent.press(screen.getByTestId('stepper.increase'))
    expect(onChange.mock.calls).toEqual([[2], [2]])
  })

  it('comes back into the range from outside it', async () => {
    const onChange = await show(23)
    await fireEvent.press(screen.getByTestId('stepper.decrease'))
    expect(onChange).toHaveBeenCalledWith(20)
  })
})
