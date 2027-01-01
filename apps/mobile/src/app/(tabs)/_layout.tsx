import Ionicons from '@expo/vector-icons/Ionicons'
import { Redirect, Tabs } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { OnboardingLoadingView, OnboardingStorageErrorView, tabBarHeightFor, TabBarLabel } from '../../components'
import { radius, tabs } from '../../consts'
import { useOnboarding, useThemeColors } from '../../hooks'
import { resumeStep, stepPaths } from '../../onboardingFlow'
import { tabAccessibilityLabel } from '../../tabAccessibility'

const TabLayout = () => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { bottom: bottomInset } = useSafeAreaInsets()
  const { fontScale } = useWindowDimensions()
  const { status, answers, completed, currentStep, healthConsent } = useOnboarding()

  if (status === 'loading') return <OnboardingLoadingView />
  if (status === 'error') return <OnboardingStorageErrorView />
  // First run, or onboarding not finished: resume on the screen the user left.
  if (!completed) return <Redirect href={stepPaths[resumeStep(currentStep, healthConsent, answers.alcohol)]} />

  const barHeight = tabBarHeightFor({ bottomInset, fontScale })

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: themeColors.accent,
        tabBarInactiveTintColor: themeColors.secondaryText,
        sceneStyle: { backgroundColor: themeColors.background },
        // The page's colour shows beside the round corners.
        tabBarBackground: () => (
          <View style={[styles.fill, { backgroundColor: themeColors.background }]}>
            <View style={[styles.fill, styles.bar, { backgroundColor: themeColors.card }]} />
          </View>
        ),
        tabBarStyle: { backgroundColor: themeColors.background, borderTopWidth: 0, elevation: 0, ...(barHeight !== null && { height: barHeight }) },
      }}
    >
      {tabs.map((tab, index) => (
        // RF-109: our own one-line label, capped at 1.2x. React Navigation still takes
        // the long-press large-content title from `title`, and the spoken label is set below.
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: t(tab.titleKey),
            tabBarAccessibilityLabel: tabAccessibilityLabel(t, {
              label: t(tab.titleKey),
              position: index + 1,
              count: tabs.length,
              platform: Platform.OS,
            }),
            tabBarButtonTestID: tab.buttonTestID,
            tabBarLabel: ({ focused, color, children, position }) => <TabBarLabel title={children} color={color} position={position} isChosen={focused} />,
            // Icons always come with a text label, so the tab never relies on the icon alone.
            // React Navigation passes the tint colours set above, which are always strings.
            tabBarIcon: ({ focused, color, size }) => (
              <Ionicons name={focused ? tab.chosenIcon : tab.icon} color={typeof color === 'string' ? color : undefined} size={size} />
            ),
          }}
        />
      ))}
    </Tabs>
  )
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  bar: {
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
  },
})

export default TabLayout
