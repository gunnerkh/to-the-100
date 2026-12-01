import { createAppLockMachine, type DeviceAuth } from './appLock'
import {
  createFakeableDeviceAuth,
  deserializeAppLockFake,
  deviceAuthFor,
  parseAppLockFakeLink,
  serializeAppLockFake,
  type AppLockFakeLink,
} from './appLockFake'
import { createFakeAppLock } from './appLockTestHarness'

// tothe100://debug/app-lock-fake (Malik's L1): Maestro can't answer Face ID, so a seeded development build can.

const realAuth = (): DeviceAuth & { calls: string[] } => {
  const calls: string[] = []
  return {
    calls,
    hasScreenLock: async () => {
      calls.push('hasScreenLock')
      return true
    },
    authenticate: async () => {
      calls.push('authenticate')
      return 'success'
    },
  }
}

describe('parseAppLockFakeLink', () => {
  it.each([
    [{ auth: 'succeed', screenLock: 'set' }, { auth: 'succeed', hasScreenLock: true }],
    [{ auth: 'cancel', screenLock: 'set' }, { auth: 'cancel', hasScreenLock: true }],
    [{ auth: 'cancelAutomatic', screenLock: 'none' }, { auth: 'cancelAutomatic', hasScreenLock: false }],
  ])('reads %j', (params, link) => {
    expect(parseAppLockFakeLink(params)).toEqual(link)
  })

  it.each([
    [{}],
    [{ auth: 'succeed' }],
    [{ screenLock: 'set' }],
    [{ auth: 'maybe', screenLock: 'set' }],
    [{ auth: 'succeed', screenLock: 'sometimes' }],
    [{ auth: ['succeed', 'cancel'], screenLock: 'set' }],
    // Never fakes time away: there is no such parameter.
    [{ auth: 'succeed', screenLock: 'set', awaySeconds: '60' }],
  ])('refuses %j', (params) => {
    expect(parseAppLockFakeLink(params)).toBeNull()
  })
})

describe('the stored fake', () => {
  it('round-trips, and anything unreadable is no fake', () => {
    const link: AppLockFakeLink = { auth: 'cancelAutomatic', hasScreenLock: true }
    expect(deserializeAppLockFake(serializeAppLockFake(link))).toEqual(link)
    expect(deserializeAppLockFake(null)).toBeNull()
    expect(deserializeAppLockFake('not json')).toBeNull()
    expect(deserializeAppLockFake('{"auth":"succeed"}')).toBeNull()
  })
})

describe('deviceAuthFor', () => {
  it('only a seeded development build reads the fake', async () => {
    const real = realAuth()
    const readFake = jest.fn(async (): Promise<AppLockFakeLink | null> => ({ auth: 'cancel', hasScreenLock: true }))
    expect(deviceAuthFor({ isDev: false, seedFlag: '1' }, real, readFake)).toBe(real)
    expect(deviceAuthFor({ isDev: true, seedFlag: undefined }, real, readFake)).toBe(real)
    expect(readFake).not.toHaveBeenCalled()
    const seeded = deviceAuthFor({ isDev: true, seedFlag: '1' }, real, readFake)
    expect(await seeded.authenticate('Unlock')).toBe('cancelled')
    expect(real.calls).toEqual([])
  })

  it('without a stored fake, the real prompt answers', async () => {
    const real = realAuth()
    const auth = createFakeableDeviceAuth(real, async () => null)
    expect(await auth.hasScreenLock()).toBe(true)
    expect(await auth.authenticate('Unlock')).toBe('success')
    expect(real.calls).toEqual(['hasScreenLock', 'authenticate'])
  })

  it('screenLock=none: no screen lock, and every prompt says so', async () => {
    const auth = createFakeableDeviceAuth(realAuth(), async () => ({ auth: 'succeed', hasScreenLock: false }))
    expect(await auth.hasScreenLock()).toBe(false)
    expect(await auth.authenticate('Unlock')).toBe('noScreenLock')
  })
})

describe('the fake drives the real app lock', () => {
  const lockWith = async (link: AppLockFakeLink) => {
    const fake = createFakeAppLock({ isOn: true })
    const services = { ...fake.services, deviceAuth: createFakeableDeviceAuth(realAuth(), async () => link) }
    const snapshots: { isLocked: boolean; isStillLocked: boolean }[] = []
    const machine = createAppLockMachine(services, () => 'Unlock', (snapshot) => snapshots.push(snapshot))
    await machine.start()
    return { machine, last: () => snapshots.at(-1) }
  }

  it('cancelAutomatic: the automatic prompt is cancelled ("Still locked"), Unlock then succeeds', async () => {
    const { machine, last } = await lockWith({ auth: 'cancelAutomatic', hasScreenLock: true })
    expect(last()).toMatchObject({ isLocked: true, isStillLocked: true })
    await machine.unlock()
    expect(last()).toMatchObject({ isLocked: false })
  })

  it('cancel: stays locked after Unlock too', async () => {
    const { machine, last } = await lockWith({ auth: 'cancel', hasScreenLock: true })
    await machine.unlock()
    expect(last()).toMatchObject({ isLocked: true, isStillLocked: true })
  })

  it('succeed: unlocks by itself', async () => {
    const { last } = await lockWith({ auth: 'succeed', hasScreenLock: true })
    expect(last()).toMatchObject({ isLocked: false })
  })
})
