import { noAreaAnswers } from './areasToAddTestHarness'
import { noSavedReadings } from './savedReadings'
import { createI18n } from '@tothe100/core-i18n'
import { fireEvent, render, screen, within } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { NeedHelpScreen, SignOutScreen, type NeedHelpServices } from './components'
import { formattersFor } from './components/AreaDetailScreen/areaFormat'
import { setUpCheckIn } from './checkInTestHarness'
import { WhatCountsSection } from './components/AreaDetailScreen/WhatCountsSection'
import { ScoreCard } from './components/HomeScreen/ScoreCard'
import { joinCharacters, keepAlcoholTitleWhole, keepAreasToAddWhole, keepCheckInWhole, keepWordsWhole } from './japaneseBreaks'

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

describe('Japanese words that stay in one piece (looks-2026-12-25, notes.md 24 and later)', () => {
  it('only the word gets joiners, and the text is the same without them', () => {
    const text = '11項目中8項目・スコアのしくみ'
    expect(keepWordsWhole(text)).toBe(`11項目中8項目・${joinCharacters('スコアのしくみ')}`)
    expect(keepWordsWhole(text).replaceAll('\u2060', '')).toBe(text)
    expect(keepWordsWhole('How it works')).toBe('How it works')
  })

  it('English: "check-in" stays in one piece, and the text is the same without the joiners', () => {
    const text = "Answer the food question in today's check-in."
    expect(keepCheckInWhole(text)).toBe(`Answer the food question in today's ${joinCharacters('check-in')}.`)
    expect(keepCheckInWhole(text).replaceAll('\u2060', '')).toBe(text)
  })

  it('Areas to add: its words and "check-in", with the full stop; not the word before, and no other screen', () => {
    const mood = '今日のチェックで、今の気分をタップしてください。'
    expect(keepAreasToAddWhole(mood)).toBe(`今日のチェックで、今の気分をタップして${joinCharacters('ください。')}`)
    expect(keepAreasToAddWhole(mood).replaceAll('\u2060', '')).toBe(mood)
    expect(keepAreasToAddWhole("today's check-in.")).toBe(`today's ${joinCharacters('check-in')}.`)
    for (const text of ['連携する', '下がりません。', '数値']) expect(keepWordsWhole(text)).toBe(text)
  })

  // Between the joiners: the pieces a line can break between. All of each title is in the list.
  it.each([
    ['days', ['ふだんの', '1週間で、', 'お酒を', '飲む日は', '何日', 'ありますか？']],
    ['usual', ['お酒を', '飲む日は、', 'だいたい', 'どのくらい', '飲みますか？']],
    ['most', ['過去4週間で、', '1日に', '飲んだ', 'お酒の', '量は、', '最大で', 'どのくらい', 'ですか？']],
  ] as const)('alcohol question "%s": every word of the title, and the text is the same without the joiners', (question, words) => {
    const title = i18n.t(`alcoholQuestions.${question}.title`)
    expect(words.join('')).toBe(title)
    expect(keepAlcoholTitleWhole(title)).toBe(words.map(joinCharacters).join(''))
    expect(keepAlcoholTitleWhole(title).replaceAll('\u2060', '')).toBe(title)
    // The other screens' lists leave these titles alone, so theirs didn't grow.
    for (const keep of [keepWordsWhole, keepAreasToAddWhole]) expect(keep(title)).toBe(title)
    for (const language of ['en', 'az'] as const) {
      const other = createI18n({ language }).t(`alcoholQuestions.${question}.title`)
      expect(keepAlcoholTitleWhole(other)).toBe(other)
    }
  })

  it('Home: "How it works" is drawn whole, and a screen reader gets the plain word', async () => {
    await render(inJapanese(<ScoreCard card={{ kind: 'off' }} layout="default" failed={false} onRetry={jest.fn()} onOpen={jest.fn()} />))
    const link = await screen.findByTestId('home.score.howItWorks')
    expect(within(link).getByText(joinCharacters('スコアのしくみ'), asDrawn)).toBeTruthy()
    expect(link.props.accessibilityLabel).toBe('スコアのしくみ')
  })

  it("Home's first week: （7日中） is drawn whole, and a screen reader gets the plain line", async () => {
    await render(
      inJapanese(<ScoreCard card={{ kind: 'number', score: 62, measured: 8, total: 11, status: { kind: 'baseline', day: 3, total: 7 } }} layout="default" failed={false} onRetry={jest.fn()} onOpen={jest.fn()} />),
    )
    expect(screen.getByText(`はじめの1週間・3日目${joinCharacters('（7日中）')}`, asDrawn)).toBeTruthy()
    expect(screen.getByRole('button', { name: /はじめの1週間、3日目（7日中）/ }).props.accessibilityLabel).not.toContain('\u2060')
  })

  it('Sign out: ログアウト in the title is drawn whole, and a screen reader gets the plain title', async () => {
    await render(inJapanese(<SignOutScreen variant="signOut" openSync={jest.fn()} onWiped={jest.fn()} onClose={jest.fn()} />))
    const title = screen.getByTestId('me.signOut.title')
    expect(title.props.children).toBe(`このスマートフォンで${joinCharacters('ログアウト')}しますか？`)
    for (const header of screen.getAllByRole('header')) expect(header.props.accessibilityLabel).toBe('このスマートフォンでログアウトしますか？')
  })

  it('Need help: 大丈夫です and ください are drawn whole; the number has nothing added, and a call goes to it', async () => {
    const openUrl = jest.fn(async () => undefined)
    const services: NeedHelpServices = {
      region: 'JP', platform: 'ios', now: () => new Date(2026, 11, 2, 12, 0), openUrl, canMakeCalls: async () => true,
      savedCountryNow: () => undefined, readSavedCountry: async () => null, saveCountry: async () => undefined, share: async () => undefined, copyText: async () => undefined,
    }
    await render(inJapanese(<NeedHelpScreen services={services} onClose={jest.fn()} showUnverified />))
    expect(await screen.findByText(`ひとりで抱え込まなくて${joinCharacters('大丈夫です')}`, asDrawn)).toBeTruthy()
    expect(screen.getByLabelText('ひとりで抱え込まなくて大丈夫です')).toBeTruthy()
    const sentence = screen.getByTestId('needHelp.emergency.text')
    expect(sentence.props.children).toBe(`身の危険が迫っているときは、119に電話して${joinCharacters('ください')}。`)
    expect(sentence.props.accessibilityLabel).toBe('身の危険が迫っているときは、1 1 9に電話してください。')
    await fireEvent.press(screen.getByTestId('needHelp.emergency.call'))
    expect(openUrl).toHaveBeenCalledWith('tel:119')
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
          smokeAtHome={null}
          measuredDate={() => ''}
          gapContext={{ card: 'none', answers: noAreaAnswers, isWeekAnswered: false, savedLineKey: null, isAreaBuilding: false, isUnread: false }}
          savedReadings={noSavedReadings}
          today="2026-12-02"
          expiredLine={(day) => day}
          readingDate={(day) => day}
          onOpen={jest.fn()}
          onOpenReadings={jest.fn()}
          onOpenHealth={jest.fn()}
          onTryAgain={jest.fn()}
        />,
      ),
    )
    const row = await screen.findByTestId('area.detail.part.regularity')
    expect(within(row).getByText(`朝のチェックで睡眠を確認すると、${joinCharacters('数えられます')}`, asDrawn)).toBeTruthy()
    expect(row.props.accessibilityLabel).toContain('数えられます')
  })
})
