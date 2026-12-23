/**
 * @jest-environment node
 */
import { createSignOutFlow, type SignOutPhase, type SignOutSync, type UnsyncedChanges } from './signOutFlow'

type SetupOptions = {
  changes?: UnsyncedChanges & { healthErasePending?: boolean; heldOnPhone?: boolean }
  wipeFailures?: number
  checkFails?: boolean
  wipeMode?: 'keepSession'
}

const setup = ({ changes = { pending: 0, stuck: 0 }, wipeFailures = 0, checkFails = false, wipeMode }: SetupOptions = {}) => {
  const phases: SignOutPhase[] = []
  let failuresLeft = wipeFailures
  const sync = {
    signOut: jest.fn(async () => (checkFails ? Promise.reject(new Error('offline')) : { healthErasePending: false, heldOnPhone: false, ...changes })),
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
    expect(phases.at(-1)).toEqual({ kind: 'unsynced', pending: 3, stuck: 2, heldOnPhone: false })
    expect(sync.wipe).not.toHaveBeenCalled()

    await flow.wipe()
    expect(onWiped).toHaveBeenCalled()
  })

  it('stuck changes alone still warn: only an app update can clear them', async () => {
    const { flow, phases } = setup({ changes: { pending: 0, stuck: 1 } })
    await flow.check()
    expect(phases.at(-1)).toEqual({ kind: 'unsynced', pending: 0, stuck: 1, heldOnPhone: false })
  })

  it('held copies alone still warn (RF-89, #273): a flag, no count', async () => {
    const { flow, phases, sync } = setup({ changes: { pending: 0, stuck: 0, heldOnPhone: true } })
    await flow.check()
    expect(phases.at(-1)).toEqual({ kind: 'unsynced', pending: 0, stuck: 0, heldOnPhone: true })
    expect(sync.wipe).not.toHaveBeenCalled()
  })

  it('the mismatch delete never warns about held copies: its own warning already says the phone is emptied', async () => {
    const { flow, phases, onWiped } = setup({ changes: { pending: 0, stuck: 0, heldOnPhone: true }, wipeMode: 'keepSession' })
    await flow.check()
    expect(phases.map(({ kind }) => kind)).toEqual(['checking', 'working'])
    expect(onWiped).toHaveBeenCalled()
  })

  it('a failed check is `failed`: nothing deleted, Try again checks again', async () => {
    const { flow, phases, sync, onWiped } = setup({ checkFails: true })
    await flow.check()
    expect(phases.at(-1)).toEqual({ kind: 'failed' })
    expect(sync.wipe).not.toHaveBeenCalled()
    expect(onWiped).not.toHaveBeenCalled()
  })

  it('a wipe that stops part way stays `working`: the root layout shows it (RF-145)', async () => {
    const { flow, phases, sync, onWiped } = setup({ wipeFailures: 1, wipeMode: 'keepSession' })
    await flow.check()
    expect(sync.wipe).toHaveBeenCalledWith('keepSession')
    expect(phases.at(-1)).toEqual({ kind: 'working' })
    expect(onWiped).not.toHaveBeenCalled()
  })

  it('a database that does not open before the wipe is `failed`: nothing was deleted', async () => {
    const phases: SignOutPhase[] = []
    const onWiped = jest.fn()
    await createSignOutFlow({ openSync: async () => Promise.reject(new Error('locked')), onWiped }, (phase) => phases.push(phase)).wipe()
    expect(phases).toEqual([{ kind: 'working' }, { kind: 'failed' }])
    expect(onWiped).not.toHaveBeenCalled()
  })

  it('the mismatch screen asks before deleting, and Cancel goes back', () => {
    const { flow, phases } = setup()
    flow.askToDelete()
    flow.back()
    expect(phases).toEqual([{ kind: 'confirmDelete' }, { kind: 'ask' }])
  })
})


describe('createSignOutFlow: a health delete not yet on the server (F15 E2)', () => {
  it('stops before the wipe and says so; "Sign out anyway" then signs out', async () => {
    const { flow, phases, sync, onWiped } = setup({ changes: { pending: 0, stuck: 0, healthErasePending: true } })
    await flow.check()
    expect(phases.at(-1)).toEqual({ kind: 'erasePending' })
    expect(sync.wipe).not.toHaveBeenCalled()

    await flow.signOutWithErasePending()
    expect(sync.wipe).toHaveBeenCalledWith('signOut')
    expect(onWiped).toHaveBeenCalled()
  })

  it('"Sign out anyway" shows the unsynced warning next when changes would be lost too', async () => {
    const { flow, phases, sync } = setup({ changes: { pending: 2, stuck: 1, healthErasePending: true } })
    await flow.check()
    expect(phases.at(-1)).toEqual({ kind: 'erasePending' })

    await flow.signOutWithErasePending()
    expect(phases.at(-1)).toEqual({ kind: 'unsynced', pending: 2, stuck: 1, heldOnPhone: false })
    expect(sync.wipe).not.toHaveBeenCalled()
  })

  it('Try again runs the pass again; once the delete reached the server the sign-out goes on', async () => {
    const { flow, phases, sync, onWiped } = setup({ changes: { pending: 0, stuck: 0, healthErasePending: true } })
    await flow.check()
    sync.signOut.mockResolvedValueOnce({ pending: 0, stuck: 0, heldOnPhone: false, healthErasePending: false })
    await flow.check()
    expect(sync.signOut).toHaveBeenCalledTimes(2)
    expect(phases.map(({ kind }) => kind)).toEqual(['checking', 'erasePending', 'checking', 'working'])
    expect(onWiped).toHaveBeenCalled()
  })

  it('the mismatch delete goes on as before: the earlier account is out of reach, so the wipe keeps the erase', async () => {
    const { flow, phases, sync } = setup({ changes: { pending: 0, stuck: 0, healthErasePending: true }, wipeMode: 'keepSession' })
    await flow.check()
    expect(phases.map(({ kind }) => kind)).toEqual(['checking', 'working'])
    expect(sync.wipe).toHaveBeenCalledWith('keepSession')
  })
})
