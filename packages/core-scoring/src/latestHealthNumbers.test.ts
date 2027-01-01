/** Which stored reading scores (scoring spec 6.5 and section 12 cases 20-22; Dr. Fatima's RF-27 ruling, section 3). */
import { describe, expect, it } from 'vitest'
import { calculateScore } from './calculateScore'
import { isLaterReading, latestHealthNumbers, latestReadingFor, readingDayFor, type StoredHealthReading } from './latestHealthNumbers'
import { baseInput, componentEarned, pillar } from './testing'

const today = '2026-12-06'

const reading = (overrides: Partial<StoredHealthReading> & Pick<StoredHealthReading, 'id' | 'marker'>): StoredHealthReading => ({
  measuredOn: '2026-12-01',
  savedAt: '2026-12-01T09:00:00Z',
  inTargetRange: 'yes',
  ...overrides,
})

const scoreReadings = (readings: StoredHealthReading[], bloodSugarLeftOut = false) =>
  calculateScore({ ...baseInput, healthNumbers: latestHealthNumbers(readings, today, { bloodSugarLeftOut }) })

describe('scoring spec section 12: which reading scores (RF-27)', () => {
  it('20: HbA1c "Yes" older than fasting glucose "No" leaves blood sugar unmeasured', () => {
    const result = scoreReadings([
      reading({ id: 'a', marker: 'hba1c', measuredOn: '2026-11-06', inTargetRange: 'yes' }),
      reading({ id: 'b', marker: 'fasting_glucose', measuredOn: '2026-11-26', inTargetRange: 'no' }),
    ])
    expect(componentEarned(result, 'healthNumbers', 'bloodSugar')).toBeNull()
  })

  it('21: two blood pressure readings on the same day: the later saved_at counts', () => {
    const result = scoreReadings([
      reading({ id: 'b', marker: 'blood_pressure', savedAt: '2026-12-01T08:10:00Z', inTargetRange: 'notSure' }),
      reading({ id: 'a', marker: 'blood_pressure', savedAt: '2026-12-01T08:00:00Z', inTargetRange: 'yes' }),
    ])
    expect(componentEarned(result, 'healthNumbers', 'bloodPressure')).toBeNull()
  })

  it('22: a reading 366 days before the check-in day leaves the component unmeasured', () => {
    const result = scoreReadings([reading({ id: 'a', marker: 'ldl_cholesterol', measuredOn: '2025-12-05' })])
    expect(componentEarned(result, 'healthNumbers', 'cholesterol')).toBeNull()
    expect(pillar(result, 'healthNumbers').measured).toBe(false)
  })

  it('32: a newer "No" takes away the points of an earlier "Yes"; a newer "Yes" brings them back', () => {
    const yes = reading({ id: 'a', marker: 'blood_pressure', measuredOn: '2026-11-01' })
    const no = reading({ id: 'b', marker: 'blood_pressure', measuredOn: '2026-12-01', inTargetRange: 'no' })
    const yesAgain = reading({ id: 'c', marker: 'blood_pressure', measuredOn: '2026-12-05' })
    const earned = (readings: StoredHealthReading[]) => componentEarned(scoreReadings(readings), 'healthNumbers', 'bloodPressure')
    expect([earned([yes]), earned([yes, no]), earned([yes, no, yesAgain])]).toEqual([4, null, 4])
  })

  describe('blood pressure from the health app (rulings of 27 December, section 6)', () => {
    const imported = (overrides: Partial<StoredHealthReading>) => reading({ id: 'z', marker: 'blood_pressure', measuredOn: '2026-12-05', measuredAt: '2026-12-05T07:00:00Z', savedAt: '2026-12-05T18:00:00Z', ...overrides })
    const waiting = imported({ inTargetRange: null })
    const typed = (measuredOn: string, inTargetRange: StoredHealthReading['inTargetRange'] = 'yes') => reading({ id: 'a', marker: 'blood_pressure', measuredOn, inTargetRange })
    const earned = (readings: StoredHealthReading[]) => componentEarned(scoreReadings(readings), 'healthNumbers', 'bloodPressure')

    it('33: a newer one without an answer changes nothing: the last answer still decides', () => {
      expect([earned([waiting]), earned([typed('2026-11-01'), waiting]), earned([typed('2026-11-01', 'no'), waiting])]).toEqual([null, 4, null])
      expect(latestHealthNumbers([typed('2026-11-01', 'no'), waiting], today).bloodPressure?.inTargetRange).toBe('no')
    })

    it('34: once answered it is the latest reading, whatever the answer', () => {
      expect((['yes', 'no', 'notSure'] as const).map((inTargetRange) => earned([typed('2026-11-01'), imported({ inTargetRange })]))).toEqual([4, null, null])
      expect(earned([typed('2026-11-01', 'no'), imported({})])).toBe(4)
    })

    it('35: one without an answer never makes the 12 months longer', () => {
      expect([earned([typed('2025-12-06'), waiting]), earned([typed('2025-12-05'), waiting])]).toEqual([4, null])
    })

    it('36: an answer counts from the day it is given, not from the day of the reading', () => {
      const answeredToday = imported({ measuredOn: '2026-12-04', measuredAt: '2026-12-04T07:00:00Z', savedAt: '2026-12-06T10:00:00Z', inTargetRange: 'no' })
      const readings = [typed('2026-11-01'), answeredToday]
      const yesterday = latestHealthNumbers(readings, '2026-12-05', { savedBy: new Date('2026-12-05T23:59:59.999Z') })
      expect([yesterday.bloodPressure?.inTargetRange, latestHealthNumbers(readings, today).bloodPressure?.inTargetRange]).toEqual(['yes', 'no'])
    })

    it('37: on one day the time of the reading decides, not when it was answered', () => {
      const morning = imported({ inTargetRange: 'yes' })
      const noon = typed('2026-12-05', 'no')
      expect(earned([morning, { ...noon, savedAt: '2026-12-05T12:00:00Z' }])).toBeNull()
      expect(earned([morning, { ...noon, savedAt: '2026-12-05T06:00:00Z' }])).toBe(4)
    })
  })
})

describe('latestHealthNumbers', () => {
  it('no readings: every component unmeasured', () => {
    expect(latestHealthNumbers([], today)).toEqual({ bloodPressure: null, bloodSugar: null, cholesterol: null, bloodSugarLeftOut: false })
  })

  it('a reading 365 days old still counts', () => {
    const numbers = latestHealthNumbers([reading({ id: 'a', marker: 'non_hdl_cholesterol', measuredOn: '2025-12-06' })], today)
    expect(numbers.cholesterol).toEqual({ measuredDaysAgo: 365, inTargetRange: 'yes' })
  })

  it('neither marker outranks the other: the later date wins either way round', () => {
    const ldlLater = latestHealthNumbers(
      [
        reading({ id: 'a', marker: 'non_hdl_cholesterol', measuredOn: '2026-10-01', inTargetRange: 'yes' }),
        reading({ id: 'b', marker: 'ldl_cholesterol', measuredOn: '2026-11-01', inTargetRange: 'no' }),
      ],
      today,
    )
    expect(ldlLater.cholesterol?.inTargetRange).toBe('no')
    const glucoseLater = latestHealthNumbers(
      [
        reading({ id: 'a', marker: 'hba1c', measuredOn: '2026-10-01', inTargetRange: 'no' }),
        reading({ id: 'b', marker: 'fasting_glucose', measuredOn: '2026-11-01', inTargetRange: 'yes' }),
      ],
      today,
    )
    expect(glucoseLater.bloodSugar?.inTargetRange).toBe('yes')
  })

  it('a later measured date wins over a later save', () => {
    const numbers = latestHealthNumbers(
      [
        reading({ id: 'a', marker: 'blood_pressure', measuredOn: '2026-11-30', savedAt: '2026-12-05T10:00:00Z', inTargetRange: 'no' }),
        reading({ id: 'b', marker: 'blood_pressure', measuredOn: '2026-12-01', savedAt: '2026-12-01T10:00:00Z', inTargetRange: 'yes' }),
      ],
      today,
    )
    expect(numbers.bloodPressure).toEqual({ measuredDaysAgo: 5, inTargetRange: 'yes' })
  })

  it('same date and save time: the record ID decides, whatever the order given', () => {
    const first = reading({ id: 'a', marker: 'hba1c', inTargetRange: 'no' })
    const second = reading({ id: 'b', marker: 'fasting_glucose', inTargetRange: 'yes' })
    expect(latestHealthNumbers([first, second], today).bloodSugar?.inTargetRange).toBe('yes')
    expect(latestHealthNumbers([second, first], today).bloodSugar?.inTargetRange).toBe('yes')
  })

  it('save times compare as instants, not as text', () => {
    const numbers = latestHealthNumbers(
      [
        reading({ id: 'a', marker: 'blood_pressure', savedAt: '2026-12-01T10:00:00+04:00', inTargetRange: 'yes' }),
        reading({ id: 'b', marker: 'blood_pressure', savedAt: '2026-12-01T07:00:00Z', inTargetRange: 'no' }),
      ],
      today,
    )
    expect(numbers.bloodPressure?.inTargetRange).toBe('no')
  })

  it('no "best of": an older "Yes" is ignored when the latest says "Not sure"', () => {
    const numbers = latestHealthNumbers(
      [
        reading({ id: 'a', marker: 'blood_pressure', measuredOn: '2026-11-01', inTargetRange: 'yes' }),
        reading({ id: 'b', marker: 'blood_pressure', measuredOn: '2026-12-01', inTargetRange: 'notSure' }),
      ],
      today,
    )
    expect(numbers.bloodPressure?.inTargetRange).toBe('notSure')
  })

  it('deleted readings never count; the latest live one does', () => {
    const numbers = latestHealthNumbers(
      [
        reading({ id: 'a', marker: 'blood_pressure', measuredOn: '2026-11-01', inTargetRange: 'yes' }),
        reading({ id: 'b', marker: 'blood_pressure', measuredOn: '2026-12-01', inTargetRange: 'no', deleted: true }),
      ],
      today,
    )
    expect(numbers.bloodPressure?.inTargetRange).toBe('yes')
  })

  it('a reading dated after the check-in day is ignored until its own day', () => {
    const readings = [
      reading({ id: 'a', marker: 'blood_pressure', measuredOn: '2026-11-01', inTargetRange: 'yes' }),
      reading({ id: 'b', marker: 'blood_pressure', measuredOn: '2026-12-07', inTargetRange: 'no' }),
    ]
    expect(latestHealthNumbers(readings, today).bloodPressure?.inTargetRange).toBe('yes')
    expect(latestHealthNumbers(readings, '2026-12-07').bloodPressure).toEqual({ measuredDaysAgo: 0, inTargetRange: 'no' })
  })

  it.each(['', '2026-12-6', '06/12/2026', '2026-02-30', '2026-13-01', 'not a day'])(
    'a today of "%s" is refused, not read as "everything unmeasured"',
    (badToday) => {
      expect(() => latestHealthNumbers([reading({ id: 'a', marker: 'blood_pressure' })], badToday)).toThrow(RangeError)
    },
  )

  it.each(['2026-02-30', '2026-11-31', '2026-13-01', '2026-1-5', ''])(
    'a reading measured on the impossible date "%s" is skipped; the next valid one counts',
    (badDay) => {
      const numbers = latestHealthNumbers(
        [
          reading({ id: 'a', marker: 'blood_pressure', measuredOn: '2026-11-01', inTargetRange: 'yes' }),
          reading({ id: 'b', marker: 'blood_pressure', measuredOn: badDay, inTargetRange: 'no' }),
        ],
        today,
      )
      expect(numbers.bloodPressure).toEqual({ measuredDaysAgo: 35, inTargetRange: 'yes' })
    },
  )

  it.each(['2026-12-01T08:10:00', '2026-12-01 08:10', 'later', ''])(
    'a save time without a time zone ("%s") ranks below one with a zone on the same day',
    (savedAt) => {
      const numbers = latestHealthNumbers(
        [
          reading({ id: 'b', marker: 'blood_pressure', savedAt, inTargetRange: 'no' }),
          reading({ id: 'a', marker: 'blood_pressure', savedAt: '2026-12-01T08:00:00Z', inTargetRange: 'yes' }),
        ],
        today,
      )
      expect(numbers.bloodPressure?.inTargetRange).toBe('yes')
    },
  )

  describe('a past day (savedBy): only readings saved by its end', () => {
    const savedBy = new Date('2026-12-06T18:59:59.999Z')
    const latestOf = (readings: StoredHealthReading[]) => latestHealthNumbers(readings, today, { savedBy }).bloodPressure

    it('one saved later never counts, whatever its date; up to that moment it does', () => {
      const yes = reading({ id: 'a', marker: 'blood_pressure', measuredOn: '2026-11-01' })
      expect(latestOf([yes, reading({ id: 'b', marker: 'blood_pressure', savedAt: '2026-12-06T19:00:00Z', inTargetRange: 'no' })])).toEqual({ measuredDaysAgo: 35, inTargetRange: 'yes' })
      expect(latestOf([yes, reading({ id: 'b', marker: 'blood_pressure', savedAt: '2026-12-06T22:59:59.999+04:00', inTargetRange: 'no' })])).toEqual({ measuredDaysAgo: 5, inTargetRange: 'no' })
    })

    it('one with an unreadable save time does not count', () => {
      expect(latestOf([reading({ id: 'a', marker: 'blood_pressure', savedAt: '2026-12-01T08:10:00' })])).toBeNull()
    })
  })

  describe('saved between midnight and 04:00 with the new date (step 1 rulings 5.7)', () => {
    // Local time on 7 December: still check-in day 6 December until 04:00.
    const at = (hours: number, minutes = 0) => new Date(2026, 11, 7, hours, minutes).toISOString()
    const night = reading({ id: 'a', marker: 'blood_pressure', measuredOn: '2026-12-07', savedAt: at(1) })
    const chosen = (readings: StoredHealthReading[], day = today) => latestHealthNumbers(readings, day).bloodPressure

    it('counts in the check-in day it was saved in; its date stays the calendar date', () => {
      expect(readingDayFor(night)).toBe('2026-12-06')
      expect(chosen([night])).toEqual({ measuredDaysAgo: -1, inTargetRange: 'yes' })
      expect(scoreReadings([night]).pillars.find(({ id }) => id === 'healthNumbers')?.measured).toBe(true)
      expect(chosen([night], '2026-12-07')).toEqual({ measuredDaysAgo: 0, inTargetRange: 'yes' })
    })

    it('two on the same day: the one saved later counts, whatever its answer or date', () => {
      const later = reading({ id: 'b', marker: 'blood_pressure', measuredOn: '2026-12-06', savedAt: at(2), inTargetRange: 'no' })
      expect(chosen([night, later])).toEqual({ measuredDaysAgo: 0, inTargetRange: 'no' })
    })

    it('any other reading dated after the check-in day waits for its own day', () => {
      expect(readingDayFor({ ...night, savedAt: at(4) })).toBe('2026-12-07')
      expect(chosen([{ ...night, savedAt: at(4) }])).toBeNull()
      expect(chosen([{ ...night, measuredOn: '2026-12-08' }])).toBeNull()
      expect(readingDayFor({ ...night, savedAt: 'unknown' })).toBe('2026-12-07')
    })

    describe('an older reading given the new date', () => {
      const saved = { ...night, savedAt: '2026-11-29T09:00:00Z' }

      it('changed at 01:00: counts at once, as a new one would', () => {
        expect(chosen([saved])).toBeNull()
        expect(chosen([{ ...saved, changedAt: at(1) }])).toEqual({ measuredDaysAgo: -1, inTargetRange: 'yes' })
      })

      it('changed at 14:00: counts on its date', () => {
        expect(readingDayFor({ ...saved, changedAt: at(14) })).toBe('2026-12-07')
      })

      it('a later write moves no reading saved that night: the save time goes first', () => {
        expect(readingDayFor({ ...night, changedAt: at(14) })).toBe('2026-12-06')
      })

      describe('with the check-in day its date was set on (RF-238)', () => {
        const changedAtNight = { ...saved, dateSetOn: '2026-12-06' }

        it('changed at 01:00: an upload or another edit at 14:00 moves nothing', () => {
          expect(readingDayFor({ ...changedAtNight, changedAt: at(1) })).toBe('2026-12-06')
          expect(readingDayFor({ ...changedAtNight, changedAt: at(14) })).toBe('2026-12-06')
          expect(chosen([{ ...changedAtNight, changedAt: at(14) }])).toEqual({ measuredDaysAgo: -1, inTargetRange: 'yes' })
        })

        // The same moments, read on a phone whose clock is now hours behind or ahead.
        it('after a flight it counts on the day it counted on before', () => {
          expect(readingDayFor({ ...night, savedAt: at(1), dateSetOn: '2026-12-07' })).toBe('2026-12-07')
          expect(readingDayFor({ ...night, savedAt: new Date(2026, 11, 6, 17).toISOString(), dateSetOn: '2026-12-06' })).toBe('2026-12-06')
          expect(readingDayFor({ ...night, savedAt: at(9), dateSetOn: '2026-12-06' })).toBe('2026-12-06')
        })

        it('an earlier date stays its own day', () => {
          expect(readingDayFor({ ...changedAtNight, measuredOn: '2026-12-01' })).toBe('2026-12-01')
        })

        it.each([[null], [undefined], ['2026-02-30'], ['soon']])('%s: the rule for older readings', (dateSetOn) => {
          expect(readingDayFor({ ...night, dateSetOn })).toBe('2026-12-06')
          expect(readingDayFor({ ...saved, changedAt: at(14), dateSetOn })).toBe('2026-12-07')
        })
      })

      it('the change time decides neither the order nor what a past day counts', () => {
        const first = reading({ id: 'a', marker: 'blood_pressure', savedAt: '2026-12-01T08:00:00Z', changedAt: '2026-12-05T08:00:00Z', inTargetRange: 'no' })
        const second = reading({ id: 'b', marker: 'blood_pressure', savedAt: '2026-12-01T09:00:00Z' })
        expect(chosen([first, second])?.inTargetRange).toBe('yes')
        const by = new Date('2026-12-02T00:00:00Z')
        expect(latestHealthNumbers([first], '2026-12-01', { savedBy: by }).bloodPressure?.inTargetRange).toBe('no')
      })
    })
  })

  it.each<[string, StoredHealthReading[], string | null]>([
    [
      'saved after midnight, before the one of the day before',
      [
        reading({ id: 'a', marker: 'blood_pressure', measuredOn: '2026-12-07', savedAt: new Date(2026, 11, 7, 1).toISOString(), inTargetRange: 'no' }),
        reading({ id: 'b', marker: 'blood_pressure', measuredOn: '2026-12-06', savedAt: new Date(2026, 11, 7, 2).toISOString() }),
      ],
      'b',
    ],
    [
      'two save times on one day',
      [reading({ id: 'b', marker: 'blood_pressure', savedAt: '2026-12-01T08:00:00Z' }), reading({ id: 'a', marker: 'blood_pressure', savedAt: '2026-12-01T08:10:00Z', inTargetRange: 'no' })],
      'a',
    ],
    ['a date after today', [reading({ id: 'a', marker: 'blood_pressure', measuredOn: '2026-12-08', inTargetRange: 'no' }), reading({ id: 'b', marker: 'blood_pressure' })], 'b'],
    ['equal times: the higher ID', [reading({ id: 'b', marker: 'blood_pressure', inTargetRange: 'no' }), reading({ id: 'a', marker: 'blood_pressure' })], 'b'],
    ['only a date after today', [reading({ id: 'a', marker: 'blood_pressure', measuredOn: '2026-12-08' })], null],
  ])('the screen shows the reading the score uses: %s', (_case, readings, id) => {
    const shown = latestReadingFor('bloodPressure', readings, today)
    expect(shown?.id ?? null).toBe(id)
    expect(latestHealthNumbers(readings, today).bloodPressure?.inTargetRange ?? null).toBe(shown?.inTargetRange ?? null)
  })

  describe('the day of a reading from the health app', () => {
    // Measured at 01:00 on 7 December: still check-in day 6 December.
    const at = (day: number, hours: number) => new Date(2026, 11, day, hours).toISOString()
    const night = reading({ id: 'a', marker: 'blood_pressure', measuredOn: '2026-12-07', measuredAt: at(7, 1), savedAt: at(7, 14), changedAt: at(8, 9) })

    it('before 04:00 it belongs to the check-in day before, whenever it was answered', () => {
      expect(readingDayFor(night)).toBe('2026-12-06')
      expect(readingDayFor({ ...night, measuredAt: at(7, 9) })).toBe('2026-12-07')
    })

    it('answered in the night after it: the time of the answer moves nothing', () => {
      expect(readingDayFor({ ...night, measuredAt: at(7, 9), savedAt: at(7, 2), changedAt: at(7, 2) })).toBe('2026-12-07')
    })

    it('after a flight, when its time falls on another date here: its own date', () => {
      expect(readingDayFor({ ...night, measuredAt: at(6, 20), savedAt: at(7, 2) })).toBe('2026-12-07')
    })

    it('a stored day of a date says nothing about it', () => {
      expect(readingDayFor({ ...night, measuredAt: at(7, 9), dateSetOn: '2026-12-06' })).toBe('2026-12-07')
    })

    it.each(['2026-12-01T08:10:00', 'soon'])('a time that can not be read ("%s"): its own date, below every other reading of that day', (measuredAt) => {
      const unreadable = reading({ id: 'b', marker: 'blood_pressure', measuredAt, savedAt: '2026-12-01T20:00:00Z', inTargetRange: 'no' })
      expect(readingDayFor(unreadable)).toBe('2026-12-01')
      expect(latestHealthNumbers([unreadable, reading({ id: 'a', marker: 'blood_pressure' })], today).bloodPressure?.inTargetRange).toBe('yes')
    })
  })

  it('latestReadingFor skips a reading without an answer, as the score does', () => {
    const waiting = reading({ id: 'b', marker: 'blood_pressure', measuredOn: '2026-12-05', inTargetRange: null })
    expect(latestReadingFor('bloodPressure', [reading({ id: 'a', marker: 'blood_pressure' }), waiting], today)?.id).toBe('a')
    expect(latestReadingFor('bloodPressure', [waiting], today)).toBeNull()
  })

  it('latestReadingFor gives the reading the score uses, also one with "No"', () => {
    const readings = [
      reading({ id: 'a', marker: 'hba1c', measuredOn: '2026-11-01' }),
      reading({ id: 'b', marker: 'fasting_glucose', measuredOn: '2026-12-01', inTargetRange: 'no' }),
      reading({ id: 'c', marker: 'hba1c', measuredOn: '2026-12-05', deleted: true }),
    ]
    expect(latestReadingFor('bloodSugar', readings, today)?.id).toBe('b')
    expect(latestReadingFor('cholesterol', readings, today)).toBeNull()
  })

  it('blood sugar left out (HN8): unmeasured whatever readings exist', () => {
    const result = scoreReadings([reading({ id: 'a', marker: 'hba1c' }), reading({ id: 'b', marker: 'blood_pressure' })], true)
    expect(componentEarned(result, 'healthNumbers', 'bloodSugar')).toBeNull()
    expect(componentEarned(result, 'healthNumbers', 'bloodPressure')).toBe(4)
  })
})

describe('isLaterReading: the order of two readings, with or without an answer', () => {
  const typed = { id: 'a', measuredOn: '2026-12-20', savedAt: '2026-12-20T18:00:00.000Z' }

  it('the day first, then the time it was measured (or saved), then the id', () => {
    expect(isLaterReading({ ...typed, measuredOn: '2026-12-21', savedAt: '2026-12-19T00:00:00.000Z' }, typed)).toBe(true)
    const imported = { ...typed, id: 'b', savedAt: '2026-12-27T09:00:00.000Z' }
    expect(isLaterReading({ ...imported, measuredAt: '2026-12-20T17:59:00.000Z' }, typed)).toBe(false)
    expect(isLaterReading({ ...imported, measuredAt: '2026-12-20T18:01:00.000Z' }, typed)).toBe(true)
    expect(isLaterReading({ ...typed, id: 'b' }, typed)).toBe(true)
    expect(isLaterReading(typed, { ...typed, id: 'b' })).toBe(false)
  })
})
