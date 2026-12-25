import { Redirect, useRouter } from 'expo-router'
import { CrashReportsScreen } from '../components'
import { appCrashReports } from '../crashReportServices'

// Me → Privacy and data → "Crash reports" (RF-196). Pushed, with its own Back arrow. Without an address there is nothing
// to say yes to, so a link leads to Me.
const CrashReportsRoute = () => {
  const router = useRouter()
  const crashReports = appCrashReports()
  if (!crashReports.isAvailable) return <Redirect href="/me" />
  return <CrashReportsScreen crashReports={crashReports} onDone={() => router.back()} />
}

export default CrashReportsRoute
