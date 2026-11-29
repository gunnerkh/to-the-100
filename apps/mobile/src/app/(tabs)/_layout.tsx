import Ionicons from '@expo/vector-icons/Ionicons'
import { Redirect, Tabs } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { OnboardingLoadingView, OnboardingStorageErrorView } from '../../components'
import { tabs, typography } from '../../consts'
import { useOnboarding, useThemeColors } from '../../hooks'
import { stepPaths } from '../../onboardingFlow'

const TabLayout = () => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { status, completed, currentStep } = useOnboarding()

  if (status === 'loading') return <OnboardingLoadingView />
  if (status === 'error') return <OnboardingStorageErrorView />
  // First run, or onboarding not finished: resume on the screen the user left.
  if (!completed) return <Redirect href={stepPaths[currentStep]} />

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: themeColors.accent,
        tabBarInactiveTintColor: themeColors.secondaryText,
        tabBarStyle: { backgroundColor: themeColors.background },
        tabBarLabelStyle: { fontSize: typography.tabLabel },
        tabBarAllowFontScaling: true,
      }}
    >
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: t(tab.titleKey),
            tabBarButtonTestID: tab.buttonTestID,
            // Icons always come with a text label, so the tab never relies on the icon alone.
            // React Navigation passes the tint colours set above, which are always strings.
            tabBarIcon: ({ color, size }) => (
              <Ionicons name={tab.icon} color={typeof color === 'string' ? color : undefined} size={size} />
            ),
          }}
        />
      ))}
    </Tabs>
  )
}

export default TabLayout
