/**
 * @jest-environment node
 */
import { createSignOutFlow, type SignOutPhase } from './signOutFlow'

const setup = ({ unsynced = 0, wipeFails = false } = {}) => {
  const phases: SignOutPhase[] = []
  const sync = {
    signOut: jest.fn(async () => ({ unsynced })),
    wipe: jest.fn(async () => (wipeFails ? Promise.reject(new Error('disk')) : undefined)),
  }
  const onWiped = jest.fn()
  const flow = createSignOutFlow({ openSync: async () => sync, onWiped }, (phase) => phases.push(phase))
  return { flow, phases, sync, onWiped }
}

describe('createSignOutFlow', () => {
  it('wipes straight after the last pass when everything reached the account', async () => {
    const { flow, phases, sync, onWiped } = setup()
    await flow.check()
    expect(phases.map(({ kind }) => kind)).toEqual(['checking', 'working'])
    expect(sync.wipe).toHaveBeenCalled()
    expect(onWiped).toHaveBeenCalled()
  })

  it('shows the warning with the count and waits for "Sign out anyway"', async () => {
    const { flow, phases, sync, onWiped } = setup({ unsynced: 3 })
    await flow.check()
    expect(phases.at(-1)).toEqual({ kind: 'unsynced', count: 3 })
    expect(sync.wipe).not.toHaveBeenCalled()

    await flow.wipe()
    expect(onWiped).toHaveBeenCalled()
  })

  it('a failed wipe shows the error and does not leave the screen', async () => {
    const { flow, phases, onWiped } = setup({ wipeFails: true })
    await flow.check()
    expect(phases.at(-1)).toEqual({ kind: 'failed' })
    expect(onWiped).not.toHaveBeenCalled()
  })

  it('the mismatch screen keeps the new account signed in', async () => {
    const sync = { signOut: jest.fn(async () => ({ unsynced: 0 })), wipe: jest.fn(async () => undefined) }
    const flow = createSignOutFlow({ openSync: async () => sync, onWiped: jest.fn(), wipeMode: 'keepSession' }, () => undefined)
    await flow.check()
    expect(sync.wipe).toHaveBeenCalledWith('keepSession')
  })

  it('the mismatch screen asks before deleting, and Cancel goes back', () => {
    const { flow, phases } = setup()
    flow.askToDelete()
    flow.back()
    expect(phases).toEqual([{ kind: 'confirmDelete' }, { kind: 'ask' }])
  })
})
