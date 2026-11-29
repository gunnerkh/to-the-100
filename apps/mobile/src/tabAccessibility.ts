import type { TFunction } from 'i18next'

export type TabLabelInput = {
  label: string
  // 1-based position in the tab bar.
  position: number
  count: number
  platform: string
}

// Spoken label of a tab bar button. On iOS, React Navigation's default label adds an English
// "tab, 1 of 4" in every language (Malik, 29 Nov). Its iOS button has the "button" role, not "tab"
// (role "tab" is not announced reliably there), so VoiceOver itself never says "tab": the translated
// label carries the word once, and VoiceOver adds its own "button" and "selected" in the device language.
// Android uses role "tab", which TalkBack announces itself, so the plain label is kept there.
export const tabAccessibilityLabel = (t: TFunction, { label, position, count, platform }: TabLabelInput): string | undefined =>
  platform === 'ios' ? t('tabs.a11y.label', { label, position, count }) : undefined
