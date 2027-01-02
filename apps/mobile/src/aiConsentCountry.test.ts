/**
 * @jest-environment node
 */
import type { SqlDatabase } from '@tothe100/platform-storage'
import { aiConsentStatusFor, createAiConsentGate, serverRefusalSyncLimitMs, type AiConsentGate, type AiConsentSync } from './aiConsent'
import { aiConsentText, aiConsentVersionFor, type ConsentMarket } from './consts'
import { openOnboardingRepository } from './healthConsent'
import { openTestDatabase } from './sync/testDatabase'

jest.mock('expo-secure-store', () => ({}))

// RF-172: the AI agreement is for a country (docs/architecture/rf172-ai-agreement-country.md). The real gate and version
// rules on a real phone database; only sync is a fake.

let db: SqlDatabase
let gate: AiConsentGate
let pending: { consents: number; user_settings: number }
let syncNow: jest.Mock<Promise<unknown>, []>
let minutes: number
let ids: number

const open = (options: { currentMajor?: number } = {}): AiConsentGate =>
  createAiConsentGate({
    openConsents: async () => openOnboardingRepository(db),
    openSync: async (): Promise<AiConsentSync> => ({
      deviceId: 'phone-a',
      outbox: { pendingIds: async (table) => new Set(Array.from({ length: pending[table as keyof typeof pending] }, (_, index) => String(index))) },
      syncNow,
      request: () => undefined,
    }),
    newId: () => `id-${(ids += 1)}`,
    now: () => new Date(Date.parse('2027-01-02T10:00:00.000Z') + (minutes += 1) * 60_000),
    region: 'GB',
    ...options,
  })

const agreeToHealth = (market: ConsentMarket) => gate.answerHealth({ granted: true, market, language: 'en' })
const agreeToAi = (market: ConsentMarket, language = 'en') => gate.decide(true, language, market)
const moveTo = (market: ConsentMarket) => gate.changeCountry({ market, isConfirmed: true })
const aiRows = () => db.getAll("SELECT version, language, granted FROM consents WHERE purpose = 'aiLogging' ORDER BY rowid")
const draft = (market: ConsentMarket) => `${aiConsentText.major}.${aiConsentText.minor}-${market}`

beforeEach(async () => {
  minutes = 0
  ids = 0
  pending = { consents: 0, user_settings: 0 }
  syncNow = jest.fn(async () => undefined)
  db = await openTestDatabase()
  gate = open()
  await agreeToHealth('uk')
})

describe('what is stored', () => {
  it('the country in the version and the language beside it', async () => {
    await agreeToAi('uk', 'ja')
    expect(aiConsentVersionFor('uk')).toBe(draft('uk'))
    expect(await aiRows()).toEqual([{ version: draft('uk'), language: 'ja', granted: 1 }])
  })

  it('a "yes" to another country\'s text is refused; a "no" is always stored', async () => {
    await expect(agreeToAi('az')).rejects.toThrow('country')
    expect(await aiRows()).toEqual([])
    await gate.decide(false, 'en', 'az')
    expect(await aiRows()).toEqual([{ version: draft('az'), language: 'en', granted: 0 }])
  })

  it('a "no" is stored also when the country cannot be read', async () => {
    const unreadable = async () => {
      throw new Error('storage failed')
    }
    const broken = createAiConsentGate({
      openConsents: async () => ({ ...openOnboardingRepository(db), healthConsentFacts: unreadable }),
      openSync: async () => null,
      newId: () => `no-${(ids += 1)}`,
      now: () => new Date('2027-01-02T12:00:00.000Z'),
      region: 'GB',
    })
    await agreeToAi('uk')
    await broken.decide(false, 'en', 'uk')
    await broken.decide(false, 'en', null)
    const no = { version: draft('uk'), language: 'en', granted: 0 }
    expect((await aiRows()).slice(1)).toEqual([no, no])
  })

  it('"Turn off" in Me shows no text: it copies the version and the language of the last answer', async () => {
    await agreeToAi('uk', 'ja')
    await gate.decide(false, 'en', null)
    expect((await aiRows()).at(-1)).toEqual({ version: draft('uk'), language: 'ja', granted: 0 })
  })

  it('a health "no" turns AI reading off with the version and the language of its "yes"', async () => {
    await agreeToAi('uk', 'ja')
    await gate.withdrawHealth('en')
    expect((await aiRows()).at(-1)).toEqual({ version: draft('uk'), language: 'ja', granted: 0 })
  })
})

describe('after a country change', () => {
  beforeEach(() => agreeToAi('uk'))

  it('straight back: AI reading is on again, and nothing was stored', async () => {
    expect(await gate.status()).toBe('granted')
    await moveTo('az')
    expect(await gate.status()).not.toBe('granted')
    await moveTo('uk')
    expect(await gate.status()).toBe('granted')
    expect(await aiRows()).toHaveLength(1)
  })

  it('agreeing to the new health agreement does not turn it back on; the AI agreement does', async () => {
    await moveTo('az')
    await agreeToHealth('az')
    expect(await gate.status()).toBe('countryChanged')
    await agreeToAi('az', 'az')
    expect(await gate.status()).toBe('granted')
  })

  it('the longer way back, with both health agreements answered: the old "yes" counts again', async () => {
    await moveTo('az')
    await agreeToHealth('az')
    await moveTo('uk')
    await agreeToHealth('uk')
    expect(await gate.status()).toBe('granted')
  })

  it('a "no" given in the new country: it stays off after going back', async () => {
    await moveTo('az')
    await agreeToHealth('az')
    await gate.decide(false, 'az', 'az')
    await moveTo('uk')
    await agreeToHealth('uk')
    expect(await gate.status()).toBe('needed')
  })

  it('a "no" to the health agreement in between ends it (RF-164)', async () => {
    await moveTo('az')
    await gate.answerHealth({ granted: false, market: 'az', language: 'az' })
    await moveTo('uk')
    await agreeToHealth('uk')
    expect(await gate.status()).toBe('needed')
  })
})

describe('aiConsentStatusFor', () => {
  const grant = { granted: true, version: '1.0-uk', language: 'en' as const }

  it.each([
    ['no answer', null, 'uk', 'needed'],
    ['a "no"', { ...grant, granted: false }, 'uk', 'needed'],
    ['the saved country', grant, 'uk', 'granted'],
    ['a newer major', { ...grant, version: '2.3-uk' }, 'uk', 'granted'],
    ['an older major', { ...grant, version: '0.3-uk' }, 'uk', 'changed'],
    ['another country', grant, 'az', 'countryChanged'],
    ['another country and an older major: the country is what the person changed', { ...grant, version: '0.3-uk' }, 'az', 'countryChanged'],
    ['no saved country', grant, null, 'needed'],
    // Before RF-172 the version ended in the language, and none was saved beside it.
    ['an old answer in Azerbaijani, in Azerbaijan', { ...grant, version: '1.0-az', language: null }, 'az', 'changed'],
    ['an old answer in English', { ...grant, version: '1.0-en', language: null }, 'uk', 'changed'],
    ['a suffix that is no country', { ...grant, version: '1.0-en' }, 'uk', 'changed'],
    ['another form', { ...grant, version: '2026-11-29-uk' }, 'uk', 'changed'],
  ] as const)('%s', (_name, latest, market, status) => {
    expect(aiConsentStatusFor(latest, market, 1)).toBe(status)
  })
})

describe('before a read', () => {
  it.each([
    ['an answer', { consents: 1, user_settings: 0 }, 1],
    ['a country, as after going back to the old one', { consents: 0, user_settings: 1 }, 1],
    ['nothing', { consents: 0, user_settings: 0 }, 0],
  ])('%s waits: it is sent first', async (_name, waiting, calls) => {
    pending = waiting
    await gate.beforeRead()
    expect(syncNow).toHaveBeenCalledTimes(calls)
  })
})

describe('after the server refused', () => {
  beforeEach(() => agreeToAi('uk'))

  it('the country changed on another phone: one sync brings it, so the right agreement is shown', async () => {
    syncNow.mockImplementation(async () => {
      await db.run("UPDATE user_settings SET consent_market = 'az'")
      await db.run(
        "INSERT INTO consents (id, purpose, version, language, granted, recorded_at, updated_at) VALUES ('b', 'healthProcessing', '0.1-az', 'az', 1, '2027-01-02T12:00:00.000Z', '2027-01-02T12:00:00.000Z')",
      )
    })
    expect(await gate.statusAfterRefusal()).toBe('countryChanged')
    expect(await gate.healthText()).toMatchObject({ market: 'az' })
  })

  it('the phone already knows why: no sync', async () => {
    await gate.decide(false, 'en', null)
    syncNow.mockClear()
    expect(await gate.statusAfterRefusal()).toBe('needed')
    expect(syncNow).not.toHaveBeenCalled()
  })

  it('a failed sync, or one that hangs, doesn\'t keep the person waiting', async () => {
    syncNow.mockRejectedValueOnce(new Error('offline'))
    expect(await gate.statusAfterRefusal()).toBe('granted')

    jest.useFakeTimers()
    try {
      syncNow.mockImplementation(() => new Promise(() => undefined))
      const answer = gate.statusAfterRefusal()
      await jest.advanceTimersByTimeAsync(serverRefusalSyncLimitMs)
      expect(await answer).toBe('granted')
    } finally {
      jest.useRealTimers()
    }
  })
})

describe('the row in Me (RF-170)', () => {
  it('follows the answer while health is on', async () => {
    expect(await gate.readingState()).toBe('off')
    await agreeToAi('uk')
    expect(await gate.readingState()).toBe('on')
    await gate.decide(false, 'en', null)
    expect(await gate.readingState()).toBe('off')
  })

  it('paused while the health agreement waits and the "yes" counts again after it', async () => {
    await agreeToAi('uk')
    await moveTo('az')
    await agreeToHealth('az')
    await moveTo('uk')
    expect(await gate.status()).toBe('needed')
    expect(await gate.readingState()).toBe('paused')
    await agreeToHealth('uk')
    expect(await gate.readingState()).toBe('on')
  })

  it('off after a change to another country: the "yes" does not count there', async () => {
    await agreeToAi('uk')
    await moveTo('az')
    expect(await gate.readingState()).toBe('off')
    await agreeToHealth('az')
    expect(await gate.readingState()).toBe('off')
  })

  it('off while the order of a health "yes" and a "no" from another phone is unknown: that "no" ends AI reading', async () => {
    await agreeToAi('uk')
    await agreeToHealth('uk')
    await db.run("UPDATE consents SET order_unknown_with = 'their-no' WHERE rowid = (SELECT MAX(rowid) FROM consents)")
    expect((await gate.healthSetting()).state).toBe('declined')
    expect(await gate.readingState()).toBe('off')
  })

  it('off when the AI agreement has a new main version', async () => {
    await agreeToAi('uk')
    await moveTo('az')
    await agreeToHealth('az')
    await moveTo('uk')
    expect(await open({ currentMajor: aiConsentText.major + 1 }).readingState()).toBe('off')
  })

  it.each<[string, () => Promise<unknown>]>([
    ['AI reading', () => gate.decide(false, 'en', 'az')],
    ['the health agreement', () => gate.answerHealth({ granted: false, market: 'az', language: 'en' })],
  ])('off after a "no" to %s', async (_name, sayNo) => {
    await agreeToAi('uk')
    await moveTo('az')
    await agreeToHealth('az')
    await sayNo()
    await moveTo('uk')
    expect(await gate.readingState()).toBe('off')
  })
})
