export type CrashAddress = { dsn: string; url: string }

const dsnPattern = /^https:\/\/([0-9a-f]{32})@((?:[a-z0-9-]+\.)+de\.sentry\.io)\/(\d+)$/

/** The address from the build setting, or null when it is missing or isn't in Sentry's EU region: then nothing starts. */
export const crashAddressFrom = (dsn: string | undefined): CrashAddress | null => {
  const [, key, host, project] = dsnPattern.exec(dsn ?? '') ?? []
  if (!dsn || !key || !host || !project) return null
  return { dsn, url: `https://${host}/api/${project}/envelope/?sentry_version=7&sentry_key=${key}` }
}
