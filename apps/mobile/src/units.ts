import { expoSecureKeyStore, readSecureItemNow } from '@tothe100/platform-storage'
import { getLocales } from 'expo-localization'
import { unitsForRegion } from './measureUnits'
import { createUnitSetting } from './unitChoice'

/** The units the person chose, or the region's. Read here, when the module loads, like the language (i18n.ts). */
export const appUnits = createUnitSetting({
  store: expoSecureKeyStore,
  readNow: readSecureItemNow,
  regionUnits: () => unitsForRegion(getLocales()[0]?.regionCode ?? null),
})
