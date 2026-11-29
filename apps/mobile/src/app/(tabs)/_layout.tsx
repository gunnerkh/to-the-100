import Ionicons from '@expo/vector-icons/Ionicons'
import { Tabs } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { tabs, typography } from '../../consts'
import { useThemeColors } from '../../hooks'

const TabLayout = () => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()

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
