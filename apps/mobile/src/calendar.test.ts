import { addMonths, calendarWeeks, firstWeekdayFor, monthsIn, yearsBefore, yearsIn } from './calendar'
import { createCalendarText } from './components/HealthNumbers/calendarText'

const range = { firstDay: '2021-12-27', lastDay: '2026-12-27' }

describe('the weeks of a month', () => {
  it('week starts on Monday or Sunday', () => {
    expect(calendarWeeks('2025-09', 1, range)[0]).toEqual(['2025-09-01', '2025-09-02', '2025-09-03', '2025-09-04', '2025-09-05', '2025-09-06', '2025-09-07'])
    expect(calendarWeeks('2025-09', 0, range)[0]).toEqual([null, '2025-09-01', '2025-09-02', '2025-09-03', '2025-09-04', '2025-09-05', '2025-09-06'])
  })

  it('every day of every month once and under its own weekday, also when the clocks change', () => {
    for (let month = '2022-01'; month <= '2026-11'; month = addMonths(month, 1)) {
      for (const firstWeekday of [0, 1, 6]) {
        const weeks = calendarWeeks(month, firstWeekday, range)
        const days = weeks.flat().filter((day) => day !== null)
        const [year = 0, number = 0] = month.split('-').map(Number)
        expect(days).toEqual(Array.from({ length: new Date(Date.UTC(year, number, 0)).getUTCDate() }, (_, index) => `${month}-${String(index + 1).padStart(2, '0')}`))
        for (const week of weeks) week.forEach((day, place) => day && expect(new Date(`${day}T00:00:00Z`).getUTCDay()).toBe((firstWeekday + place) % 7))
      }
    }
  })

  it('no day after today and none before the first one', () => {
    expect(calendarWeeks('2026-12', 1, range).flat().filter(Boolean).at(-1)).toBe('2026-12-27')
    expect(calendarWeeks('2021-12', 1, range)).toEqual([['2021-12-27', '2021-12-28', '2021-12-29', '2021-12-30', '2021-12-31', null, null]])
  })

  it('six weeks when the month needs them', () => {
    expect(calendarWeeks('2026-08', 1, range)).toHaveLength(6)
  })
})

describe('years and months', () => {
  it('goes over the end of a year', () => {
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(addMonths('2025-12', 1)).toBe('2026-01')
  })

  it('29 February five years earlier is 28 February', () => {
    expect(yearsBefore('2028-02-29', 5)).toBe('2023-02-28')
    expect(yearsBefore('2026-12-27', 5)).toBe('2021-12-27')
    expect(yearsBefore('2026-03-31', 5)).toBe('2021-03-31')
  })

  it('six years, newest first, and only months with a day in the range', () => {
    expect(yearsIn(range)).toEqual([2026, 2025, 2024, 2023, 2022, 2021])
    expect(monthsIn(2021, range)).toEqual(['2021-12'])
    expect(monthsIn(2025, range)).toHaveLength(12)
  })
})

it('the first day of the week: by language in Azerbaijani and Japanese, by region in English', () => {
  expect([firstWeekdayFor('az', 'US'), firstWeekdayFor('ja', 'GB')]).toEqual([1, 0])
  expect([firstWeekdayFor('en', 'GB'), firstWeekdayFor('en', 'us'), firstWeekdayFor('en', 'EG'), firstWeekdayFor('en', null)]).toEqual([1, 0, 6, 1])
})

describe('the words', () => {
  it('Azerbaijani months stand alone with a capital, also "İyun"', () => {
    const text = createCalendarText('az', 'AZ')
    expect(text.monthAndYear('2025-09')).toBe('Sentyabr 2025')
    expect(text.monthName('2025-06')).toBe('İyun')
    expect(text.dayInFull('2025-09-14')).toBe('14 sentyabr 2025, bazar')
  })

  it('Japanese shows the weekday in brackets and reads it in full', () => {
    const text = createCalendarText('ja', 'JP')
    expect(text.dayInFull('2025-09-14')).toBe('2025年9月14日（日）')
    expect(text.daySpoken('2025-09-14')).toBe('2025年9月14日日曜日')
    expect([text.monthAndYear('2025-09'), text.monthName('2025-09'), text.yearName(2025), text.weekday(0)]).toEqual(['2025年9月', '9月', '2025年', '日'])
  })

  it('English follows the region', () => {
    expect(createCalendarText('en', 'GB').dayInFull('2025-09-14')).toMatch(/^Sunday,? 14 September 2025$/)
    expect(createCalendarText('en', 'US').dayInFull('2025-09-14')).toBe('Sunday, September 14, 2025')
  })
})
