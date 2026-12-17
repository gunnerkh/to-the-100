import type * as Expo from 'expo'
import type { NeedHelpServices } from './components'
import type * as NeedHelpServicesModule from './needHelpServices'

// Hirao on #389: a build without the ExpoClipboard native module (an older dev client or binary, or an update sent to
// one) must still start. needHelpServices is imported by the root layout, so loading it can't touch the module; only
// "Copy number" needs it, and there a missing module is a failed copy (the number stays as selectable text).

type ExpoModule = typeof Expo

// The real expo-clipboard and the real `expo` loaders, with no ExpoClipboard in the binary: the required loader throws,
// the optional one answers null, as on a phone whose build predates the dependency.
const withoutClipboardModule = () => {
  jest.doMock('expo', () => {
    const actual = jest.requireActual<ExpoModule>('expo')
    return {
      ...actual,
      requireNativeModule: (name: string) => {
        if (name === 'ExpoClipboard') throw new Error("Cannot find native module 'ExpoClipboard'")
        return actual.requireNativeModule(name)
      },
      requireOptionalNativeModule: (name: string) => (name === 'ExpoClipboard' ? null : actual.requireOptionalNativeModule(name)),
    }
  })
  jest.doMock('expo-clipboard', () => jest.requireActual('expo-clipboard'))
}

const loadServices = (): NeedHelpServices => {
  let services: NeedHelpServices | undefined
  jest.isolateModules(() => {
    const { createNeedHelpServices } = jest.requireActual<typeof NeedHelpServicesModule>('./needHelpServices')
    services = createNeedHelpServices()
  })
  if (!services) throw new Error('needHelpServices did not load')
  return services
}

describe('needHelpServices without the clipboard module (#389)', () => {
  afterEach(() => {
    jest.dontMock('expo')
    jest.dontMock('expo-clipboard')
  })

  it('loads without throwing, and copyText rejects so the screen keeps the number as text', async () => {
    withoutClipboardModule()
    let services: NeedHelpServices | undefined
    expect(() => {
      services = loadServices()
    }).not.toThrow()
    await expect(services?.copyText('112')).rejects.toThrow()
  })

  it('copies through the native module when the build has it', async () => {
    const setStringAsync = jest.fn(async () => true)
    jest.doMock('expo', () => {
      const actual = jest.requireActual<ExpoModule>('expo')
      return {
        ...actual,
        requireOptionalNativeModule: (name: string) => (name === 'ExpoClipboard' ? { setStringAsync } : actual.requireOptionalNativeModule(name)),
      }
    })
    const services = loadServices()
    await services.copyText('116 123')
    expect(setStringAsync).toHaveBeenCalledWith('116 123', {})
  })
})
