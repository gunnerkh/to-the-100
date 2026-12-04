/**
 * @jest-environment node
 */
import { createSignOutFlow, toUnsyncedChanges, type SignOutPhase, type SignOutSync, type UnsyncedChanges } from './signOutFlow'

type SetupOptions = { changes?: UnsyncedChanges; wipeFailures?: number; checkFails?: boolean; wipeMode?: 'keepSession' }

// `countUnsyncedChanges` stands in for platform-sync's (Gunduz, round 25): the flow uses it when the sync has it.
const setup = ({ changes = { pending: 0, stuck: 0 }, wipeFailures = 0, checkFails = false, wipeMode }: SetupOptions = {}) => {
  const phases: SignOutPhase[] = []
  let failuresLeft = wipeFailures
  const sync = {
    signOut: jest.fn(async () => (checkFails ? Promise.reject(new Error('offline')) : {})),
    countUnsyncedChanges: jest.fn(async () => changes),
    wipe: jest.fn(async () => {
      if (failuresLeft === 0) return
      failuresLeft -= 1
      throw new Error('disk')
    }),
  } satisfies SignOutSync
  const onWiped = jest.fn()
  const flow = createSignOutFlow({ openSync: async () => sync, onWiped, wipeMode }, (phase) => phases.push(phase))
  return { flow, phases, sync, onWiped }
}

describe('createSignOutFlow', () => {
  it('wipes straight after the last pass when everything reached the account', async () => {
    const { flow, phases, sync, onWiped } = setup()
    await flow.check()
    expect(phases.map(({ kind }) => kind)).toEqual(['checking', 'working'])
    expect(sync.signOut).toHaveBeenCalledTimes(1)
    expect(sync.wipe).toHaveBeenCalledWith('signOut')
    expect(onWiped).toHaveBeenCalled()
  })

  it('shows both counts and waits for "Sign out anyway"', async () => {
    const { flow, phases, sync, onWiped } = setup({ changes: { pending: 3, stuck: 2 } })
    await flow.check()
    expect(phases.at(-1)).toEqual({ kind: 'unsynced', pending: 3, stuck: 2 })
    expect(sync.wipe).not.toHaveBeenCalled()

    await flow.wipe()
    expect(onWiped).toHaveBeenCalled()
  })

  it('stuck changes alone still warn: only an app update can clear them', async () => {
    const { flow, phases } = setup({ changes: { pending: 0, stuck: 1 } })
    await flow.check()
    expect(phases.at(-1)).toEqual({ kind: 'unsynced', pending: 0, stuck: 1 })
  })

  it('a failed check is `failed`: nothing deleted, Try again checks again', async () => {
    const { flow, phases, sync, onWiped } = setup({ checkFails: true })
    await flow.check()
    expect(phases.at(-1)).toEqual({ kind: 'failed' })
    expect(sync.wipe).not.toHaveBeenCalled()
    expect(onWiped).not.toHaveBeenCalled()
  })

  it('a wipe that stops part way is `wipeFailed`, and Try again finishes the wipe in the same mode', async () => {
    const { flow, phases, sync, onWiped } = setup({ wipeFailures: 1, wipeMode: 'keepSession' })
    await flow.check()
    expect(phases.at(-1)).toEqual({ kind: 'wipeFailed' })
    expect(onWiped).not.toHaveBeenCalled()

    await flow.wipe()
    expect(sync.signOut).toHaveBeenCalledTimes(1)
    expect(sync.wipe).toHaveBeenCalledTimes(2)
    expect(sync.wipe).toHaveBeenLastCalledWith('keepSession')
    expect(onWiped).toHaveBeenCalledTimes(1)
  })

  it('the mismatch screen asks before deleting, and Cancel goes back', () => {
    const { flow, phases } = setup()
    flow.askToDelete()
    flow.back()
    expect(phases).toEqual([{ kind: 'confirmDelete' }, { kind: 'ask' }])
  })

  it('without countUnsyncedChanges it reads the counts from signOut', async () => {
    const phases: SignOutPhase[] = []
    const sync: SignOutSync = { signOut: async () => ({ pending: 1, stuck: 4 }), wipe: async () => undefined }
    await createSignOutFlow({ openSync: async () => sync, onWiped: jest.fn() }, (phase) => phases.push(phase)).check()
    expect(phases.at(-1)).toEqual({ kind: 'unsynced', pending: 1, stuck: 4 })
  })
})

describe('toUnsyncedChanges', () => {
  it('reads the split counts, and an older single count as pending', () => {
    expect(toUnsyncedChanges({ pending: 2, stuck: 1 })).toEqual({ pending: 2, stuck: 1 })
    expect(toUnsyncedChanges({ unsynced: 3 })).toEqual({ pending: 3, stuck: 0 })
    expect(toUnsyncedChanges({})).toEqual({ pending: 0, stuck: 0 })
  })
})
