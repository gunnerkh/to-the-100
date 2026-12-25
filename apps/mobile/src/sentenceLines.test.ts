import { createI18n } from '@tothe100/core-i18n'
import { sentenceLines } from './sentenceLines'

describe('sentenceLines', () => {
  it.each([
    ['en', ['All done for today.', 'See you tomorrow.']],
    ['az', ['Bu gün üçün hər şey tamamlandı.', 'Sabah görüşərik.']],
    ['ja', ['今日はすべて完了です。', 'また明日。']],
  ])('%s: "See you tomorrow." is on its own line, with the same words', (language, lines) => {
    expect(sentenceLines(createI18n({ language }).t('home.doneMessage')).split('\n')).toEqual(lines)
  })

  it('leaves one sentence alone, with or without its full stop', () => {
    expect(sentenceLines('Saved.')).toBe('Saved.')
    expect(sentenceLines('Saved')).toBe('Saved')
  })
})
