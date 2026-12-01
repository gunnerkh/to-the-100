import {
  accountDeleteFakeScenarios,
  createFakeDeleteAccountOnServer,
  currentAccountDeleteFake,
  fakeContextFor,
  parseAccountDeleteFakeLink,
  setAccountDeleteFake,
} from './accountDeleteFake'
import { createDeleteAccountFlow, type DeleteAccountPhase } from './deleteAccountFlow'

// Malik's F20: tothe100://debug/account-delete-fake?scenario=…[&storePlan=active] (apps/e2e/src/privacyTestIds.ts).

describe('parseAccountDeleteFakeLink', () => {
  it('knows the scenarios the e2e flows use (apps/e2e/src/privacyTestIds.ts, accountDeleteFakeScenarios)', () => {
    expect(accountDeleteFakeScenarios).toEqual(['noAnswerThenDeleted', 'noAnswer', 'deleted', 'noAccount'])
  })

  it('reads a scenario and an optional active store plan', () => {
    expect(parseAccountDeleteFakeLink({ scenario: 'noAnswer' })).toEqual({ scenario: 'noAnswer', hasStorePlan: false })
    expect(parseAccountDeleteFakeLink({ scenario: 'noAccount', storePlan: 'active' })).toEqual({ scenario: 'noAccount', hasStorePlan: true })
  })

  it('refuses a missing, unknown or repeated value, and any other parameter', () => {
    expect(parseAccountDeleteFakeLink({})).toBeNull()
    expect(parseAccountDeleteFakeLink({ scenario: 'later' })).toBeNull()
    expect(parseAccountDeleteFakeLink({ scenario: ['noAnswer', 'deleted'] })).toBeNull()
    expect(parseAccountDeleteFakeLink({ scenario: 'deleted', storePlan: 'expired' })).toBeNull()
    expect(parseAccountDeleteFakeLink({ scenario: 'deleted', plan: 'plus' })).toBeNull()
  })
})

describe('the fake server', () => {
  const answers = async (scenario: (typeof accountDeleteFakeScenarios)[number], count: number) => {
    const ask = createFakeDeleteAccountOnServer(scenario)
    const results = []
    for (let index = 0; index < count; index += 1) results.push(await ask())
    return results
  }

  it('answers as each scenario says', async () => {
    expect(await answers('noAnswer', 3)).toEqual(['unknown', 'unknown', 'unknown'])
    expect(await answers('noAnswerThenDeleted', 3)).toEqual(['unknown', 'deleted', 'deleted'])
    expect(await answers('deleted', 1)).toEqual(['deleted'])
    expect(await answers('noAccount', 1)).toEqual(['noAccount'])
  })

  it('noAnswerThenDeleted drives the flow from unknown to done with one retry', async () => {
    const phases: DeleteAccountPhase[] = []
    const flow = createDeleteAccountFlow(
      { deleteAccountOnServer: createFakeDeleteAccountOnServer('noAnswerThenDeleted'), wipePhone: async () => undefined },
      (phase) => phases.push(phase),
    )
    await flow.confirm()
    expect(phases.at(-1)).toEqual({ kind: 'unknown' })
    await flow.confirm()
    expect(phases.at(-1)).toEqual({ kind: 'done' })
  })

  it('signed-in words unless phone only; the store plan is in this phone\'s store', () => {
    expect(fakeContextFor({ scenario: 'deleted', hasStorePlan: false }, 'apple')).toEqual({ isSignedIn: true, storePlan: null })
    expect(fakeContextFor({ scenario: 'noAccount', hasStorePlan: true }, 'google')).toEqual({ isSignedIn: false, storePlan: { store: 'google' } })
  })

  it('keeps the last link until the app restarts', () => {
    setAccountDeleteFake({ scenario: 'noAnswer', hasStorePlan: false })
    expect(currentAccountDeleteFake()).toEqual({ scenario: 'noAnswer', hasStorePlan: false })
  })
})
