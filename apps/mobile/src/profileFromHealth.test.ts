import { createFlooredHealthAdapter } from './healthImportFloor'
import { createFakeHealthAdapter } from './onboardingTestHarness'
import { createProfileFromHealth } from './profileFromHealth'

const details = { birthYear: null, sex: null, heightCm: 168, wheelchair: null }

const open = (eraseCounts: readonly number[] = [0]) => {
  const counts = [...eraseCounts]
  const readProfileDetails = jest.fn(async () => details)
  const service = createProfileFromHealth({
    readerFor: (isWanted) =>
      createFlooredHealthAdapter({ ...createFakeHealthAdapter('ios'), readProfileDetails }, async () => ({ canReadHealth: true, healthImportSince: null }), async () => true, isWanted),
    hasFinishedFirstPull: async () => true,
    readHealthEraseCount: async () => (counts.length > 1 ? counts.shift()! : counts[0]!),
    readAnswered: async () => [],
    noteNotSaved: async () => undefined,
  })
  return { service, readProfileDetails }
}

it('does not start the reading once Profile stopped waiting for it', async () => {
  const { service, readProfileDetails } = open()
  await expect(service.find(['heightCm'], () => false)).rejects.toThrow('Health is held back')
  expect(readProfileDetails).not.toHaveBeenCalled()
  expect(await service.find(['heightCm'], () => true)).toEqual({ details, healthEraseCount: 0 })
})

it('an erase during the reading: nothing of it is shown', async () => {
  expect(await open([0, 1]).service.find(['heightCm'], () => true)).toBeNull()
})
