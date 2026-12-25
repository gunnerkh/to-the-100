import { crashAddressFrom } from './crashAddress'
import { createCrashTransport } from './crashTransport'
import { sentryOptions, type SentrySdk } from './sentryOptions'
import type { CrashAppInfo, CrashChoice, CrashPhoneInfo, PostReport } from './types'

export type CrashReportsOptions = {
  dsn: string | undefined
  isReleaseBuild: boolean
  app: CrashAppInfo
  phone: CrashPhoneInfo
  choice: CrashChoice
  post: PostReport
  /** For tests. Loaded only after a yes, so before it not even Sentry's code runs. */
  loadSdk?: () => Promise<SentrySdk>
}

export type CrashReports = {
  /** False in a development build and without an EU address: then there is nothing to ask or to turn on. */
  isAvailable: boolean
  /** On every app start: starts only after an earlier yes. Never throws. */
  start: () => Promise<void>
  isOn: () => Promise<boolean>
  /** The person said yes. Throws when that can't be saved, and then nothing starts. */
  turnOn: () => Promise<void>
  /** Stops at once and discards unsent reports, then forgets the yes. Throws when that can't be saved. */
  turnOff: () => Promise<void>
  /** An error the app caught itself. Does nothing while off. Never throws. */
  report: (error: unknown) => void
}

type Session = { report: (error: unknown) => void; end: () => void }

export const createCrashReports = ({
  dsn,
  isReleaseBuild,
  app,
  phone,
  choice,
  post,
  loadSdk = () => import('@sentry/react-native'),
}: CrashReportsOptions): CrashReports => {
  const address = isReleaseBuild ? crashAddressFrom(dsn) : null
  let session: Session | null = null
  // Goes up with every change, so a start that was still waiting never overtakes an "off".
  let change = 0
  let starting: Promise<void> = Promise.resolve()
  let lastWrite: Promise<unknown> = Promise.resolve()

  // One after the other, so the last tap is what stays saved.
  const write = (task: () => Promise<void>): Promise<void> => {
    const next = lastWrite.then(task, task)
    lastWrite = next.catch(() => undefined)
    return next
  }

  const open = async (ownChange: number): Promise<void> => {
    if (!address) return
    try {
      const sdk = await loadSdk()
      if (session || ownChange !== change) return
      const transport = createCrashTransport(address.url, post)
      session = {
        report: (error) => void sdk.captureException(error),
        end: () => {
          transport.discard()
          // Not `close()`: it first waits for Sentry's own work, without a limit, and that can get stuck.
          const client = sdk.getClient()
          if (client) client.getOptions().enabled = false
        },
      }
      sdk.init(sentryOptions({ sdk, dsn: address.dsn, app, phone, transport }))
    } catch {
      // Without Sentry the app works as before, with no reports.
    }
  }

  const startAfterEarlierYes = async (): Promise<void> => {
    change += 1
    const ownChange = change
    const isYes = await choice.isYes().catch(() => false)
    if (isYes) await open(ownChange)
  }

  const reportNow = (error: unknown): void => {
    try {
      session?.report(error)
    } catch {
      // A report never causes a second problem.
    }
  }

  return {
    isAvailable: address !== null,
    start: () => {
      if (address) starting = startAfterEarlierYes()
      return starting
    },
    isOn: async () => address !== null && (await choice.isYes()),
    turnOn: async () => {
      if (!address) return
      change += 1
      const ownChange = change
      await write(choice.saveYes)
      await open(ownChange)
    },
    turnOff: async () => {
      change += 1
      session?.end()
      session = null
      await write(choice.clear)
    },
    report: (error) => {
      if (session) reportNow(error)
      // The app start is still reading the answer, and the database can fail first. Without a yes this error is dropped.
      else if (address) void starting.then(() => reportNow(error))
    },
  }
}
