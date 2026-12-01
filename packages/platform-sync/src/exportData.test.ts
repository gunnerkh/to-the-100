import { describe, expect, it } from 'vitest'
import { AccountDataError, type EdgeFunctionCaller } from './accountData'
import { exportMyData, serverExportSection, type ServerDataExport } from './exportData'

const document: ServerDataExport = {
  format: 'tothe100-server-export',
  formatVersion: 1,
  exportedAt: '2026-12-01T09:00:00.123+00:00',
  userId: '11111111-1111-1111-1111-111111111111',
  account: { email: 'a@example.test', createdAt: '2026-11-28T10:00:00Z', lastSignInAt: null, providers: ['apple'] },
  healthErase: { erasedAt: null },
  tables: { checkins: [{ id: 'c1', day: '2026-11-30', mood: 4 }], user_settings: [{ id: 's1', consent_market: 'eu' }] },
}

const answering =
  (status: number, data: unknown, calls: { name: string; body: Record<string, unknown> }[] = []): EdgeFunctionCaller =>
  async (name, body) => {
    calls.push({ name, body })
    return { status, data }
  }

const kindOf = (promise: Promise<unknown>) =>
  promise.then(
    () => 'resolved',
    (error: unknown) => (error instanceof AccountDataError ? error.kind : 'other'),
  )

describe('exportMyData', () => {
  it('calls export-data with an empty body and returns the document', async () => {
    const calls: { name: string; body: Record<string, unknown> }[] = []
    expect(await exportMyData(answering(200, document, calls))).toEqual(document)
    expect(calls).toEqual([{ name: 'export-data', body: {} }])
  })

  it('maps failures to AccountDataError kinds', async () => {
    const offline: EdgeFunctionCaller = async () => Promise.reject(new TypeError('Network request failed'))
    expect(await kindOf(exportMyData(offline))).toBe('offline')
    expect(await kindOf(exportMyData(answering(401, { status: 'unauthorized' })))).toBe('auth')
    expect(await kindOf(exportMyData(answering(403, {})))).toBe('auth')
    expect(await kindOf(exportMyData(answering(503, { status: 'unavailable' })))).toBe('server')
  })

  it.each([
    ['null', null],
    ['another format', { ...document, format: 'other' }],
    ['a newer format version', { ...document, formatVersion: 2 }],
    ['tables that are not arrays of rows', { ...document, tables: { checkins: 'x' } }],
    ['rows that are not objects', { ...document, tables: { checkins: [1] } }],
    ['no account', { ...document, account: undefined }],
    ['providers that are not strings', { ...document, account: { ...document.account, providers: [1] } }],
    ['no health erase section', { ...document, healthErase: null }],
  ])('refuses an answer with %s (response)', async (_name, data) => {
    expect(await kindOf(exportMyData(answering(200, data)))).toBe('response')
  })

  it('accepts a health erase time', async () => {
    const erased = { ...document, healthErase: { erasedAt: '2026-11-30T12:00:00+00:00' } }
    expect((await exportMyData(answering(200, erased))).healthErase.erasedAt).toBe('2026-11-30T12:00:00+00:00')
  })
})

describe('serverExportSection', () => {
  it('includes the server copy when it arrives', async () => {
    expect(await serverExportSection({ invoke: answering(200, document) })).toEqual({ serverIncluded: true, server: document })
  })

  it('says why the server copy is missing, without throwing', async () => {
    expect(await serverExportSection({ invoke: null })).toEqual({ serverIncluded: false, server: null, reason: 'noAccount' })
    const offline: EdgeFunctionCaller = async () => Promise.reject(new Error('offline'))
    expect(await serverExportSection({ invoke: offline })).toMatchObject({ serverIncluded: false, reason: 'offline' })
    expect(await serverExportSection({ invoke: answering(401, {}) })).toMatchObject({ reason: 'auth' })
    expect(await serverExportSection({ invoke: answering(500, {}) })).toMatchObject({ reason: 'server' })
    expect(await serverExportSection({ invoke: answering(200, { nope: true }) })).toMatchObject({ reason: 'server' })
  })
})
