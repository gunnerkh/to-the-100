import { createHealthNumberSettingsRepository, createHealthNumbersRepository } from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import { areasOf, at, db, list, setUp, setUpScoreHistoryTests, start, today } from './scoreHistoryOnePhoneTestHarness'

// RF-283: a reading from the health app says only by its save time from which day it counted. So past scores follow its deletion
// from one day earlier, as a guess: a flight east can have moved that day. The guess must take nothing from, or add nothing to, a
// day the reading never counted on.
setUpScoreHistoryTests()

const savedOn = addDays(today, -1)
const dayBefore = addDays(today, -2)
const readings = () => createHealthNumbersRepository(db)
const stamp = (day: string, id = 'unused') => ({ updatedAt: at(day).toISOString(), newId: () => id })
const leaveOut = (isLeftOut: boolean, day: string) =>
  createHealthNumberSettingsRepository(db).saveSettings(isLeftOut ? { bloodSugarLeftOut: true, bloodSugarLeftOutOn: day } : { bloodSugarLeftOut: false }, stamp(day, 'settings'))
const saveBloodSugar = () =>
  readings().insertReading({ numberType: 'hba1c', value: 5.6, valueSecondary: null, unit: 'percent', measuredOn: '2026-11-20', inTargetRange: 'yes', source: 'manual' }, stamp(addDays(today, -5), 'sugar'))
const answerBloodPressure = async (day: string) => {
  const measuredAt = new Date(at(day).getTime() - 3_600_000).toISOString()
  await readings().settleImported({ readings: [{ measuredAt, measuredOn: day, systolic: 128, diastolic: 82 }], from: measuredAt, to: measuredAt, isAllowed: true }, stamp(day, 'pressure'))
  await readings().answerImported('pressure', 'yes', stamp(day))
}
const removeBloodPressure = (day: string) => readings().deleteReading('pressure', stamp(day))
const hasNumbers = async (day: string) => (await areasOf(day)).includes('healthNumbers')

it('"Leave blood sugar out" on the day of the save: the day before keeps Health numbers', async () => {
  await setUp()
  await saveBloodSugar()
  await start({ day: dayBefore })
  await answerBloodPressure(savedOn)
  await start({ day: savedOn })
  expect([await hasNumbers(dayBefore), await hasNumbers(savedOn)]).toEqual([true, true])
  await leaveOut(true, savedOn)
  await removeBloodPressure(savedOn)
  await start({ day: savedOn })
  await start()
  expect([await hasNumbers(dayBefore), await hasNumbers(savedOn), await hasNumbers(today)]).toEqual([true, false, false])
  expect(await list()).toEqual([])
})

it('"Count it again" on the day of the save: the day before gets no Health numbers', async () => {
  await setUp()
  await saveBloodSugar()
  await leaveOut(true, addDays(today, -4))
  await start({ day: dayBefore })
  await answerBloodPressure(savedOn)
  await start({ day: savedOn })
  expect([await hasNumbers(dayBefore), await hasNumbers(savedOn)]).toEqual([false, true])
  await leaveOut(false, savedOn)
  await removeBloodPressure(savedOn)
  await start({ day: savedOn })
  await start()
  expect([await hasNumbers(dayBefore), await hasNumbers(savedOn), await hasNumbers(today)]).toEqual([false, true, true])
  expect(await list()).toEqual([])
})

// The save time a phone reads one day later after the flight. With two real time zones: importedReadings.test.ts.
it('after a flight east: the day that did count it loses Health numbers', async () => {
  await setUp()
  await answerBloodPressure(dayBefore)
  await start({ day: dayBefore })
  expect(await hasNumbers(dayBefore)).toBe(true)
  await db.run("UPDATE health_numbers SET saved_at = ? WHERE id = 'pressure'", [at(savedOn).toISOString()])
  await removeBloodPressure(today)
  await start()
  expect(await hasNumbers(dayBefore)).toBe(false)
  expect(await list()).toEqual([])
})
