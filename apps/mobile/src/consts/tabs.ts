import type Ionicons from '@expo/vector-icons/Ionicons'
import type { TranslationKey } from '@tothe100/core-i18n'
import type { ComponentProps } from 'react'

type IconName = ComponentProps<typeof Ionicons>['name']

export type TabDefinition = {
  // Route file name under src/app/(tabs).
  name: 'index' | 'progress' | 'family' | 'me'
  titleKey: TranslationKey
  icon: IconName
  // End-to-end test ID of the tab bar button, `tabs.bar.<tab>` (docs/qa/e2e.md). Maestro flows depend on it.
  buttonTestID: `tabs.bar.${string}`
}

// Order matches the design README, section 2.
export const tabs: readonly TabDefinition[] = [
  { name: 'index', titleKey: 'tabs.home', icon: 'home-outline', buttonTestID: 'tabs.bar.home' },
  { name: 'progress', titleKey: 'tabs.progress', icon: 'trending-up-outline', buttonTestID: 'tabs.bar.progress' },
  { name: 'family', titleKey: 'tabs.family', icon: 'people-outline', buttonTestID: 'tabs.bar.family' },
  { name: 'me', titleKey: 'tabs.me', icon: 'person-outline', buttonTestID: 'tabs.bar.me' },
]
