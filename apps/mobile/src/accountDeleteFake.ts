import type { DeleteAccountContext, DeleteAccountOnServer, StoreId } from './deleteAccountFlow'

// Development-only link for the Maestro account-delete flows (apps/e2e/src/privacyTestIds.ts, Malik's F20):
//   tothe100://debug/account-delete-fake?scenario=noAnswerThenDeleted|noAnswer|deleted|noAccount[&storePlan=active]
//   - noAnswerThenDeleted: the first request gets no answer (`unknown`), the next answers "already deleted";
//   - noAnswer: every request gets no answer; deleted: the server deletes (signed-in words); noAccount: phone only;
//   - storePlan=active: the phone knew of an active plan in this phone's store before deleting.
// The route (app/debug/account-delete-fake.tsx) is gated like the seed link (`__DEV__` and EXPO_PUBLIC_E2E_SEED=1),
// and the delete-account route reads the fake only behind the same gate, so a release build never uses it. Only the
// server answer is fake: the phone wipe is the real one. It lasts until the app restarts.

export const accountDeleteFakeScenarios = ['noAnswerThenDeleted', 'noAnswer', 'deleted', 'noAccount'] as const
export type AccountDeleteFakeScenario = (typeof accountDeleteFakeScenarios)[number]

export type AccountDeleteFakeLink = { scenario: AccountDeleteFakeScenario; hasStorePlan: boolean }

const isScenario = (value: string): value is AccountDeleteFakeScenario => (accountDeleteFakeScenarios as readonly string[]).includes(value)

/** The link's query values (Expo Router's search params), or null when anything is missing, unknown or repeated. */
export const parseAccountDeleteFakeLink = (params: Record<string, string | string[] | undefined>): AccountDeleteFakeLink | null => {
  const { scenario, storePlan, ...rest } = params
  if (Object.values(rest).some((value) => value !== undefined)) return null
  if (typeof scenario !== 'string' || !isScenario(scenario)) return null
  if (storePlan !== undefined && storePlan !== 'active') return null
  return { scenario, hasStorePlan: storePlan === 'active' }
}

/** A fake `deleteAccountOnServer` that answers as the scenario says. Each call to it is one request. */
export const createFakeDeleteAccountOnServer = (scenario: AccountDeleteFakeScenario): DeleteAccountOnServer => {
  let requests = 0
  return async () => {
    requests += 1
    switch (scenario) {
      case 'noAnswer':
        return 'unknown'
      case 'noAnswerThenDeleted':
        return requests === 1 ? 'unknown' : 'deleted'
      case 'deleted':
        return 'deleted'
      case 'noAccount':
        return 'noAccount'
    }
  }
}

/** The words the screen uses for the fake: signed in unless phone only; a plan in this phone's store when asked. */
export const fakeContextFor = ({ scenario, hasStorePlan }: AccountDeleteFakeLink, phoneStore: StoreId): DeleteAccountContext => ({
  isSignedIn: scenario !== 'noAccount',
  storePlan: hasStorePlan ? { store: phoneStore } : null,
})

let currentLink: AccountDeleteFakeLink | null = null

/** Set by the debug link; read by the delete-account route behind the same development gate. */
export const setAccountDeleteFake = (link: AccountDeleteFakeLink): void => {
  currentLink = link
}

export const currentAccountDeleteFake = (): AccountDeleteFakeLink | null => currentLink
