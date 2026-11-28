import { useColorScheme } from 'react-native'
import { colors } from '../consts'

export const useThemeColors = () => colors[useColorScheme() === 'dark' ? 'dark' : 'light']
