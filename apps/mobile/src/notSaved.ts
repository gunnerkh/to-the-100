import type { TranslationKey } from '@tothe100/core-i18n'
import type { HealthSaveRefusal } from '@tothe100/platform-storage'

/** What the person reads when the health agreement refused a save (RF-250, design README 7.1). Never with "Try again". */
export const notSavedKeys: Record<HealthSaveRefusal, TranslationKey> = {
  healthOff: 'common.notSaved.healthOff',
  agreementNeeded: 'common.notSaved.agreementNeeded',
  updateFirst: 'common.notSaved.updateFirst',
}
