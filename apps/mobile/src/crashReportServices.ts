import { createCrashReports, type CrashChoice, type CrashReports } from '@tothe100/platform-crash-reports'
import { expoSecureKeyStore, type SecureKeyStore } from '@tothe100/platform-storage'
import Constants from 'expo-constants'
import { File, Paths } from 'expo-file-system'
import { Platform } from 'react-native'

// The app's wiring for crash reports (architecture 11.2, RF-196). The rules are in platform-crash-reports.

/** The yes, in secure storage on this phone only, so it can be read when the database can't be opened. */
export const crashReportsKey = 'tothe100.crash-reports.v1'

// iOS keeps secure storage when the app is deleted, but not the app's files. So the yes counts only while this empty
// file is there too, and a reinstall asks again.
const installMark = (): File => new File(Paths.document, 'crash-reports-on')

export const createCrashChoice = (store: SecureKeyStore): CrashChoice => ({
  isYes: async () => {
    if ((await store.getItem(crashReportsKey)) !== 'yes') return false
    if (installMark().exists) return true
    await store.removeItem(crashReportsKey)
    return false
  },
  saveYes: async () => {
    const mark = installMark()
    if (!mark.exists) mark.create()
    await store.setItem(crashReportsKey, 'yes')
  },
  clear: async () => {
    await store.removeItem(crashReportsKey)
    try {
      const mark = installMark()
      if (mark.exists) mark.delete()
    } catch {
      // The yes is gone, and the file says nothing without it. A wipe must not stop here.
    }
  },
})

const buildNumber = (): string | null => {
  const build = Constants.platform?.ios?.buildNumber ?? Constants.platform?.android?.versionCode
  return build ? String(build) : null
}

const systemVersion = (): string => (Platform.OS === 'android' ? Platform.constants.Release : String(Platform.Version))

let crashReports: CrashReports | null = null

export const appCrashReports = (): CrashReports => {
  crashReports ??= createCrashReports({
    dsn: process.env.EXPO_PUBLIC_CRASH_REPORT_DSN,
    isReleaseBuild: !__DEV__,
    app: {
      version: Constants.expoConfig?.version ?? '0.0.0',
      build: buildNumber(),
      variant: String(Constants.expoConfig?.extra?.variant ?? 'local'),
    },
    phone: { system: Platform.OS === 'android' ? 'Android' : 'iOS', version: systemVersion() },
    choice: createCrashChoice(expoSecureKeyStore),
    post: (url, request) => fetch(url, request),
  })
  return crashReports
}
