import { maxWaitingReports, pauseWhenTooManyMs } from './consts'
import { onlyListedFields } from './crashEvent'
import type { PostReport } from './types'

export type CrashTransport = {
  /** Marks a report our filter built. Anything else Sentry hands over is not sent. */
  approve: (eventId: string) => void
  send: (envelope: unknown) => Promise<Record<string, never>>
  flush: (timeoutMs?: number) => Promise<boolean>
  /** For "off" and the wipe: ends what is being sent, and sends nothing any more. */
  discard: () => void
}

type EnvelopeItem = [{ type?: unknown }, { event_id?: unknown }]

/**
 * Sends reports itself instead of through Sentry's transports, which keep unsent ones on the phone. Here an offline
 * report is lost.
 */
export const createCrashTransport = (url: string, post: PostReport, now: () => number = Date.now): CrashTransport => {
  const approved = new Set<unknown>()
  const waiting = new Set<Promise<void>>()
  const ending = new AbortController()
  let pausedUntil = 0

  const reportIn = (envelope: unknown): string | null => {
    const [, items] = envelope as [unknown, EnvelopeItem[]]
    const [, event] = items.find(([header, payload]) => header.type === 'event' && approved.delete(payload.event_id)) ?? []
    const report = onlyListedFields(event)
    // `sdk` holds `infer_ip: never`, so nothing goes out without it.
    if (!report?.sdk) return null
    return [{ event_id: report.event_id }, { type: 'event' }, report].map((part) => JSON.stringify(part)).join('\n')
  }

  const sendReport = async (body: string): Promise<void> => {
    try {
      const { status } = await post(url, {
        method: 'POST',
        // A fixed name: the system's own one can tell more about the phone.
        headers: { 'Content-Type': 'application/x-sentry-envelope', 'User-Agent': 'crash-reports' },
        body,
        credentials: 'omit',
        signal: ending.signal,
      })
      if (status === 429) pausedUntil = now() + pauseWhenTooManyMs
    } catch {
      // Offline or ended: lost, as designed.
    }
  }

  return {
    approve: (eventId) => void approved.add(eventId),
    send: async (envelope) => {
      try {
        if (ending.signal.aborted || now() < pausedUntil || waiting.size >= maxWaitingReports) return {}
        const body = reportIn(envelope)
        if (body === null) return {}
        const sending = sendReport(body)
        waiting.add(sending)
        await sending.finally(() => waiting.delete(sending))
      } catch {
        // A filter that fails sends nothing.
      }
      return {}
    },
    flush: async (timeoutMs) => {
      const isDone = Promise.all(waiting).then(() => true)
      if (ending.signal.aborted || !timeoutMs) return ending.signal.aborted || isDone
      let timer: ReturnType<typeof setTimeout> | undefined
      const limit = new Promise<boolean>((resolve) => {
        timer = setTimeout(() => resolve(false), timeoutMs)
      })
      return Promise.race([isDone, limit]).finally(() => clearTimeout(timer))
    },
    discard: () => {
      approved.clear()
      ending.abort()
    },
  }
}
