import { createContext } from 'react'
import { maxFontSizeMultiplier } from './consts'

// How far headings grow with the system text size in this part of the app. A dialog sets a lower limit for all its titles.
export const HeadingLimitContext = createContext<number>(maxFontSizeMultiplier)
