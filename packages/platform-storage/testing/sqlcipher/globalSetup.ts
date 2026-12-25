import { buildSqlCipherDriver } from './buildSqlCipherDriver'
import { removeLeftFolders } from './phoneFile'

// One build before the test files start side by side. When it fails, only the tests that need it fail, each with the
// reason (they build it again); they are never skipped, because a skipped upgrade test looks like a passed one.
export const setup = (): void => {
  removeLeftFolders()
  try {
    buildSqlCipherDriver()
  } catch {
    // Reported by the tests.
  }
}
