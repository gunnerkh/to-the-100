import { dayStartTimeLabel } from './checkInAnswers'
import { clockTimeFormat, dateFormat, localeFor, safeLocale } from './locale'
import { quitDateLabel } from './quitPlan'

// RF-108: clock times and dates follow the phone's region as well as the language.
describe('locale', () => {
  it('joins the language and the region, or keeps the language alone without a region', () => {
    expect(localeFor('en', 'GB')).toBe('en-GB')
    expect(localeFor('en', null)).toBe('en')
  })

  it('falls back to the language for a tag Intl rejects', () => {
    expect(safeLocale('en-GB')).toBe('en-GB')
    expect(safeLocale('en_GB!', 'en')).toBe('en')
  })

  it('the day start reads 04:00 on a GB or AZ phone, 4:00 AM on a US one, and 4:00 in Japanese', () => {
    expect(dayStartTimeLabel(localeFor('en', 'GB'))).toBe('04:00')
    expect(dayStartTimeLabel(localeFor('az', 'AZ'))).toBe('04:00')
    expect(dayStartTimeLabel(localeFor('en', 'US'))).toBe('4:00 AM')
    expect(dayStartTimeLabel(localeFor('ja', 'JP'))).toBe('4:00')
  })

  it('a 24-hour clock keeps two-digit hours in the evening too', () => {
    expect(clockTimeFormat('en-GB').format(new Date(2000, 0, 1, 23, 0))).toBe('23:00')
    expect(clockTimeFormat('en-GB').format(new Date(2000, 0, 1, 7, 0))).toBe('07:00')
  })

  it('the quit date survives a tag Intl rejects instead of throwing', () => {
    expect(quitDateLabel('2026-12-01', 'en-GB')).toBe('Tuesday 1 December')
    expect(quitDateLabel('2026-12-01', 'en_GB!')).toBe('Tuesday, December 1')
  })

  // Hermes on iPhone ignores the option `calendar: 'gregory'`, so the tag must carry it.
  it.each(['TH', 'IR', 'SA', 'AF', 'JP', 'GB'])('names the Gregorian calendar in the tag for region %s', (region) => {
    // Node knows no en-TH and answers "en", but keeps the calendar of the tag. With the option alone it would not be there.
    expect(dateFormat(localeFor('en', region), { year: 'numeric' }).resolvedOptions().locale).toMatch(/-u-ca-gregory$/)
  })

  it.each(['TH', 'IR', 'SA'])('writes this year and month, in digits like the calendar grid, for region %s', (region) => {
    const words = dateFormat(localeFor('en', region), { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(2026, 11, 31))
    expect(words).toMatch(/^(31 December|December 31,) 2026$/)
  })

  it.each(['en-TH-u-ca-buddhist', 'ja-JP-u-ca-japanese', 'en-TH-u-nu-thai'])('replaces what the tag %s already names', (tag) => {
    expect(dateFormat(tag, { year: 'numeric' }).resolvedOptions()).toMatchObject({ calendar: 'gregory', numberingSystem: 'latn' })
  })

  it('still names the calendar for a tag Intl rejects', () => {
    expect(dateFormat('en_GB!', { year: 'numeric' }).resolvedOptions()).toMatchObject({ locale: 'en-u-ca-gregory', calendar: 'gregory' })
  })
})
