import { createI18n } from '@tothe100/core-i18n'
import { render, screen } from '@testing-library/react-native'
import { I18nextProvider } from 'react-i18next'
import { HealthConsentPoints, SingleChoice } from './components/OnboardingParts'
import { AnswerHeightContext } from './components/OnboardingParts/AnswerButton'

// The three pictures say nothing the text doesn't (looks-2026-12-25, notes.md 29).
it('a screen reader hears the three points of the health agreement, in order, and none of the pictures', async () => {
  const i18n = createI18n({ language: 'en' })
  await render(
    <I18nextProvider i18n={i18n}>
      <HealthConsentPoints />
    </I18nextProvider>,
  )
  expect(screen.getAllByText(/./).map((line) => line.props.children)).toEqual([i18n.t('onboarding.consent.pointUse'), i18n.t('onboarding.consent.pointAds'), i18n.t('onboarding.consent.pointDelete')])
  expect(screen.getAllByText(/./, { includeHiddenElements: true })).toHaveLength(6)
})

it("setup's answers are 52 high at least; elsewhere they keep 48", async () => {
  const answers = (id: string) => <SingleChoice options={[{ value: 'yes', label: 'Yes', testID: id }]} selected={null} onSelect={jest.fn()} />
  await render(
    <>
      <AnswerHeightContext value={52}>{answers('setup')}</AnswerHeightContext>
      {answers('elsewhere')}
    </>,
  )
  expect(screen.getByTestId('setup')).toHaveStyle({ minHeight: 52 })
  expect(screen.getByTestId('elsewhere')).toHaveStyle({ minHeight: 48 })
})
