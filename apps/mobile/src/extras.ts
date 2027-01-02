import { expoSecureKeyStore, readSecureItemNow } from '@tothe100/platform-storage'
import { createExtrasEveryDaySetting } from './extrasEveryDay'

/** The app's one copy of "Show Extras every day". Read here, when the module loads, like the units (units.ts). */
export const appExtrasEveryDay = createExtrasEveryDaySetting({ store: expoSecureKeyStore, readNow: readSecureItemNow })
