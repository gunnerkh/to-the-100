import { createI18n } from '@tothe100/core-i18n'
import { render, screen, within } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { formattersFor } from './components/AreaDetailScreen/areaFormat'
import { setUpCheckIn } from './checkInTestHarness'
import { WhatCountsSection } from './components/AreaDetailScreen/WhatCountsSection'
import { ScoreCard } from './components/HomeScreen/ScoreCard'
import { joinCharacters, keepWordsWhole } from './japaneseBreaks'

const i18n = createI18n({ language: 'ja' })
const inJapanese = (children: ReactNode) => {
  const { Providers } = setUpCheckIn({})
  return (
    <Providers>
      <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
    </Providers>
  )
}
const asDrawn = { normalizer: (text: string) => text }

describe('Japanese words that stay in one piece (looks-2026-12-25, notes.md 24)', () => {
  it('only the word gets joiners, and the text is the same without them', () => {
    const text = '11項目中8項目・スコアのしくみ'
    expect(keepWordsWhole(text)).toBe(`11項目中8項目・${joinCharacters('スコアのしくみ')}`)
    expect(keepWordsWhole(text).replaceAll('\u2060', '')).toBe(text)
    expect(keepWordsWhole('How it works')).toBe('How it works')
  })

  it('Home: "How it works" is drawn whole, and a screen reader gets the plain word', async () => {
    await render(inJapanese(<ScoreCard card={{ kind: 'off' }} layout="default" failed={false} onRetry={jest.fn()} onOpen={jest.fn()} />))
    const link = await screen.findByTestId('home.score.howItWorks')
    expect(within(link).getByText(joinCharacters('スコアのしくみ'), asDrawn)).toBeTruthy()
    expect(link.props.accessibilityLabel).toBe('スコアのしくみ')
  })

  it('Sleep: the line about regular times is drawn whole, and a screen reader gets the plain line', async () => {
    await render(
      inJapanese(
        <WhatCountsSection
          pillar="sleep"
          state="partial"
          parts={[{ id: 'regularity', max: 3, earned: null }]}
          input={null}
          format={formattersFor(i18n.t, 'ja-JP')}
          wheelchair={false}
          heightCm={null}
          smokeAtHome={null}
          measuredDate={() => ''}
          onOpen={jest.fn()}
          onConnectHealth={jest.fn()}
        />,
      ),
    )
    const row = await screen.findByTestId('area.detail.part.regularity')
    expect(within(row).getByText(`朝のチェックで睡眠を確認すると、${joinCharacters('数えられます')}`, asDrawn)).toBeTruthy()
    expect(row.props.accessibilityLabel).toContain('数えられます')
  })
})
