import { act } from '@testing-library/react-native'
import { createCheckInRepository, createHealthNumbersRepository, eraseHealthData, type CheckInAnswers, type CheckInSyncRecord, type SqlDatabase } from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import {
  type App,
  areasOf,
  changeAnswers,
  daysWithRow,
  db,
  deleted,
  deleteWeight,
  hold,
  latest,
  list,
  options,
  purposeOn,
  rowFromPhoneB,
  rowOf,
  scoresOf,
  settle,
  setUp,
  setUpScoreHistoryTests,
  six,
  start,
  today,
  typedWeight,
  withHealth,
  withoutHeight,
  yesterday,
} from './scoreHistoryOnePhoneTestHarness'

// Past scores after a deletion (RF-223; scoring spec 8.1): cleared sleep times, and the stored list of changes to follow.
setUpScoreHistoryTests()

describe('sleep times the person cleared', () => {
  const night = (day: string) => ({ sleepStart: new Date(`${addDays(day, -1)}T23:00:00`).toISOString(), sleepEnd: new Date(`${day}T06:30:00`).toISOString() })
  const noTimes = { sleepStart: null, sleepEnd: null }
  const saveNight = (days: readonly string[], times: Partial<CheckInAnswers> | ((day: string) => Partial<CheckInAnswers>)) => async (database: SqlDatabase) => {
    for (const day of days) await createCheckInRepository(database).saveAnswers(day, typeof times === 'function' ? times(day) : times, options)
  }
  // What the pull brings after the other phone changed the night.
  const pullNight = async (day: string, change: Partial<CheckInSyncRecord>) => {
    const checkIns = createCheckInRepository(db)
    const { id } = (await checkIns.loadDay(day))!
    const record = (await checkIns.getSyncRecords([id])).get(id)!
    await checkIns.putSyncRecords([{ ...record, deviceId: 'phone-b', ...change }])
  }
  // The fewest nights for Sleep.
  const fourNightsTo = (day: string) => [-3, -2, -1, 0].map((back) => addDays(day, back))

  it("today's: the number is gone, and so is today's row, without Health", async () => {
    // Without the alcohol answer and any drinks: 5 areas and Sleep.
    await setUp({ answers: { ...six, alcohol: null }, seed: saveNight(fourNightsTo(today), night) })
    await db.run('UPDATE checkins SET drinks = NULL')
    await start()
    expect(await areasOf(today)).toContain('sleep')
    expect((await rowOf(today)).measuredCount).toBe(6)
    await act(async () => latest!.answer(today, { ...noTimes, rested: null }))
    await settle()
    expect(latest!.score.status === 'ready' && latest!.score.result.score).toBeNull()
    expect(await daysWithRow()).toEqual([])
    await start()
    expect(await daysWithRow()).toEqual([])
  })

  it("yesterday's, on the other phone: yesterday loses Sleep and nothing else", async () => {
    await setUp({ seed: saveNight(fourNightsTo(yesterday), night) })
    await start({ day: yesterday })
    const before = (await rowOf(yesterday)).pillarFractions
    expect(before.sleep).toEqual(expect.any(Number))
    await pullNight(yesterday, { ...noTimes, sleepCleared: true })
    await start()
    const { sleep: _cleared, ...others } = before
    expect((await rowOf(yesterday)).pillarFractions).toEqual(others)
  })

  // Sleep came from Health, which is disconnected now.
  const disconnectAfterYesterday = async (seed?: (database: SqlDatabase) => Promise<void>) => {
    await setUp({ answers: withHealth, seed })
    await start({ day: yesterday })
    await changeAnswers({ healthConnection: null })
    return (await rowOf(yesterday)).pillarFractions.sleep
  }

  it('Health turned off and one of the 7 nights cleared: Sleep goes; a night before them changes nothing', async () => {
    const first = addDays(yesterday, -6)
    const eighth = addDays(yesterday, -7)
    const sleep = await disconnectAfterYesterday(saveNight([first, eighth], night))
    await saveNight([eighth], noTimes)(db)
    await start()
    expect((await rowOf(yesterday)).pillarFractions.sleep).toBe(sleep)
    await saveNight([first], noTimes)(db)
    await start()
    expect(await areasOf(yesterday)).not.toContain('sleep')
  })

  it('a night that never had times, here or on the other phone: Sleep stays', async () => {
    const sleep = await disconnectAfterYesterday()
    expect(sleep).toEqual(expect.any(Number))
    await saveNight([addDays(yesterday, -1)], noTimes)(db)
    await pullNight(yesterday, { ...noTimes, mood: 5 })
    await start()
    expect((await rowOf(yesterday)).pillarFractions.sleep).toBe(sleep)
  })

  it('cleared and then confirmed again, here or on the other phone: Sleep stays', async () => {
    const dayBefore = addDays(yesterday, -1)
    const sleep = await disconnectAfterYesterday(saveNight([dayBefore, yesterday], night))
    await saveNight([dayBefore], noTimes)(db)
    await saveNight([dayBefore], night)(db)
    await pullNight(yesterday, { ...noTimes, sleepCleared: true })
    await pullNight(yesterday, night(yesterday))
    await start()
    expect((await rowOf(yesterday)).pillarFractions.sleep).toBe(sleep)
  })

  describe('older days, the other phone, and after the app closed', () => {
    const older = addDays(today, -3)
    const cleared = { ...noTimes, sleepCleared: true }
    // Without the alcohol answer and any drinks Sleep is the sixth area, so a day without it has no score.
    const setUpSixWithSleep = async () => {
      await setUp({ answers: { ...six, alcohol: null }, seed: saveNight(fourNightsTo(older), night) })
      await db.run('UPDATE checkins SET drinks = NULL')
    }

    it('a night 3 days ago: every day since loses Sleep and nothing else, and the list is empty again', async () => {
      await setUp({ seed: saveNight([addDays(older, -3), addDays(older, -2), addDays(older, -1), older, addDays(older, 1)], night) })
      for (const day of [addDays(older, -1), older, addDays(older, 1), yesterday]) await start({ day })
      const before = await rowOf(older)
      const dayBefore = await rowOf(addDays(older, -1))
      expect(before.pillarFractions.sleep).toEqual(expect.any(Number))
      for (const day of [older, addDays(older, 1)]) await pullNight(day, cleared)
      expect(await list()).toEqual([`sleepCleared ${older}`, `sleepCleared ${addDays(older, 1)}`])
      await start()
      const { sleep: _cleared, ...others } = before.pillarFractions
      expect((await rowOf(older)).pillarFractions).toEqual(others)
      expect(await areasOf(addDays(older, 1))).not.toContain('sleep')
      expect(await rowOf(addDays(older, -1))).toEqual(dayBefore)
      expect(await list()).toEqual([])
    })

    it('pulled after that day was scored, app opened a day later: the day is scored again', async () => {
      const dayBefore = addDays(yesterday, -1)
      await setUp({ seed: saveNight(fourNightsTo(dayBefore), night) })
      await start({ day: dayBefore })
      await start({ day: yesterday })
      expect(await areasOf(dayBefore)).toContain('sleep')
      await pullNight(dayBefore, cleared)
      await start()
      expect(await areasOf(dayBefore)).not.toContain('sleep')
    })

    it('pulled while the app is open: older days, yesterday and today follow at once', async () => {
      await setUp({ seed: saveNight(fourNightsTo(older), night) })
      await start({ day: older })
      await start({ day: yesterday })
      const app = await start()
      for (const day of [older, yesterday, today]) expect(await areasOf(day)).toContain('sleep')
      await pullNight(older, cleared)
      // A score worked out before the check-ins are read again doesn't take it off the list.
      await act(async () => latest!.answer(today, { mood: 5 }))
      await settle()
      expect(await list()).toEqual([`sleepCleared ${older}`])
      await act(async () => app.checkInChanges.notify())
      await settle()
      for (const day of [older, yesterday, today]) expect(await areasOf(day)).not.toContain('sleep')
      expect(await list()).toEqual([])
    })

    it("another phone's rows below 6 areas go, an older one stays", async () => {
      await setUpSixWithSleep()
      const eighth = addDays(older, -1)
      for (const day of [eighth, older, yesterday, today]) await rowFromPhoneB(day)
      await start()
      expect(await daysWithRow()).toEqual([eighth, older, yesterday, today])
      await pullNight(older, cleared)
      await start()
      expect(await daysWithRow()).toEqual([eighth])
      expect(await list()).toEqual([])
    })

    it('the whole check-in deleted on the other phone, with Health turned off: Sleep goes', async () => {
      const dayBefore = addDays(yesterday, -1)
      await disconnectAfterYesterday(saveNight([dayBefore], night))
      expect(await areasOf(yesterday)).toContain('sleep')
      await pullNight(dayBefore, { ...noTimes, deleted: true })
      await start()
      expect(await areasOf(yesterday)).not.toContain('sleep')
    })

    it('cleared and then confirmed with other times: Sleep comes from the new ones', async () => {
      await setUp({ seed: saveNight(fourNightsTo(older), night) })
      await start({ day: older })
      const before = (await rowOf(older)).pillarFractions
      await pullNight(older, cleared)
      await pullNight(older, { ...night(older), sleepEnd: new Date(`${older}T00:30:00`).toISOString() })
      await start()
      const { sleep, ...others } = (await rowOf(older)).pillarFractions
      expect(sleep).toEqual(expect.any(Number))
      expect(sleep).not.toBe(before.sleep)
      expect({ ...others, sleep: before.sleep }).toEqual(before)
      expect(await list()).toEqual([])
    })

    it("cleared and then confirmed again: no proof against another phone's row", async () => {
      await setUp({ answers: withoutHeight, seed: saveNight(fourNightsTo(older), night) })
      await db.run('UPDATE checkins SET drinks = NULL')
      await changeAnswers({ alcohol: null })
      for (const day of [older, today]) await rowFromPhoneB(day)
      await pullNight(older, cleared)
      await pullNight(older, night(older))
      await start()
      expect(await daysWithRow()).toEqual([older, today])
      expect(await list()).toEqual([])
    })
  })
})

describe('the list of changes to follow', () => {
  const weighed = addDays(today, -6)
  const weighedAnswers = { ...six, profile: { ...six.profile!, weightKg: null } }
  // Body comes from one typed weight, Purpose makes a seventh area, so a day without Body still has a score.
  const seedTwoDays = async () => {
    await setUp({ answers: weighedAnswers, seed: async (database) => {
      await typedWeight(weighed)(database)
      await purposeOn(addDays(today, -10))(database)
    } })
    for (const day of [yesterday, today]) await start({ day })
    expect(await areasOf(yesterday)).toContain('body')
  }
  const savedDays = (app: App) => jest.spyOn(scoresOf(app), 'save')

  it("31: a past day's write fails, then today's: the change waits, and the next pass finishes it", async () => {
    await seedTwoDays()
    await deleteWeight(weighed)
    await start({ prepare: (app) => void savedDays(app).mockRejectedValueOnce(new Error('disk')) })
    expect(await areasOf(yesterday)).toContain('body')
    expect(await areasOf(today)).not.toContain('body')
    expect(await list()).toEqual([`weightDeleted ${weighed}`])
    await act(async () => latest!.answer(today, { mood: 4 }))
    await settle()
    expect(await areasOf(yesterday)).not.toContain('body')
    expect(await list()).toEqual([])
  })

  it("31: today's write fails: the change waits too", async () => {
    await seedTwoDays()
    await deleteWeight(weighed)
    await start({ prepare: (app) => void jest.spyOn(app.scoreRepository, 'saveShownScore').mockRejectedValueOnce(new Error('disk')) })
    expect(await areasOf(yesterday)).not.toContain('body')
    expect(await list()).toEqual([`weightDeleted ${weighed}`])
    await act(async () => latest!.answer(today, { mood: 4 }))
    await settle()
    expect(await list()).toEqual([])
  })

  it('32: added again while a pass runs: it stays', async () => {
    await seedTwoDays()
    await deleteWeight(weighed)
    let release = () => undefined as void
    await start({
      prepare: (app) => {
        const { held, release: open } = hold(scoresOf(app).save)
        release = open
        savedDays(app).mockImplementationOnce(held)
      },
    })
    await deleted('weightDeleted', weighed)
    release()
    await settle()
    expect(await areasOf(yesterday)).not.toContain('body')
    expect(await list()).toEqual([`weightDeleted ${weighed}`])
  })

  it('33: once followed, the next tap writes no past day, and the next start only yesterday', async () => {
    await seedTwoDays()
    await deleteWeight(weighed)
    const app = await start()
    expect(await list()).toEqual([])
    const save = savedDays(app)
    await act(async () => latest!.answer(today, { mood: 5 }))
    await settle()
    expect(save).not.toHaveBeenCalled()
    let saveAtNextStart: jest.SpyInstance | null = null
    await start({ prepare: (next) => void (saveAtNextStart = savedDays(next)) })
    expect(saveAtNextStart!.mock.calls.map(([day]) => day)).toEqual([yesterday])
  })

  it('34: a health erase removes it, and a pass that runs during the erase writes and removes nothing', async () => {
    await seedTwoDays()
    await deleteWeight(weighed)
    let release = () => undefined as void
    await start({
      prepare: (app) => {
        const { held, release: open } = hold(scoresOf(app).noteAnswers)
        release = open
        jest.spyOn(scoresOf(app), 'noteAnswers').mockImplementationOnce(held)
      },
    })
    await eraseHealthData(db, { at: options.updatedAt, serverErasePending: false })
    const after = await db.getAll('SELECT * FROM score_snapshots')
    expect(await list()).toEqual([])
    release()
    await settle()
    expect(await db.getAll('SELECT * FROM score_snapshots')).toEqual(after)
    expect(await list()).toEqual([])
  })

  describe('37: the readings are read again during a pass', () => {
    // Body is the sixth area, so without it the rows would go; a reading is saved while the pass waits, and can't be read.
    const seedSixth = async () => {
      await setUp({ answers: weighedAnswers, seed: typedWeight(weighed) })
      for (const day of [yesterday, today]) await start({ day })
      await deleteWeight(weighed)
    }
    const replaceReadings = async (app: App) => {
      jest.spyOn(app.readings, 'listReadings').mockRejectedValue(new Error('disk'))
      await createHealthNumbersRepository(db).insertReading({ numberType: 'blood_pressure', value: 131, valueSecondary: 83, unit: 'mmHg', measuredOn: yesterday, inTargetRange: 'yes', source: 'manual' }, options)
      await act(async () => app.readingChanges.notify())
      await settle()
    }

    it('before the past days: no row is written or removed, and the change waits', async () => {
      await seedSixth()
      let release = () => undefined as void
      const app = await start({
        prepare: (next) => {
          const { held, release: open } = hold(scoresOf(next).noteAnswers)
          release = open
          jest.spyOn(scoresOf(next), 'noteAnswers').mockImplementationOnce(held)
        },
      })
      await replaceReadings(app)
      release()
      await settle()
      expect(await daysWithRow()).toEqual([yesterday, today])
      expect(await list()).toEqual([`weightDeleted ${weighed}`, `readingArrived ${today}`])
    })

    // The next read of that day's row waits until released.
    const holdRowOf = (heldDay: string) => {
      const state = { isHeld: false, release: () => undefined as void }
      const prepare = ({ scoreRepository }: App) => {
        const read = scoreRepository.listScoreSnapshots
        const { held, release } = hold(read)
        state.release = release
        jest.spyOn(scoreRepository, 'listScoreSnapshots').mockImplementation(async (from, to) => {
          if (state.isHeld || from !== heldDay || to !== heldDay) return read(from, to)
          state.isHeld = true
          return held(from, to)
        })
      }
      return { state, prepare }
    }

    it("while yesterday's row is looked at: it stays, and the change waits", async () => {
      await seedSixth()
      const { state, prepare } = holdRowOf(yesterday)
      const app = await start({ prepare })
      expect(state.isHeld).toBe(true)
      await replaceReadings(app)
      state.release()
      await settle()
      expect(await daysWithRow()).toEqual([yesterday, today])
      expect(await list()).toEqual([`weightDeleted ${weighed}`, `readingArrived ${today}`])
    })

    it("while today's row is looked at: it stays", async () => {
      await setUp()
      await start()
      await db.run('UPDATE profile SET height_cm = NULL')
      const { state, prepare } = holdRowOf(today)
      const app = await start({ prepare })
      expect(state.isHeld).toBe(true)
      await replaceReadings(app)
      state.release()
      await settle()
      expect(await daysWithRow()).toEqual([today])
    })
  })

  describe('a list that cannot be read', () => {
    const breakList = () => db.run("INSERT INTO sync_state (key, value) VALUES ('scoreSnapshots.changes', 'not json') ON CONFLICT (key) DO UPDATE SET value = excluded.value")

    it("lowers and removes no row another phone wrote; this phone's own rows are worked out again, 7 days back at most", async () => {
      await setUp({ answers: withoutHeight, seed: purposeOn(addDays(today, -20)) })
      const own = addDays(today, -3)
      const old = addDays(today, -8)
      for (const day of [old, own]) await start({ day })
      await db.run("UPDATE score_snapshots SET pillar_fractions = json_set(pillar_fractions, '$.body', 1), measured_count = 7")
      const oldBefore = await rowOf(old)
      for (const day of [addDays(today, -2), yesterday, today]) await rowFromPhoneB(day)
      const others = await Promise.all([addDays(today, -2), yesterday].map(rowOf))
      // Body isn't measured here any more, and the height was changed today: without the list the row keeps it.
      await breakList()
      await start()
      expect(await areasOf(own)).not.toContain('body')
      expect(await rowOf(old)).toEqual(oldBefore)
      expect(await rowOf(addDays(today, -2))).toEqual(others[0])
      expect(await daysWithRow()).toEqual([old, own, addDays(today, -2), yesterday, today])
      // Every start scores yesterday again; the unreadable list alone may not take its row.
      expect((await rowOf(yesterday)).score).toEqual(expect.any(Number))
      expect(await list()).toEqual([])
    })

    it("a night may have been cleared: with Health turned off, only this phone's own rows lose Sleep", async () => {
      await setUp({ answers: withHealth })
      const own = addDays(today, -3)
      const other = addDays(today, -2)
      await start({ day: own })
      await rowFromPhoneB(other)
      const before = await rowOf(other)
      await changeAnswers({ healthConnection: null })
      await breakList()
      await start()
      expect(await areasOf(own)).not.toContain('sleep')
      expect(await rowOf(other)).toEqual(before)
    })
  })
})
