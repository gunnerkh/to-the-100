const sundayRegions =
  'AG AS BD BR BS BT BW BZ CA CO DM DO ET GT GU HK HN ID IL IN JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW'
const saturdayRegions = 'AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY'

const startingOn = (regions: string, weekday: number) => regions.split(' ').map((region) => [region, weekday] as const)

/**
 * The regions whose week doesn't start on Monday (Unicode CLDR `weekData`): 0 = Sunday, 6 = Saturday, 5 = Friday. A table,
 * because Hermes doesn't tell it (`Intl.Locale` has no week there).
 */
export const firstWeekdayByRegion: Readonly<Record<string, number>> = Object.fromEntries([
  ...startingOn(sundayRegions, 0),
  ...startingOn(saturdayRegions, 6),
  ...startingOn('MV', 5),
])

// Health readings can be dated back this far (health-numbers.md 4.6, K-c).
export const readingYearsBack = 5
