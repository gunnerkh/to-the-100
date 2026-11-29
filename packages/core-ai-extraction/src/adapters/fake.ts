import type { VendorCall } from '../prompts.ts'
import { VendorError, type VendorAdapter, type VendorReply } from './types.ts'

/**
 * Offline adapter for tests and local runs. A script decides each answer; the adapter records
 * every call so tests can check exactly what would have reached a vendor. No network.
 *
 * Script answers:
 *   { raw }              the vendor returns this text
 *   { error: 'vendor' }  the vendor fails (HTTP 500-style)
 *   { error: 'hang' }    the vendor never answers; only the abort signal ends the call
 */

export type FakeAnswer = { raw: string } | { error: 'vendor' } | { error: 'hang' }

export type FakeScript = (call: VendorCall, callNumber: number) => FakeAnswer | Promise<FakeAnswer>

export type FakeAdapter = VendorAdapter & { calls: VendorCall[] }

export const fakeAdapterId = 'fake'

const abortError = (): DOMException => new DOMException('The vendor call was aborted', 'AbortError')

const waitForAbort = (signal: AbortSignal): Promise<never> =>
  new Promise((_resolve, rejectPromise) => {
    if (signal.aborted) {
      rejectPromise(abortError())
      return
    }
    signal.addEventListener('abort', () => rejectPromise(abortError()), { once: true })
  })

export const createFakeAdapter = (script: FakeScript): FakeAdapter => {
  const calls: VendorCall[] = []
  return {
    id: fakeAdapterId,
    model: 'fake',
    region: 'local',
    isFake: true,
    calls,
    generate: async (call: VendorCall, signal: AbortSignal): Promise<VendorReply> => {
      calls.push(call)
      if (signal.aborted) throw abortError()
      const answer = await script(call, calls.length)
      if ('error' in answer) {
        if (answer.error === 'hang') return waitForAbort(signal)
        throw new VendorError('fake vendor error', 500)
      }
      if (signal.aborted) throw abortError()
      return {
        raw: answer.raw,
        usage: {
          inputTokens: Math.ceil((call.systemPrompt.length + call.userText.length) / 4),
          outputTokens: Math.ceil(answer.raw.length / 4),
          images: call.media?.mimeType.startsWith('image/') ? 1 : 0,
          audioClips: call.media?.mimeType.startsWith('audio/') ? 1 : 0,
        },
      }
    },
  }
}
