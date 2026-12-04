/**
 * @jest-environment node
 */
import { createSyncStateRepository } from '@tothe100/platform-storage'
import { readSyncedProvider, syncedProviderKey } from './appSync'
import { openTestDatabase } from './testDatabase'

// The mismatch screen's method hint (other-screens 3, Dr. Fatima 4 Dec): only the three methods, nothing else.
describe('readSyncedProvider', () => {
  it('is null on a phone bound before the method was kept', async () => {
    expect(await readSyncedProvider(await openTestDatabase())).toBeNull()
  })

  it.each(['apple', 'google', 'email'] as const)('reads %s', async (method) => {
    const db = await openTestDatabase()
    await createSyncStateRepository(db).set(syncedProviderKey, method)
    expect(await readSyncedProvider(db)).toBe(method)
  })

  it('ignores anything that is not one of the three methods', async () => {
    const db = await openTestDatabase()
    await createSyncStateRepository(db).set(syncedProviderKey, 'someone@example.com')
    expect(await readSyncedProvider(db)).toBeNull()
  })
})
