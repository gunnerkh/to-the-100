/**
 * @jest-environment node
 */
import { appDeleteAccountOnServer, appDeleteHealthData } from './privacyDeletionServices'

let mockSignedIn = false
jest.mock('./onboardingServices', () => ({
  isSignedIn: async () => mockSignedIn,
  openAppSync: async () => ({ wipe: jest.fn() }),
}))

beforeEach(() => {
  mockSignedIn = false
})

// The stubs until Gunduz's server parts (and the phone erase) land. They must never report a delete that didn't happen.
describe('F15 delete stubs', () => {
  it('"Delete my health information" rejects, so the screen says nothing was changed', async () => {
    await expect(appDeleteHealthData()).rejects.toThrow()
  })

  it('account deletion without a server account goes straight to the phone wipe', async () => {
    await expect(appDeleteAccountOnServer()).resolves.toBe('noAccount')
  })

  it('account deletion while signed in rejects, so the phone keeps its data while the server holds the account', async () => {
    mockSignedIn = true
    await expect(appDeleteAccountOnServer()).rejects.toThrow()
  })
})
