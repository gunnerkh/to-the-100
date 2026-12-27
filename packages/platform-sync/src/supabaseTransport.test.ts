import { describe, expect, it, vi } from 'vitest'
import {
  createSupabaseTransport,
  fromWireRecord,
  healthErasedEpoch,
  isRetryableSyncError,
  SyncTransportError,
  toWireRecord,
  type RpcCaller,
} from './supabaseTransport'

const serverRow = {
  id: 'a1',
  day: '2026-11-30',
  mood_tags: ['work'],
  limit_answer: true,
  smoke_free: null,
  updated_at: '2026-11-30T19:04:12.123456+00:00',
  deleted: false,
  device_id: 'ios-3f9a',
}

const respond = (data: unknown, error: { code?: string; status?: number } | null = null): RpcCaller =>
  vi.fn(async () => ({ data, error }))

describe('record mapping', () => {
  it('sends snake_case columns and never user_id', () => {
    expect(
      toWireRecord({
        id: 'a1',
        updatedAt: '2026-11-30T10:00:00Z',
        deleted: false,
        deviceId: 'phone-a',
        moodTags: ['work'],
        limitAnswer: null,
        userId: 'someone-else',
      } as never),
    ).toEqual({
      id: 'a1',
      updated_at: '2026-11-30T10:00:00Z',
      deleted: false,
      device_id: 'phone-a',
      mood_tags: ['work'],
      limit_answer: null,
    })
  })

  it('reads server rows as camelCase records and drops user_id', () => {
    expect(fromWireRecord({ ...serverRow, user_id: 'u1' })).toEqual({
      id: 'a1',
      day: '2026-11-30',
      moodTags: ['work'],
      limitAnswer: true,
      smokeFree: null,
      updatedAt: '2026-11-30T19:04:12.123456+00:00',
      deleted: false,
      deviceId: 'ios-3f9a',
    })
  })

  it('refuses a row without the sync fields', () => {
    expect(() => fromWireRecord({ id: 'a1', deleted: false })).toThrow(SyncTransportError)
  })
})

describe('createSupabaseTransport', () => {
  it('pushes one table with ops and snake_case records', async () => {
    const rpc = respond({ accepted: [serverRow], rejected: [], dropped: [], rekeyed: [] })
    const result = await createSupabaseTransport(rpc).push('checkins', [
      { operation: 'insert', record: { id: 'a1', updatedAt: '2026-11-30T10:00:00Z', deleted: false, deviceId: 'p', moodTags: ['work'] } as never },
    ])

    expect(rpc).toHaveBeenCalledWith('sync_push', {
      p_table: 'checkins',
      p_records: [{ op: 'insert', record: { id: 'a1', updated_at: '2026-11-30T10:00:00Z', deleted: false, device_id: 'p', mood_tags: ['work'] } }],
    })
    expect(result.accepted[0]).toMatchObject({ id: 'a1', moodTags: ['work'] })
  })

  it('maps rekeyed, dropped and rejected', async () => {
    const rpc = respond({
      accepted: [],
      rejected: [
        { id: 'r1', reason: 'conflict' },
        { id: null, reason: 'invalid' },
        { id: 'r2', reason: 'somethingNew' },
      ],
      dropped: ['d1'],
      rekeyed: [{ from_id: 'mine', record: { ...serverRow, id: 'theirs' } }],
    })
    const result = await createSupabaseTransport(rpc).push('checkins', [])

    expect(result.rejected).toEqual([
      { id: 'r1', reason: 'conflict' },
      { id: null, reason: 'invalid' },
      { id: 'r2', reason: 'invalid' },
    ])
    expect(result.dropped).toEqual(['d1'])
    expect(result.rekeyed).toEqual([{ fromId: 'mine', record: expect.objectContaining({ id: 'theirs', updatedAt: serverRow.updated_at }) }])
  })

  it('treats fields an older server does not send as empty', async () => {
    const push = await createSupabaseTransport(respond({ accepted: [serverRow] })).push('checkins', [])
    expect(push).toMatchObject({ rejected: [], dropped: [], rekeyed: [] })

    const pull = await createSupabaseTransport(respond({ records: [serverRow], next_cursor: 'c1', has_more: false })).pull('checkins', null, 500)
    expect(pull).toMatchObject({ nextCursor: 'c1', hasMore: false, heldBack: false, cursorExpired: false })
  })

  it('maps held_back (RF-111): rows younger than the settle window were left out', async () => {
    const page = await createSupabaseTransport(respond({ records: [], next_cursor: null, has_more: false, held_back: true, cursor_expired: false })).pull('checkins', null, 500)
    expect(page).toEqual({ records: [], nextCursor: null, hasMore: false, heldBack: true, cursorExpired: false })
  })

  it('pulls with the cursor and limit and maps cursor_expired', async () => {
    const rpc = respond({ records: [], next_cursor: null, has_more: false, cursor_expired: true })
    const page = await createSupabaseTransport(rpc).pull('checkins', 'old-cursor', 200)

    expect(rpc).toHaveBeenCalledWith('sync_pull', { p_table: 'checkins', p_cursor: 'old-cursor', p_limit: 200 })
    expect(page).toEqual({ records: [], nextCursor: null, hasMore: false, heldBack: false, cursorExpired: true })
  })

  it.each([
    [{ code: '42501' }, 'auth', false],
    [{ code: 'PT403', status: 403 }, 'consentRequired', false],
    [{ code: 'PGRST301', status: 401 }, 'auth', false],
    [{ code: '22023' }, 'request', false],
    [{ code: '57014' }, 'server', true],
    [{ status: 503 }, 'server', true],
  ])('maps the error %o to %s (retryable %s)', async (error, kind, retryable) => {
    const promise = createSupabaseTransport(respond(null, error)).pull('checkins', null, 10)
    await expect(promise).rejects.toMatchObject({ kind, retryable })
    expect(isRetryableSyncError(await promise.catch((caught: unknown) => caught))).toBe(retryable)
  })

  it('never puts the server message in the error', async () => {
    const rpc: RpcCaller = vi.fn(async () => ({ data: null, error: { code: '23514', message: 'mood_tags sleepless breaks a check' } }))
    const error = await createSupabaseTransport(rpc).pull('checkins', null, 10).catch((caught: unknown) => caught)
    expect(String((error as Error).message)).not.toContain('sleepless')
  })

  it('treats a thrown request (offline) as retryable', async () => {
    const rpc: RpcCaller = vi.fn(async () => Promise.reject(new TypeError('Network request failed')))
    const error = await createSupabaseTransport(rpc).push('checkins', []).catch((caught: unknown) => caught)
    expect(isRetryableSyncError(error)).toBe(true)
  })

  it('treats a malformed response as a retryable response error', async () => {
    const error = await createSupabaseTransport(respond({ accepted: 'nope' })).push('checkins', []).catch((caught: unknown) => caught)
    expect(error).toMatchObject({ kind: 'response', retryable: true })
  })

  it('sends the health epoch with every push and pull when given (F15 5.3)', async () => {
    const rpc = respond({ records: [], next_cursor: null, has_more: false })
    const transport = createSupabaseTransport(rpc, { healthEpoch: async () => 3 })
    await transport.pull('checkins', null, 10)
    await transport.push('checkins', [])
    expect(rpc).toHaveBeenNthCalledWith(1, 'sync_pull', { p_table: 'checkins', p_cursor: null, p_limit: 10, p_health_epoch: 3 })
    expect(rpc).toHaveBeenNthCalledWith(2, 'sync_push', { p_table: 'checkins', p_records: [], p_health_epoch: 3 })
  })

  it('maps health_erased (PT409) to a non-retryable error carrying the server epoch', async () => {
    const rpc: RpcCaller = vi.fn(async () => ({ data: null, error: { code: 'PT409', message: 'health_erased', details: '4' }, status: 409 }))
    const error = await createSupabaseTransport(rpc).pull('checkins', null, 10).catch((caught: unknown) => caught)
    expect(error).toMatchObject({ kind: 'healthErased', retryable: false, healthEpoch: 4 })
    expect(healthErasedEpoch(error)).toBe(4)
    expect(healthErasedEpoch(new SyncTransportError('server', undefined))).toBeNull()
  })

  // Architecture 5.3.12; the answers are those of 20270109100000_server_restore.sql.
  describe('a server that was restored from a backup', () => {
    const refused = (details: string | null): RpcCaller => vi.fn(async () => ({ data: null, error: { code: 'PT410', message: 'server_restored', details }, status: 410 }))
    const errorOf = (rpc: RpcCaller) => createSupabaseTransport(rpc).pull('checkins', null, 10).catch((caught: unknown) => caught)

    it('sends the known restore id with push and pull, and nothing while none is known', async () => {
      const rpc = respond({ accepted: [], records: [], has_more: false })
      let known: string | null = null
      const transport = createSupabaseTransport(rpc, { restoreId: async () => known })
      await transport.pull('checkins', null, 10)
      known = 'r1'
      await transport.pull('checkins', null, 10)
      await transport.push('checkins', [])
      expect(rpc).toHaveBeenNthCalledWith(1, 'sync_pull', { p_table: 'checkins', p_cursor: null, p_limit: 10 })
      expect(rpc).toHaveBeenNthCalledWith(2, 'sync_pull', { p_table: 'checkins', p_cursor: null, p_limit: 10, p_restore_id: 'r1' })
      expect(rpc).toHaveBeenNthCalledWith(3, 'sync_push', { p_table: 'checkins', p_records: [], p_restore_id: 'r1' })
    })

    it('sends the original stamp beside the record, only for a row that has one, and only once a restore is known', async () => {
      const rpc = respond({ accepted: [] })
      let known: string | null = null
      const record = { id: 'a1', updatedAt: '2026-11-30T10:00:00Z', deleted: false, deviceId: null }
      const wire = { id: 'a1', updated_at: '2026-11-30T10:00:00Z', deleted: false, device_id: null }
      const transport = createSupabaseTransport(rpc, { restoreId: async () => known })
      const changes = [
        { operation: 'insert', record, originalStamp: '2026-11-30T19:04:12.123456+00:00' },
        { operation: 'insert', record, originalStamp: null },
      ] as const
      await transport.push('checkins', changes)
      expect(rpc).toHaveBeenLastCalledWith('sync_push', { p_table: 'checkins', p_records: [{ op: 'insert', record: wire }, { op: 'insert', record: wire }] })
      known = 'r1'
      await transport.push('checkins', changes)
      expect(rpc).toHaveBeenLastCalledWith('sync_push', {
        p_restore_id: 'r1',
        p_table: 'checkins',
        p_records: [
          { op: 'insert', record: wire, original_stamp: '2026-11-30T19:04:12.123456+00:00' },
          { op: 'insert', record: wire },
        ],
      })
    })

    it('maps server_restored (PT410) with the restores of its detail; not tried again by itself', async () => {
      const restores = [{ id: 'r1', since: '2026-12-20T09:00:00+00:00' }]
      expect(await errorOf(refused(JSON.stringify({ current: 'r1', restores })))).toMatchObject({
        kind: 'serverRestored',
        retryable: false,
        serverRestore: { current: 'r1', restores },
      })
      expect(await errorOf(refused('{"current": null, "restores": []}'))).toMatchObject({ serverRestore: { current: null, restores: [] } })
    })

    it.each([[null], ['no JSON'], ['[]'], ['{"current": 1, "restores": []}'], ['{"current": "r1"}'], ['{"current": "r1", "restores": [{"id": "r1"}]}']])(
      'a detail it cannot read (%s) stays a refusal without restores',
      async (details) => {
        expect(await errorOf(refused(details))).toMatchObject({ kind: 'serverRestored', retryable: false, serverRestore: null })
      },
    )

    it('maps health_epoch_ahead (PT412); not tried again by itself', async () => {
      const rpc: RpcCaller = vi.fn(async () => ({ data: null, error: { code: 'PT412', message: 'health_epoch_ahead', details: '1' }, status: 412 }))
      expect(await errorOf(rpc)).toMatchObject({ kind: 'healthEpochAhead', retryable: false })
    })
  })

  it('leaves other errors retryable', () => {
    expect(isRetryableSyncError(new Error('anything'))).toBe(true)
  })
})
