import type Ionicons from '@expo/vector-icons/Ionicons'
import type { TranslationKey } from '@tothe100/core-i18n'
import type { ComponentProps } from 'react'

type IconName = ComponentProps<typeof Ionicons>['name']

export type TabDefinition = {
  // Route file name under src/app/(tabs).
  name: 'index' | 'progress' | 'me'
  titleKey: TranslationKey
  icon: IconName
  // Filled for the chosen tab. Progress is a line icon and has no filled form.
  chosenIcon: IconName
  // End-to-end test ID of the tab bar button, `tabs.bar.<tab>` (docs/qa/e2e.md). Maestro flows depend on it.
  buttonTestID: `tabs.bar.${string}`
}

// Order matches the design README, section 2. Family (third) has no tab until its screen exists (F10). Expo Router shows no tab for a route left out here.
export const tabs: readonly TabDefinition[] = [
  { name: 'index', titleKey: 'tabs.home', icon: 'home-outline', chosenIcon: 'home', buttonTestID: 'tabs.bar.home' },
  { name: 'progress', titleKey: 'tabs.progress', icon: 'trending-up-outline', chosenIcon: 'trending-up-outline', buttonTestID: 'tabs.bar.progress' },
  { name: 'me', titleKey: 'tabs.me', icon: 'person-outline', chosenIcon: 'person', buttonTestID: 'tabs.bar.me' },
]
