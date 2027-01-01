import { emptyTobacco } from './onboardingAnswers'
import type { TobaccoRowValues } from './quitPlan'
import { tobaccoAnswersFrom, tobaccoEditFor } from './tobaccoEdit'

// The screen's own cases are in profileTobacco.test.tsx; here the dates.
const finished: TobaccoRowValues = { status: 'former', quitDate: '2025-12-02', products: ['cigarettes'], smokingAtHome: null, answeredOn: null, stoppedAgo: null }

it.each([
  ['2025-12-03', 'under1'],
  ['2025-12-02', '1to5'],
  ['2021-12-03', '1to5'],
  ['2021-12-02', '5to15'],
  ['2011-12-02', 'over15'],
])('"When did you stop?" for a quit date of %s on 2 December 2026: %s', (quitDate, answer) => {
  expect(tobaccoAnswersFrom({ ...finished, quitDate }, emptyTobacco, '2026-12-02', null).stoppedAgo).toBe(answer)
})

it.each([
  ['2025-11-02', '2026-12-01', '2025-11-02'],
  ['2025-11-02', '2026-12-02', '2026-12-02'],
  // 31 January + 13 months: February has no 31st, so 1 March.
  ['2026-01-31', '2027-02-28', '2026-01-31'],
  ['2026-01-31', '2027-03-01', '2027-03-01'],
  ['2025-12-15', '2027-01-15', '2027-01-15'],
  // Saved while the phone's clock was ahead (Hirao).
  ['2026-12-03', '2026-12-02', '2026-12-02'],
  ['2026-12-02', '2026-12-02', '2026-12-02'],
])('the same answer from %s saved again on %s is dated %s', (answeredOn, today, expected) => {
  const row = { ...finished, answeredOn }
  const shown = tobaccoAnswersFrom(row, emptyTobacco, today, null)
  const result = tobaccoEditFor({ row, shown, answers: shown, setupDay: null }, row, today)
  expect(result.outcome === 'write' ? result.row.answeredOn : answeredOn).toBe(expected)
})

it.each<[string, string, Partial<TobaccoRowValues>]>([
  ['with a later day', '2026-12-03', {}],
  ['too old to count', '2025-10-01', {}],
  ['with a later day, and only the products differ', '2026-12-03', { status: 'former', products: ['vape'] }],
])('another answer that came between, %s, gets no new date from the one on the screen', (_name, answeredOn, change) => {
  const row: TobaccoRowValues = { ...finished, quitDate: null, stoppedAgo: 'over15', answeredOn: '2026-11-20' }
  const shown = tobaccoAnswersFrom(row, emptyTobacco, '2026-12-02', null)
  const current: TobaccoRowValues = { ...row, status: 'never', stoppedAgo: null, ...change, answeredOn }
  expect(tobaccoEditFor({ row, shown, answers: shown, setupDay: null }, current, '2026-12-02')).toEqual({ outcome: 'changedElsewhere' })
})
