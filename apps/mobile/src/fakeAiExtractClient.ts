import {
  defaultThresholds,
  presentItems,
  validateItemsValue,
  type AppLocale,
  type ExtractedItem,
  type ItemsOutput,
} from '@tothe100/core-ai-extraction'
import type { AiExtractClient, AiExtractResponse, AiLimitKind, AiPlan, QuotaResult } from './aiExtractClient'

// For tests and development builds with no backend configured (the real client is supabaseAiExtractClient.ts,
// chosen by chooseAppAiClient): an `AiExtractClient` that never leaves the phone. It
// answers like the `ai-extract` and `quota` functions (apps/backend README): the same item schema and thresholds
// (validated and presented with packages/core-ai-extraction), and the same counting rules (snap-confirm 6): a read
// that returns a result counts; not found, errors and Cancel don't; Free has 3 a local day and 6 in any 24 hours,
// paid plans 30 a day. Used in development builds and in tests.

export type FakeScenario = 'auto' | 'notFound' | 'couldNotRead' | 'connectionLost' | 'hang'

export type FakeAiExtractOptions = {
  plan?: AiPlan
  scenario?: FakeScenario
  // Simulated vendor time. 0 in tests.
  delayMs?: number
  now?: () => Date
}

export type FakeAiExtractClient = AiExtractClient & {
  // Counted reads so far (start times), for tests and the debug screen.
  countedReads: () => number
  setScenario: (scenario: FakeScenario) => void
  // Development-only link tothe100://debug/snap-fake (snapFakeLink.ts). A plan change keeps the reads already
  // counted: one counter per local day whatever the plan (snap-confirm 6, "Upgrading during the day").
  setPlan: (plan: AiPlan) => void
  // Adds `count` counted reads started at `at`, on that time's local day in `timeZone`.
  addCountedReads: (count: number, at: Date, timeZone: string) => void
}

const limits = { freeDaily: 3, freeRolling24h: 6, paidDaily: 30, paidRolling24h: 60 } as const

const dayMs = 24 * 60 * 60 * 1000

const localDayOf = (date: Date, timeZone: string): string => {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
  } catch {
    return date.toISOString().slice(0, 10)
  }
}

type Names = Record<AppLocale, string>

const food = (name: Names, goodGroups: ExtractedItem['goodGroups'], confidence: number, limitGroups: ExtractedItem['limitGroups'] = []) =>
  (locale: AppLocale): ExtractedItem => ({
    section: 'food',
    name: name[locale],
    goodGroups,
    limitGroups,
    drink: null,
    activity: null,
    people: null,
    confidence,
  })

// A lunch close to snap-confirm 9 and the labelling guide: one clear item, one the AI isn't sure about, one with
// two groups, a sugary drink, and one below the drop threshold that is never shown.
const mealPhoto = (locale: AppLocale): ItemsOutput => ({
  imageKind: 'meal',
  items: [
    food({ en: 'Lentil soup', az: 'Mərci şorbası', ja: 'レンズ豆のスープ' }, ['beansLentilsSoy', 'vegetables'], 0.92)(locale),
    food({ en: 'Bread', az: 'Çörək', ja: 'パン' }, [], 0.55)(locale),
    food({ en: 'Salad with olive oil', az: 'Zeytun yağlı salat', ja: 'オリーブオイルのサラダ' }, ['vegetables', 'healthyOils'], 0.81)(locale),
    {
      section: 'drink',
      name: { en: 'Cola', az: 'Kola', ja: 'コーラ' }[locale],
      goodGroups: [],
      limitGroups: ['sugaryDrinks'],
      drink: { kind: 'sugaryDrink', volumeMl: 330, count: 1, strengthPercent: null },
      activity: null,
      people: null,
      confidence: 0.74,
    },
    food({ en: 'Sauce', az: 'Sous', ja: 'ソース' }, [], 0.2)(locale),
  ],
})

const has = (text: string, words: readonly string[]) => words.some((word) => text.includes(word))

const countIn = (text: string): number => {
  if (has(text, ['two', ' 2', 'iki', '二', '2杯', '２'])) return 2
  if (has(text, ['three', ' 3', 'üç', '三', '3杯'])) return 3
  return 1
}

const minutesIn = (text: string): number | null => {
  const match = /(\d{1,3})/.exec(text)
  return match ? Number(match[1]) : null
}

// "Two beers with friends", "Walked for 40 minutes", "Lentil soup, bread and a salad" (daily check-in voice examples).
const voiceRead = (transcript: string, locale: AppLocale): ItemsOutput | null => {
  const text = ` ${transcript.toLocaleLowerCase()}`
  const items: ExtractedItem[] = []
  if (has(text, ['beer', 'pivə', 'ビール'])) {
    items.push({
      section: 'drink',
      name: { en: 'Beer', az: 'Pivə', ja: 'ビール' }[locale],
      goodGroups: [],
      limitGroups: [],
      drink: { kind: 'beer', volumeMl: null, count: countIn(text), strengthPercent: null },
      activity: null,
      people: null,
      confidence: 0.9,
    })
  }
  if (has(text, ['wine', 'şərab', 'ワイン'])) {
    items.push({
      section: 'drink',
      name: { en: 'Wine', az: 'Şərab', ja: 'ワイン' }[locale],
      goodGroups: [],
      limitGroups: [],
      drink: { kind: 'wine', volumeMl: 150, count: countIn(text), strengthPercent: null },
      activity: null,
      people: null,
      confidence: 0.85,
    })
  }
  if (has(text, ['walk', 'gəz', '散歩', '歩'])) {
    items.push({
      section: 'activity',
      name: { en: 'Walk', az: 'Gəzinti', ja: '散歩' }[locale],
      goodGroups: [],
      limitGroups: [],
      drink: null,
      activity: { kind: 'walk', minutes: minutesIn(text) },
      people: null,
      confidence: 0.88,
    })
  }
  if (has(text, ['friend', 'dost', '友'])) {
    items.push({
      section: 'people',
      name: { en: 'With friends', az: 'Dostlarla', ja: '友人と' }[locale],
      goodGroups: [],
      limitGroups: [],
      drink: null,
      activity: null,
      people: { kind: 'friends' },
      confidence: 0.86,
    })
  }
  if (has(text, ['soup', 'şorba', 'スープ', '味噌汁', 'salad', 'salat', 'サラダ', 'bread', 'çörək', 'パン'])) {
    items.push(...mealPhoto(locale).items.filter((item) => item.section === 'food'))
  }
  if (items.length === 0) return null
  return { imageKind: items.some((item) => item.section === 'food') ? 'meal' : 'drinkOnly', items }
}

const wait = (ms: number, signal: AbortSignal): Promise<void> =>
  new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error('aborted'))
      return
    }
    const timer = setTimeout(resolve, ms)
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        reject(new Error('aborted'))
      },
      { once: true },
    )
  })

export const createFakeAiExtractClient = ({
  plan: initialPlan = 'free',
  scenario: initialScenario = 'auto',
  delayMs = 1200,
  now = () => new Date(),
}: FakeAiExtractOptions = {}): FakeAiExtractClient => {
  // Start time and local day of every counted read.
  const counted: { at: number; day: string }[] = []
  let scenario = initialScenario
  let plan = initialPlan
  const isPaid = () => plan !== 'free'
  const limitKind = (): AiLimitKind => (isPaid() ? 'fair_use' : 'free_daily')

  const canRead = (timeZone: string, at: Date): boolean => {
    const day = localDayOf(at, timeZone)
    const today = counted.filter((read) => read.day === day).length
    const lastDay = counted.filter((read) => at.getTime() - read.at < dayMs).length
    return isPaid()
      ? today < limits.paidDaily && lastDay < limits.paidRolling24h
      : today < limits.freeDaily && lastDay < limits.freeRolling24h
  }

  const quota = async (timeZone: string): Promise<QuotaResult> => ({
    status: 'ok',
    quota: { plan, limitKind: limitKind(), canRead: canRead(timeZone, now()) },
  })

  const extract: AiExtractClient['extract'] = async (request, signal): Promise<AiExtractResponse> => {
    const startedAt = now()
    // The server reserves at the start, so a read across midnight counts on the day it started.
    if (!canRead(request.timeZone, startedAt)) return { status: 'limit_reached', limitKind: limitKind() }
    try {
      if (scenario === 'hang') await wait(10 * 60 * 1000, signal)
      else if (delayMs > 0) await wait(delayMs, signal)
    } catch {
      return { status: 'cancelled' }
    }
    if (signal.aborted) return { status: 'cancelled' }
    if (scenario === 'couldNotRead') return { status: 'could_not_read', reason: 'vendor_error' }
    if (scenario === 'connectionLost') return { status: 'connection_lost' }
    if (scenario === 'notFound') return { status: 'not_found' }

    const raw = request.kind === 'meal_photo' ? mealPhoto(request.locale) : voiceRead(request.transcript, request.locale)
    if (!raw) return { status: 'not_found' }
    const validation = validateItemsValue(raw, request.kind === 'meal_photo' ? 'photo' : 'voice')
    if (!validation.ok) return { status: 'could_not_read', reason: 'invalid_response' }
    const items = presentItems(validation.value, defaultThresholds)
    if (items.length === 0) return { status: 'not_found' }
    counted.push({ at: startedAt.getTime(), day: localDayOf(startedAt, request.timeZone) })
    return { status: 'ok', counted: true, result: { kind: request.kind, imageKind: validation.value.imageKind, items } }
  }

  return {
    quota,
    extract,
    countedReads: () => counted.length,
    setScenario: (next) => {
      scenario = next
    },
    setPlan: (next) => {
      plan = next
    },
    addCountedReads: (count, at, timeZone) => {
      for (let index = 0; index < count; index += 1) counted.push({ at: at.getTime(), day: localDayOf(at, timeZone) })
    },
  }
}
