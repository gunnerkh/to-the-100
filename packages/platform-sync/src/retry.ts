import type { RetryOptions } from './types'

export const defaultRetryOptions: RetryOptions = {
  maxAttempts: 4,
  baseDelayMs: 500,
  maxDelayMs: 30_000,
  isRetryable: () => true,
  sleep: (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
  random: Math.random,
}

/**
 * Wait before retry number `retry` (0 for the first retry): exponential, capped, with jitter
 * between half and the full delay, so many phones coming back online do not retry in step.
 */
export const backoffDelay = (retry: number, options: Pick<RetryOptions, 'baseDelayMs' | 'maxDelayMs' | 'random'>) => {
  const ceiling = Math.min(options.maxDelayMs, options.baseDelayMs * 2 ** retry)
  return Math.round(ceiling * (0.5 + options.random() / 2))
}

/** Runs `call`, retrying thrown errors with back-off. Rethrows the last error. */
export const withRetry = async <T>(call: () => Promise<T>, options: RetryOptions): Promise<T> => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await call()
    } catch (error) {
      if (attempt >= options.maxAttempts || !options.isRetryable(error)) throw error
      await options.sleep(backoffDelay(attempt - 1, options))
    }
  }
}
