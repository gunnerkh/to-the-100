import {
  authOutcomeForError,
  createAppLockMachine,
  createAwayTracker,
  isAwayLongEnough,
  readAppLockSetting,
  writeAppLockSetting,
  type AppLockSnapshot,
  type ClockReading,
} from './appLock'
import { createFakeAppLock } from './appLockTestHarness'
import { appLockGraceSeconds } from './consts'
import { appLockSettingKey } from './sync'

// F15 app lock (decision 52; other-screens "App lock"; story PD5): when it locks, and what the lock does.

const at = (seconds: number, monotonicSeconds = seconds): ClockReading => ({ wallMs: 1_000_000 + seconds * 1000, monotonicMs: monotonicSeconds * 1000 })

describe('isAwayLongEnough (decision 52: 60 seconds)', () => {
  it('59 seconds away: no lock; 60 seconds: lock', () => {
    expect(appLockGraceSeconds).toBe(60)
    expect(isAwayLongEnough(at(0), at(59))).toBe(false)
    expect(isAwayLongEnough(at(0), at(59.9))).toBe(false)
    expect(isAwayLongEnough(at(0), at(60))).toBe(true)
    expect(isAwayLongEnough(at(0), at(3600))).toBe(true)
  })

  it('locks when the time away cannot be measured: the clock went back, or shows less than the monotonic clock', () => {
    expect(isAwayLongEnough(at(100), at(90, 110))).toBe(true)
    expect(isAwayLongEnough(at(0, 0), at(10, 30))).toBe(true)
    expect(isAwayLongEnough(at(0), { wallMs: Number.NaN, monotonicMs: 0 })).toBe(true)
  })

  it('a small disagreement between the clocks is not a moved clock', () => {
    expect(isAwayLongEnough(at(0, 0), at(10, 11))).toBe(false)
  })

  it('a phone asleep (monotonic clock paused) still locks on the wall clock', () => {
    expect(isAwayLongEnough(at(0, 0), at(300, 5))).toBe(true)
  })
})

describe('createAwayTracker', () => {
  const trackerAt = () => {
    let now = at(0)
    const tracker = createAwayTracker(() => now)
    return { tracker, moveTo: (reading: ClockReading) => (now = reading) }
  }

  it('counts from the moment the app went to the background', () => {
    const { tracker, moveTo } = trackerAt()
    expect(tracker.change('inactive')).toBe(false)
    expect(tracker.change('background')).toBe(false)
    moveTo(at(59))
    expect(tracker.change('active')).toBe(false)
    expect(tracker.change('background')).toBe(false)
    moveTo(at(119))
    expect(tracker.change('active')).toBe(true)
  })

  it('Control Centre, the notification shade or a call banner (inactive only) never lock, however long', () => {
    const { tracker, moveTo } = trackerAt()
    expect(tracker.change('inactive')).toBe(false)
    moveTo(at(120))
    expect(tracker.change('active')).toBe(false)
  })

  it('a second background does not restart the time away', () => {
    const { tracker, moveTo } = trackerAt()
    tracker.change('background')
    moveTo(at(40))
    tracker.change('background')
    moveTo(at(61))
    expect(tracker.change('active')).toBe(true)
  })

  it('reset forgets the time away (after a successful unlock)', () => {
    const { tracker, moveTo } = trackerAt()
    tracker.change('background')
    moveTo(at(120))
    tracker.reset()
    expect(tracker.change('active')).toBe(false)
  })
})

describe('the setting in secure storage', () => {
  it('is on only with the stored "on"; off removes the key (the F12 wipe removes it too)', async () => {
    const { services, secure } = createFakeAppLock()
    expect(await readAppLockSetting(services.store)).toBe(false)
    await writeAppLockSetting(services.store, true)
    expect(secure.get(appLockSettingKey)).toBe('on')
    expect(appLockSettingKey).toBe('tothe100.app-lock.v1')
    expect(await readAppLockSetting(services.store)).toBe(true)
    await writeAppLockSetting(services.store, false)
    expect(secure.has(appLockSettingKey)).toBe(false)
  })
})

describe('authOutcomeForError', () => {
  it.each([
    ['user_cancel', 'cancelled'],
    ['system_cancel', 'cancelled'],
    ['app_cancel', 'cancelled'],
    ['passcode_not_set', 'noScreenLock'],
    ['not_enrolled', 'noScreenLock'],
    ['lockout', 'failed'],
    ['authentication_failed', 'failed'],
  ])('%s is %s', (error, outcome) => {
    expect(authOutcomeForError(error)).toBe(outcome)
  })
})

const machineWith = (options: Parameters<typeof createFakeAppLock>[0] = {}) => {
  const fake = createFakeAppLock(options)
  const snapshots: AppLockSnapshot[] = []
  const machine = createAppLockMachine(fake.services, () => 'Unlock', (snapshot) => snapshots.push(snapshot))
  const last = (): AppLockSnapshot => {
    const snapshot = snapshots.at(-1)
    if (!snapshot) throw new Error('no snapshot yet')
    return snapshot
  }
  return { ...fake, machine, last }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('createAppLockMachine', () => {
  it('off by default: a cold start shows the app, with no prompt', async () => {
    const { machine, last, prompts } = machineWith()
    await machine.start()
    expect(last()).toMatchObject({ setting: 'off', isLocked: false })
    expect(prompts).toEqual([])
  })

  it('on: a cold start always locks and opens the prompt once by itself', async () => {
    const { machine, last, prompts } = machineWith({ isOn: true })
    await machine.start()
    expect(prompts).toEqual(['Unlock'])
    expect(last()).toMatchObject({ setting: 'on', isLocked: false })
  })

  it('a cancelled prompt leaves it locked with the "Still locked" line; Unlock opens the prompt again', async () => {
    const { machine, last, prompts, outcomes } = machineWith({ isOn: true })
    outcomes.push('cancelled')
    await machine.start()
    expect(last()).toMatchObject({ isLocked: true, isStillLocked: true })
    expect(prompts).toHaveLength(1)
    await machine.unlock()
    expect(prompts).toHaveLength(2)
    expect(last()).toMatchObject({ isLocked: false, isStillLocked: false })
  })

  it('away 59 seconds: no lock; 60 seconds: lock and one prompt', async () => {
    const { machine, last, prompts, outcomes, advance } = machineWith({ isOn: true })
    await machine.start()
    machine.appStateChanged('inactive')
    machine.appStateChanged('background')
    advance(59_000)
    machine.appStateChanged('active')
    await settle()
    expect(last().isLocked).toBe(false)
    expect(prompts).toHaveLength(1)

    outcomes.push('cancelled')
    machine.appStateChanged('background')
    advance(60_000)
    machine.appStateChanged('active')
    await settle()
    expect(last()).toMatchObject({ isLocked: true, isStillLocked: true })
    expect(prompts).toHaveLength(2)
  })

  it('a clock moved back while away locks', async () => {
    const { machine, last, outcomes, advance } = machineWith({ isOn: true })
    await machine.start()
    outcomes.push('cancelled')
    machine.appStateChanged('background')
    advance(10_000)
    advance(-30_000, { wallOnly: true })
    machine.appStateChanged('active')
    await settle()
    expect(last().isLocked).toBe(true)
  })

  it('the privacy cover shows while app lock is on and the app is not in front, never while off', async () => {
    const on = machineWith({ isOn: true })
    await on.machine.start()
    on.machine.appStateChanged('inactive')
    expect(on.last().isCovered).toBe(true)
    on.machine.appStateChanged('active')
    await settle()
    expect(on.last().isCovered).toBe(false)

    const off = machineWith()
    await off.machine.start()
    off.machine.appStateChanged('background')
    expect(off.last().isCovered).toBe(false)
  })

  it('a phone whose screen lock was removed turns app lock off with the one-time notice', async () => {
    const { machine, last, secure, prompts } = machineWith({ isOn: true, hasScreenLock: false })
    await machine.start()
    expect(last()).toMatchObject({ setting: 'off', isLocked: false, showsTurnedOffNotice: true })
    expect(secure.has(appLockSettingKey)).toBe(false)
    expect(prompts).toEqual([])
    machine.dismissTurnedOffNotice()
    expect(last().showsTurnedOffNotice).toBe(false)
  })

  it('checks the screen lock again on a quick return, and turns off when it is gone', async () => {
    const { machine, last, setHasScreenLock } = machineWith({ isOn: true })
    await machine.start()
    machine.appStateChanged('background')
    setHasScreenLock(false)
    machine.appStateChanged('active')
    await settle()
    expect(last()).toMatchObject({ setting: 'off', showsTurnedOffNotice: true })
  })

  describe('the toggle', () => {
    it('turning on asks for the phone authentication once; cancelled means unchanged', async () => {
      const { machine, last, secure, prompts, outcomes } = machineWith()
      await machine.start()
      outcomes.push('cancelled')
      expect(await machine.setEnabled(true, 'App lock')).toBe('cancelled')
      expect(secure.has(appLockSettingKey)).toBe(false)
      expect(await machine.setEnabled(true, 'App lock')).toBe('changed')
      expect(prompts).toEqual(['App lock', 'App lock'])
      expect(last().setting).toBe('on')
      expect(secure.get(appLockSettingKey)).toBe('on')
    })

    it('turning off asks too; cancelled keeps it on', async () => {
      const { machine, last, secure, outcomes } = machineWith({ isOn: true })
      await machine.start()
      outcomes.push('failed')
      expect(await machine.setEnabled(false, 'App lock')).toBe('cancelled')
      expect(last().setting).toBe('on')
      expect(await machine.setEnabled(false, 'App lock')).toBe('changed')
      expect(secure.has(appLockSettingKey)).toBe(false)
      expect(last().setting).toBe('off')
    })

    it('without a screen lock it stays off: needsScreenLock, and no prompt', async () => {
      const { machine, last, prompts } = machineWith({ hasScreenLock: false })
      await machine.start()
      expect(await machine.setEnabled(true, 'App lock')).toBe('needsScreenLock')
      expect(prompts).toEqual([])
      expect(last()).toMatchObject({ setting: 'off', hasScreenLock: false })
    })
  })

  describe('confirmIdentity (before a delete or the export)', () => {
    it('app lock off: yes, with no prompt', async () => {
      const { machine, prompts } = machineWith()
      await machine.start()
      expect(await machine.confirmIdentity('Delete?')).toBe(true)
      expect(prompts).toEqual([])
    })

    it('app lock on: the prompt decides', async () => {
      const { machine, prompts, outcomes } = machineWith({ isOn: true })
      await machine.start()
      outcomes.push('cancelled')
      expect(await machine.confirmIdentity('Delete?')).toBe(false)
      expect(await machine.confirmIdentity('Delete?')).toBe(true)
      expect(prompts).toEqual(['Unlock', 'Delete?', 'Delete?'])
    })
  })
})
