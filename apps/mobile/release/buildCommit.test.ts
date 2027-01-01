/**
 * @jest-environment node
 */
import type { ConfigContext, ExpoConfig } from 'expo/config'

// MOB-005: the version stays the same from one test build to the next, so the app also needs the build's commit to notice an
// update. EAS gives it to the build in EAS_BUILD_GIT_COMMIT_HASH.
const extra = (): ExpoConfig['extra'] => jest.requireActual<{ default: (context: ConfigContext) => ExpoConfig }>('../app.config').default({ config: {} } as ConfigContext).extra

describe('the commit of a build', () => {
  const before = process.env.EAS_BUILD_GIT_COMMIT_HASH
  afterEach(() => {
    if (before === undefined) delete process.env.EAS_BUILD_GIT_COMMIT_HASH
    else process.env.EAS_BUILD_GIT_COMMIT_HASH = before
  })

  it('is in the app config of an EAS build', () => {
    process.env.EAS_BUILD_GIT_COMMIT_HASH = '0123456789abcdef0123456789abcdef01234567'
    expect(extra()).toMatchObject({ buildCommit: '0123456789abcdef0123456789abcdef01234567' })
  })

  it('is left out of a local build', () => {
    delete process.env.EAS_BUILD_GIT_COMMIT_HASH
    expect(extra()?.buildCommit).toBeUndefined()
  })
})
