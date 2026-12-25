import { appIconName, appNames } from '../consts/appName'

// Earlier names stay here, so an old text can't bring one back.
const formerNames = ['To-the-100']

const names: readonly string[] = [...new Set<string>([...formerNames, ...Object.values(appNames), appIconName])]

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// A Latin name counts only as a whole word ("Hale", not "Inhale" or "Haley").
const patternOf = (name: string): RegExp => new RegExp(`(?<![A-Za-z])${escape(name)}(?![A-Za-z])`)

/** The app names written out in a text that should say `{app}` or `{appIcon}`. */
export const findFixedAppNames = (text: string): string[] => names.filter((name) => patternOf(name).test(text))
