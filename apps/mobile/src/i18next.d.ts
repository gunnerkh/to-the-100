import type { TranslationResource } from '@tothe100/core-i18n'

// Makes t('...') keys type-checked against the English resource.
// `interface` is required here: module augmentation only works through declaration merging.
declare module 'i18next' {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- declaration merging
  interface CustomTypeOptions {
    defaultNS: 'translation'
    resources: { translation: TranslationResource }
  }
}
