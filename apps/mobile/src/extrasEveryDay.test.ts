import { extraBadgesFor } from './extraBadges'
import { createExtrasEveryDaySetting, readExtrasEveryDay } from './extrasEveryDay'
import { createMemoryExtras } from './extrasTestHarness'
import { extrasEveryDayKey } from './sync/localDataWipe'

describe('the setting "Show Extras every day"', () => {
  it('is off at first and stores nothing; only "on" turns it on', () => {
    const { setting, items } = createMemoryExtras()
    expect(setting.isOn()).toBe(false)
    expect(items.size).toBe(0)
    expect(createMemoryExtras({ [extrasEveryDayKey]: 'on' }).setting.isOn()).toBe(true)
    for (const stored of ['off', 'true', '1', '']) expect(createMemoryExtras({ [extrasEveryDayKey]: stored }).setting.isOn()).toBe(false)
  })

  it('saves first: a failed save changes nothing and tells nobody, and the next one works', async () => {
    const { setting, items, storage } = createMemoryExtras()
    const heard = jest.fn()
    setting.onChange(heard)
    storage.isBroken = true
    await expect(setting.turn(true)).rejects.toThrow()
    expect([setting.isOn(), heard.mock.calls.length]).toEqual([false, 0])
    storage.isBroken = false
    await setting.turn(true)
    expect([setting.isOn(), heard.mock.calls.length, items.get(extrasEveryDayKey)]).toEqual([true, 1, 'on'])
  })

  it('two quick taps: the last one stays, in the app and in storage', async () => {
    const { setting, items } = createMemoryExtras()
    await Promise.all([setting.turn(true), setting.turn(false)])
    expect([setting.isOn(), items.get(extrasEveryDayKey)]).toEqual([false, 'off'])
  })

  it('that could not be read at the start is read on the next return to the app', async () => {
    const setting = createExtrasEveryDaySetting({
      store: { getItem: async () => 'on', setItem: async () => undefined },
      readNow: () => {
        throw new Error('keychain')
      },
    })
    expect(setting.isOn()).toBe(false)
    await setting.refresh()
    expect(setting.isOn()).toBe(true)
  })

  it('after a wipe is off again', () => {
    const { setting } = createMemoryExtras({ [extrasEveryDayKey]: 'on' })
    const heard = jest.fn()
    setting.onChange(heard)
    setting.forget()
    expect([setting.isOn(), heard.mock.calls.length]).toEqual([false, 1])
  })

  it('the export reads it', async () => {
    expect(await readExtrasEveryDay({ getItem: async () => 'on' })).toBe(true)
    expect(await readExtrasEveryDay({ getItem: async () => null })).toBe(false)
  })
})

describe('the days of each Extra', () => {
  it("come in the check-in's order, never by number, and only for ticked ones", () => {
    const days = [{ extras: ['adventure', 'hobby'] }, null, { extras: null }, { extras: ['adventure', 'waterGoal'] }, { extras: ['adventure'] }]
    expect(extraBadgesFor(days)).toEqual([
      { extra: 'waterGoal', days: 1 },
      { extra: 'hobby', days: 1 },
      { extra: 'adventure', days: 3 },
    ])
  })

  it('a day counts once, and an Extra this build does not know has no badge', () => {
    expect(extraBadgesFor([{ extras: ['sauna', 'sauna', 'moonWalk'] }])).toEqual([{ extra: 'sauna', days: 1 }])
    expect(extraBadgesFor([])).toEqual([])
  })
})
