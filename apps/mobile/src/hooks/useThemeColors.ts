import { colors } from '../consts'
import { useAppColorScheme } from './useAppColorScheme'

export const useThemeColors = () => colors[useAppColorScheme()]
