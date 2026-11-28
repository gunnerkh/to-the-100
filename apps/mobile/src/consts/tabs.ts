import type Ionicons from '@expo/vector-icons/Ionicons'
import type { TranslationKey } from '@tothe100/core-i18n'
import type { ComponentProps } from 'react'

type IconName = ComponentProps<typeof Ionicons>['name']

export type TabDefinition = {
  // Route file name under src/app/(tabs).
  name: 'index' | 'progress' | 'family' | 'me'
  titleKey: TranslationKey
  icon: IconName
}

// Order matches the design README, section 2.
export const tabs: readonly TabDefinition[] = [
  { name: 'index', titleKey: 'tabs.home', icon: 'home-outline' },
  { name: 'progress', titleKey: 'tabs.progress', icon: 'trending-up-outline' },
  { name: 'family', titleKey: 'tabs.family', icon: 'people-outline' },
  { name: 'me', titleKey: 'tabs.me', icon: 'person-outline' },
]
