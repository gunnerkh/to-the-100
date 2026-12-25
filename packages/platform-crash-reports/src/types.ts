export type CrashAppInfo = { version: string; build: string | null; variant: string }

export type CrashPhoneInfo = { system: 'iOS' | 'Android'; version: string }

/** Where the yes is kept: on this phone only, and gone after a wipe or a reinstall. No answer and "no" are the same. */
export type CrashChoice = {
  isYes: () => Promise<boolean>
  saveYes: () => Promise<void>
  clear: () => Promise<void>
}

export type PostReport = (
  url: string,
  request: { method: 'POST'; headers: Record<string, string>; body: string; credentials: 'omit'; signal: AbortSignal },
) => Promise<{ status: number }>

type CrashFrame = { function?: string; filename: string; lineno: number; colno: number }

/** Everything a crash report may hold (architecture 11.2, "What is sent"). A new field needs Dr. Fatima's ruling. */
export type CrashEvent = {
  /** Random, new for every report. */
  event_id: string
  timestamp: number
  platform: 'javascript'
  release: string
  dist?: string
  environment?: string
  contexts: { os: { name: 'iOS' | 'Android'; version?: string } }
  tags?: { storage_code: string }
  exception: { values: [{ type: string; stacktrace?: { frames: CrashFrame[] } }] }
  debug_meta?: { images: { type: 'sourcemap'; code_file: string; debug_id: string }[] }
  /** `infer_ip`: tells the service not to add the sender's internet address to the report. */
  sdk?: { name: string; version: string; settings: { infer_ip: 'never' } }
}
