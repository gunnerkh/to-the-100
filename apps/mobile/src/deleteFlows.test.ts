/**
 * @jest-environment node
 */
import { createDeleteAccountFlow, type DeleteAccountOnServerResult, type DeleteAccountPhase } from './deleteAccountFlow'
import { createDeleteHealthFlow, type DeleteHealthPhase } from './deleteHealthFlow'

// F15's two delete flows without the screens (Hirao's F15 plan 5 and 6; other-screens "Delete my health information").

describe('createDeleteHealthFlow', () => {
  const setup = (outcomes: ('ok' | 'fails')[] = ['ok']) => {
    const phases: DeleteHealthPhase[] = []
    const deleteHealthData = jest.fn(async () => {
      if (outcomes.shift() === 'fails') throw new Error('disk')
    })
    const flow = createDeleteHealthFlow(deleteHealthData, (phase) => phases.push(phase))
    return { flow, phases, deleteHealthData }
  }

  it('"Continue" only opens the confirm; nothing is deleted before "Delete"', () => {
    const { flow, phases, deleteHealthData } = setup()
    flow.askToConfirm()
    expect(phases).toEqual([{ kind: 'confirm' }])
    expect(deleteHealthData).not.toHaveBeenCalled()
  })

  it('"Keep it" returns to step 1 and deletes nothing', () => {
    const { flow, phases, deleteHealthData } = setup()
    flow.askToConfirm()
    flow.keep()
    expect(phases.at(-1)).toEqual({ kind: 'review' })
    expect(deleteHealthData).not.toHaveBeenCalled()
  })

  it('"Delete" runs the delete once and ends in done', async () => {
    const { flow, phases, deleteHealthData } = setup()
    flow.askToConfirm()
    await flow.confirm()
    expect(phases.map(({ kind }) => kind)).toEqual(['confirm', 'working', 'done'])
    expect(deleteHealthData).toHaveBeenCalledTimes(1)
  })

  it('a failed delete ends in failed, and "Try again" runs it again straight away', async () => {
    const { flow, phases, deleteHealthData } = setup(['fails', 'ok'])
    await flow.confirm()
    expect(phases.at(-1)).toEqual({ kind: 'failed' })
    await flow.confirm()
    expect(phases.map(({ kind }) => kind)).toEqual(['working', 'failed', 'working', 'done'])
    expect(deleteHealthData).toHaveBeenCalledTimes(2)
  })
})

describe('createDeleteAccountFlow', () => {
  type ServerOutcome = DeleteAccountOnServerResult | 'throws'

  const setup = ({ server = ['deleted'] as ServerOutcome[], wipe = ['ok'] as ('ok' | 'fails')[] } = {}) => {
    const phases: DeleteAccountPhase[] = []
    const deleteAccountOnServer = jest.fn(async () => {
      const outcome = server.shift() ?? 'deleted'
      if (outcome === 'throws') throw new Error('500')
      return outcome
    })
    const wipePhone = jest.fn(async () => {
      if (wipe.shift() === 'fails') throw new Error('disk')
    })
    const onDeleted = jest.fn()
    const flow = createDeleteAccountFlow({ deleteAccountOnServer, wipePhone, onDeleted }, (phase) => phases.push(phase))
    return { flow, phases, deleteAccountOnServer, wipePhone, onDeleted }
  }

  it('"Continue" and "Keep my account" change nothing', () => {
    const { flow, phases, deleteAccountOnServer, wipePhone } = setup()
    flow.askToConfirm()
    flow.keep()
    expect(phases).toEqual([{ kind: 'confirm' }, { kind: 'review' }])
    expect(deleteAccountOnServer).not.toHaveBeenCalled()
    expect(wipePhone).not.toHaveBeenCalled()
  })

  it('deletes on the server first, then wipes the phone, then starts again', async () => {
    const { flow, deleteAccountOnServer, wipePhone, onDeleted } = setup()
    await flow.confirm()
    expect(deleteAccountOnServer).toHaveBeenCalledTimes(1)
    expect(wipePhone).toHaveBeenCalledTimes(1)
    expect(deleteAccountOnServer.mock.invocationCallOrder[0]).toBeLessThan(wipePhone.mock.invocationCallOrder[0] ?? 0)
    expect(onDeleted).toHaveBeenCalledTimes(1)
  })

  it('without a server account (phone-only beta) it wipes the phone', async () => {
    const { flow, wipePhone, onDeleted } = setup({ server: ['noAccount'] })
    await flow.confirm()
    expect(wipePhone).toHaveBeenCalledTimes(1)
    expect(onDeleted).toHaveBeenCalledTimes(1)
  })

  it('offline: refused, and nothing on the phone changes (E9)', async () => {
    const { flow, phases, wipePhone, onDeleted } = setup({ server: ['offline'] })
    await flow.confirm()
    expect(phases.at(-1)).toEqual({ kind: 'offline' })
    expect(wipePhone).not.toHaveBeenCalled()
    expect(onDeleted).not.toHaveBeenCalled()
  })

  it('a server failure deletes nothing on the phone; "Try again" asks the server again', async () => {
    const { flow, phases, deleteAccountOnServer, wipePhone, onDeleted } = setup({ server: ['throws', 'deleted'] })
    await flow.confirm()
    expect(phases.at(-1)).toEqual({ kind: 'failed' })
    expect(wipePhone).not.toHaveBeenCalled()
    await flow.confirm()
    expect(deleteAccountOnServer).toHaveBeenCalledTimes(2)
    expect(onDeleted).toHaveBeenCalledTimes(1)
  })

  it('the Apple sheet closed (cancelled): back to step 1 with no message, nothing deleted', async () => {
    const { flow, phases, wipePhone, onDeleted } = setup({ server: ['cancelled'] })
    await flow.confirm()
    expect(phases.at(-1)).toEqual({ kind: 'review' })
    expect(wipePhone).not.toHaveBeenCalled()
    expect(onDeleted).not.toHaveBeenCalled()
  })

  it('no answer (unknown): the phone keeps its data; "Try again" asks the server again, then wipes (A14)', async () => {
    const { flow, phases, deleteAccountOnServer, wipePhone, onDeleted } = setup({ server: ['unknown', 'deleted'] })
    await flow.confirm()
    expect(phases.at(-1)).toEqual({ kind: 'unknown' })
    expect(wipePhone).not.toHaveBeenCalled()
    await flow.confirm()
    expect(deleteAccountOnServer).toHaveBeenCalledTimes(2)
    expect(wipePhone).toHaveBeenCalledTimes(1)
    expect(onDeleted).toHaveBeenCalledTimes(1)
  })

  it('a failed wipe after the server deleted: "Try again" only runs the wipe', async () => {
    const { flow, phases, deleteAccountOnServer, wipePhone, onDeleted } = setup({ wipe: ['fails', 'ok'] })
    await flow.confirm()
    expect(phases.at(-1)).toEqual({ kind: 'wipeFailed' })
    expect(onDeleted).not.toHaveBeenCalled()
    await flow.confirm()
    expect(deleteAccountOnServer).toHaveBeenCalledTimes(1)
    expect(wipePhone).toHaveBeenCalledTimes(2)
    expect(onDeleted).toHaveBeenCalledTimes(1)
  })
})
