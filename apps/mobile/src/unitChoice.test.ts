import { unitsForRegion } from './measureUnits'
import { createUnitSetting, readUnitChoices } from './unitChoice'
import { lengthUnitKey, weightUnitKey } from './sync/localDataWipe'
import { createMemoryUnits } from './unitTestHarness'

describe('the unit setting', () => {
  it('without a choice follows the region, also when it changes, and stores nothing', async () => {
    const phone = { region: 'GB' }
    const setItem = jest.fn(async () => undefined)
    const setting = createUnitSetting({ store: { getItem: async () => null, setItem }, readNow: () => null, regionUnits: () => unitsForRegion(phone.region) })
    const heard = jest.fn()
    setting.onChange(heard)
    phone.region = 'US'
    await setting.refresh()
    expect(setting.units()).toEqual({ weight: 'lb', length: 'ftIn' })
    expect(heard).toHaveBeenCalledTimes(1)
    expect(setItem).not.toHaveBeenCalled()
  })

  it('keeps each choice apart: the other unit still follows the region', async () => {
    const { setting, items } = createMemoryUnits('US')
    await setting.chooseWeight('kg')
    expect(setting.units()).toEqual({ weight: 'kg', length: 'ftIn' })
    expect([...items]).toEqual([[weightUnitKey, 'kg']])
  })

  it('is there on the first frame after a restart, and an unknown value is no choice', () => {
    expect(createMemoryUnits('GB', { [weightUnitKey]: 'lb', [lengthUnitKey]: 'ells' }).setting.units()).toEqual({ weight: 'lb', length: 'cm' })
  })

  it('saves first: a failed save changes nothing, and the next one works', async () => {
    const { setting, storage } = createMemoryUnits()
    storage.isBroken = true
    await expect(setting.chooseWeight('lb')).rejects.toThrow()
    expect(setting.units().weight).toBe('kg')
    storage.isBroken = false
    await setting.chooseWeight('lb')
    expect(setting.units().weight).toBe('lb')
  })

  it('two quick taps: the last one stays, on the screen and in storage', async () => {
    const { setting, items } = createMemoryUnits()
    await Promise.all([setting.chooseWeight('lb'), setting.chooseWeight('kg')])
    expect([setting.units().weight, items.get(weightUnitKey)]).toEqual(['kg', 'kg'])
  })

  it('that could not be read at the start is read on the next return to the app', async () => {
    const setting = createUnitSetting({
      store: { getItem: async (key) => (key === weightUnitKey ? 'lb' : null), setItem: async () => undefined },
      readNow: () => {
        throw new Error('keychain')
      },
      regionUnits: () => unitsForRegion('GB'),
    })
    expect(setting.units()).toEqual({ weight: 'kg', length: 'cm' })
    await setting.refresh()
    expect(setting.units()).toEqual({ weight: 'lb', length: 'cm' })
  })

  it('after a wipe follows the region again', async () => {
    const { setting } = createMemoryUnits()
    await setting.chooseLength('ftIn')
    setting.forget()
    expect(setting.units()).toEqual({ weight: 'kg', length: 'cm' })
  })

  it('the export has null for no choice', async () => {
    expect(await readUnitChoices({ getItem: async (key) => (key === lengthUnitKey ? 'cm' : null) })).toEqual({ weight: null, length: 'cm' })
  })
})
