/**
 * @jest-environment node
 */
import { createDeleteAccountFlow, deletedItemsFor, type DeleteAccountOnServerResult, type DeleteAccountPhase, type KeepAccountOutcome } from './deleteAccountFlow'
import { createDeleteHealthFlow, type DeleteHealthPhase, type DeleteHealthServer } from './deleteHealthFlow'

// F15's two delete flows without the screens (Hirao's F15 plan 5 and 6; other-screens "Delete my health information").

const noOtherErase = async () => false

describe('createDeleteHealthFlow', () => {
  const setup = (outcomes: ('ok' | 'fails')[] = ['ok']) => {
    const phases: DeleteHealthPhase[] = []
    const deleteHealthData = jest.fn(async (): Promise<DeleteHealthServer> => {
      if (outcomes.shift() === 'fails') throw new Error('disk')
      return 'noAccount'
    })
    const flow = createDeleteHealthFlow(deleteHealthData, () => true, async () => true, noOtherErase, (phase) => phases.push(phase))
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

it('"What\'s deleted" names buddies only for a signed-in person with Family on (RF-299)', () => {
  expect(deletedItemsFor({ isSignedIn: true }, false)).toEqual(['account', 'health', 'profile'])
  expect(deletedItemsFor({ isSignedIn: true }, true)).toEqual(['account', 'health', 'profile', 'buddies'])
  expect(deletedItemsFor({ isSignedIn: false }, true)).toEqual(['health', 'profile'])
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
    const flow = createDeleteAccountFlow({ deleteAccountOnServer, wipePhone }, (phase) => phases.push(phase))
    const isDone = () => phases.at(-1)?.kind === 'done'
    return { flow, phases, deleteAccountOnServer, wipePhone, isDone }
  }

  it('"Continue" and "Keep my account" change nothing', () => {
    const { flow, phases, deleteAccountOnServer, wipePhone } = setup()
    flow.askToConfirm()
    flow.keep()
    expect(phases).toEqual([{ kind: 'confirm' }, { kind: 'review' }])
    expect(deleteAccountOnServer).not.toHaveBeenCalled()
    expect(wipePhone).not.toHaveBeenCalled()
  })

  it('deletes on the server first, then wipes the phone, then shows the done state', async () => {
    const { flow, deleteAccountOnServer, wipePhone, isDone } = setup()
    await flow.confirm()
    expect(deleteAccountOnServer).toHaveBeenCalledTimes(1)
    expect(wipePhone).toHaveBeenCalledTimes(1)
    expect(deleteAccountOnServer.mock.invocationCallOrder[0]).toBeLessThan(wipePhone.mock.invocationCallOrder[0] ?? 0)
    expect(isDone()).toBe(true)
  })

  it('without a server account (phone-only beta) it wipes the phone', async () => {
    const { flow, wipePhone, isDone } = setup({ server: ['noAccount'] })
    await flow.confirm()
    expect(wipePhone).toHaveBeenCalledTimes(1)
    expect(isDone()).toBe(true)
  })

  it('offline: refused, and nothing on the phone changes (E9)', async () => {
    const { flow, phases, wipePhone } = setup({ server: ['offline'] })
    await flow.confirm()
    expect(phases.at(-1)).toEqual({ kind: 'offline' })
    expect(wipePhone).not.toHaveBeenCalled()
  })

  it('a server failure deletes nothing on the phone; "Try again" asks the server again', async () => {
    const { flow, phases, deleteAccountOnServer, wipePhone, isDone } = setup({ server: ['throws', 'deleted'] })
    await flow.confirm()
    expect(phases.at(-1)).toEqual({ kind: 'failed' })
    expect(wipePhone).not.toHaveBeenCalled()
    await flow.confirm()
    expect(deleteAccountOnServer).toHaveBeenCalledTimes(2)
    expect(isDone()).toBe(true)
  })

  it('the Apple sheet closed (cancelled): back to step 1 with no message, nothing deleted', async () => {
    const { flow, phases, wipePhone } = setup({ server: ['cancelled'] })
    await flow.confirm()
    expect(phases.at(-1)).toEqual({ kind: 'review' })
    expect(wipePhone).not.toHaveBeenCalled()
  })

  it('the Apple sheet closed on "Try again" after an unknown: back to unknown, not step 1 (RF-150)', async () => {
    const { flow, phases, wipePhone } = setup({ server: ['unknown', 'cancelled'] })
    await flow.confirm()
    await flow.confirm()
    expect(phases.map(({ kind }) => kind)).toEqual(['working', 'unknown', 'working', 'unknown'])
    expect(wipePhone).not.toHaveBeenCalled()
  })

  it('no answer (unknown): the phone keeps its data; "Try again" asks the server again, then wipes (A14)', async () => {
    const { flow, phases, deleteAccountOnServer, wipePhone, isDone } = setup({ server: ['unknown', 'deleted'] })
    await flow.confirm()
    expect(phases.at(-1)).toEqual({ kind: 'unknown' })
    expect(wipePhone).not.toHaveBeenCalled()
    await flow.confirm()
    expect(deleteAccountOnServer).toHaveBeenCalledTimes(2)
    expect(wipePhone).toHaveBeenCalledTimes(1)
    expect(isDone()).toBe(true)
  })

  it.each(['offline', 'throws', 'unknown'] as const)('after an unknown, a retry that ends %s stays unknown, never offline or failed (A14)', async (outcome) => {
    const { flow, phases, wipePhone } = setup({ server: ['unknown', outcome, 'unknown'] })
    await flow.confirm()
    await flow.confirm()
    expect(phases.at(-1)).toEqual({ kind: 'unknown' })
    await flow.confirm()
    expect(phases.filter((phase) => phase.kind === 'offline' || phase.kind === 'failed')).toEqual([])
    expect(phases.filter((phase) => phase.kind === 'unknown')).toHaveLength(3)
    expect(wipePhone).not.toHaveBeenCalled()
  })

  it('a failed wipe after the server deleted stays `working`: the root layout shows it (RF-145)', async () => {
    const { flow, phases } = setup({ wipe: ['fails'] })
    await flow.confirm()
    expect(phases).toEqual([{ kind: 'working' }])
  })
})

describe('device authentication before deleting (app lock on; B3, A12; architecture 5.4.2)', () => {
  it('health: cancelled goes back to step 1 with nothing deleted; once confirmed, "Try again" does not ask again', async () => {
    const phases: DeleteHealthPhase[] = []
    const answers = [false, true]
    const confirmIdentity = jest.fn(async () => answers.shift() ?? true)
    const outcomes = ['fails', 'ok']
    const deleteHealthData = jest.fn(async (): Promise<DeleteHealthServer> => {
      if (outcomes.shift() === 'fails') throw new Error('disk')
      return 'noAccount'
    })
    const flow = createDeleteHealthFlow(deleteHealthData, () => true, async () => true, noOtherErase, (phase) => phases.push(phase), confirmIdentity)
    await flow.confirm()
    expect(phases.at(-1)).toEqual({ kind: 'review' })
    expect(deleteHealthData).not.toHaveBeenCalled()
    await flow.confirm()
    expect(phases.at(-1)).toEqual({ kind: 'failed' })
    await flow.confirm()
    expect(phases.at(-1)).toEqual({ kind: 'done', server: 'noAccount', isExportLeft: false, isPhotoLeft: false, mayEraseWait: false })
    expect(confirmIdentity).toHaveBeenCalledTimes(2)
  })

  it('account: asked before the server call, so a cancel sends nothing; asked once per visit', async () => {
    const phases: DeleteAccountPhase[] = []
    const answers = [false, true]
    const confirmIdentity = jest.fn(async () => answers.shift() ?? true)
    const results: DeleteAccountOnServerResult[] = ['offline', 'deleted']
    const deleteAccountOnServer = jest.fn(async () => results.shift() ?? 'deleted')
    const wipePhone = jest.fn(async () => undefined)
    const flow = createDeleteAccountFlow({ deleteAccountOnServer, wipePhone, confirmIdentity }, (phase) => phases.push(phase))
    await flow.confirm()
    expect(phases).toEqual([{ kind: 'review' }])
    expect(deleteAccountOnServer).not.toHaveBeenCalled()
    await flow.confirm()
    expect(phases.at(-1)).toEqual({ kind: 'offline' })
    await flow.confirm()
    expect(phases.at(-1)).toEqual({ kind: 'done' })
    expect(confirmIdentity).toHaveBeenCalledTimes(2)
  })

  it('account: a pending delete and the device unlock cancelled: back to unknown, nothing sent, and asked again (RF-150)', async () => {
    const phases: DeleteAccountPhase[] = []
    const answers = [false, true]
    const confirmIdentity = jest.fn(async () => answers.shift() ?? true)
    const deleteAccountOnServer = jest.fn(async (): Promise<DeleteAccountOnServerResult> => 'deleted')
    const flow = createDeleteAccountFlow({ deleteAccountOnServer, wipePhone: async () => undefined, confirmIdentity }, (phase) => phases.push(phase))
    flow.startPending()
    await flow.confirm()
    expect(phases).toEqual([{ kind: 'unknown' }, { kind: 'unknown' }])
    expect(deleteAccountOnServer).not.toHaveBeenCalled()
    await flow.confirm()
    expect(phases.at(-1)).toEqual({ kind: 'done' })
    expect(confirmIdentity).toHaveBeenCalledTimes(2)
  })
})

// The receipt states, hosted builds only (architecture 5.4.2; other-screens 3, Halimat #148).
describe('createDeleteAccountFlow: the receipt states', () => {
  const setup = (server: DeleteAccountOnServerResult[], keepOutcome: KeepAccountOutcome = 'kept') => {
    const phases: DeleteAccountPhase[] = []
    const deleteAccountOnServer = jest.fn(async () => server.shift() ?? 'deleted')
    const wipePhone = jest.fn(async () => undefined)
    const keepAccount = jest.fn(async () => keepOutcome)
    const flow = createDeleteAccountFlow({ deleteAccountOnServer, wipePhone, keepAccount }, (phase) => phases.push(phase))
    return { flow, phases, deleteAccountOnServer, wipePhone, keepAccount, last: () => phases.at(-1)?.kind }
  }

  it('a pending delete opens at unknown, and offline then stays unknown, never offlineBody (A14)', async () => {
    const { flow, phases, last } = setup(['offline'])
    flow.startPending()
    expect(phases).toEqual([{ kind: 'unknown' }])
    await flow.confirm()
    expect(last()).toBe('unknown')
  })

  it('the cap is its own state with nothing wiped, even after an unknown', async () => {
    const { flow, wipePhone, last } = setup(['cap'])
    await flow.confirm()
    expect(last()).toBe('cap')
    expect(wipePhone).not.toHaveBeenCalled()
  })

  it('sign-in needed after Try again; the same account then finishes the delete without step 2', async () => {
    const { flow, deleteAccountOnServer, wipePhone, last } = setup(['unknown', 'signInNeeded', 'deleted'])
    await flow.confirm()
    expect(last()).toBe('unknown')
    await flow.confirm()
    expect(last()).toBe('signInNeeded')
    await flow.signedIn('sameAccount')
    expect(deleteAccountOnServer).toHaveBeenCalledTimes(3)
    expect(wipePhone).toHaveBeenCalledTimes(1)
    expect(last()).toBe('done')
  })

  it('after sign-in needed the server confirmed nothing ran, so failed and offline are true again', async () => {
    const { flow, last } = setup(['unknown', 'signInNeeded', 'offline'])
    await flow.confirm()
    await flow.confirm()
    await flow.signedIn('sameAccount')
    expect(last()).toBe('offline')
  })

  it('signed in to another account: nothing is sent', async () => {
    const { flow, deleteAccountOnServer } = setup(['signInNeeded'])
    await flow.confirm()
    await flow.signedIn('otherAccount')
    expect(deleteAccountOnServer).toHaveBeenCalledTimes(1)
  })

  it('Keep my account: kept and deleted are left to the screen; unknown stays at unknown with the offline line', async () => {
    const kept = setup([], 'kept')
    kept.flow.startPending()
    expect(await kept.flow.keepAccount()).toBe('kept')
    expect(kept.phases).toEqual([{ kind: 'unknown' }])

    const gone = setup([], 'deleted')
    expect(await gone.flow.keepAccount()).toBe('deleted')
    expect(gone.wipePhone).not.toHaveBeenCalled()

    const unanswered = setup([], 'unknown')
    unanswered.flow.startPending()
    expect(await unanswered.flow.keepAccount()).toBe('unknown')
    expect(unanswered.phases.at(-1)).toEqual({ kind: 'unknown', keepUnanswered: true })
  })

  it('Keep my account that throws counts as unknown: nothing changed', async () => {
    const phases: DeleteAccountPhase[] = []
    const flow = createDeleteAccountFlow(
      { deleteAccountOnServer: jest.fn(), wipePhone: jest.fn(), keepAccount: jest.fn(async () => Promise.reject(new Error('x'))) },
      (phase) => phases.push(phase),
    )
    expect(await flow.keepAccount()).toBe('unknown')
    expect(phases.at(-1)).toEqual({ kind: 'unknown', keepUnanswered: true })
  })
})
