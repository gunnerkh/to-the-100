import { useColorScheme } from 'react-native'
import type { ColorScheme } from '../consts'

// Dark mode follows the phone (founder, 25 Dec 2026). No answer from the phone means light.
export const useAppColorScheme = (): ColorScheme => (useColorScheme() === 'dark' ? 'dark' : 'light')
