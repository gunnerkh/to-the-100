import type { TranslationKey } from '@tothe100/core-i18n'
import type {
  HealthCoverageReport,
  HealthDataSource,
  HealthPermissionStatus,
  HealthPlatform,
  SleepNight,
} from '@tothe100/platform-health'
import type { TFunction } from 'i18next'

export type HealthSummaryMeta = {
  osVersion: string
  appVersion: string
}

const pad = (value: number) => String(Math.abs(value)).padStart(2, '0')

// Local date and time with the UTC offset, so a time zone change (test case T10) is visible in the export.
export const formatLocalDateTime = (date: Date): string => {
  const offsetMinutes = -date.getTimezoneOffset()
  const sign = offsetMinutes >= 0 ? '+' : '-'
  const offset = `${pad(Math.trunc(offsetMinutes / 60))}:${pad(offsetMinutes % 60)}`
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  return `${day} ${pad(date.getHours())}:${pad(date.getMinutes())} UTC${sign}${offset}`
}

export const splitMinutes = (totalMinutes: number) => ({
  hours: Math.floor(totalMinutes / 60),
  minutes: totalMinutes % 60,
})

export const permissionLabelKey = (platform: HealthPlatform, permission: HealthPermissionStatus): TranslationKey => {
  switch (permission.state) {
    case 'granted':
      return 'debugHealth.state.granted'
    case 'notInstalled':
      return 'debugHealth.state.notInstalled'
    case 'unsupported':
      return 'debugHealth.state.unsupported'
    case 'deniedOrUnknown':
      return platform === 'ios' ? 'debugHealth.state.deniedOrUnknownIos' : 'debugHealth.state.deniedOrUnknownAndroid'
  }
}

export const accessLineKeys = (permission: HealthPermissionStatus): TranslationKey[] => [
  permission.grantedDataTypes.includes('steps') ? 'debugHealth.access.stepsAllowed' : 'debugHealth.access.stepsNotAllowed',
  permission.grantedDataTypes.includes('sleep') ? 'debugHealth.access.sleepAllowed' : 'debugHealth.access.sleepNotAllowed',
]

export const platformLabelKey = (platform: HealthPlatform): TranslationKey =>
  platform === 'ios' ? 'debugHealth.details.platformIos' : 'debugHealth.details.platformAndroid'

export const nightLine = (t: TFunction, night: SleepNight): string => {
  if (night.sessionCount === 0) {
    return t('debugHealth.night.nothing', { date: night.date })
  }
  // Phone-only sleep schedules record "in bed" without asleep stages.
  const useAsleep = night.asleepMinutes > 0
  const duration = splitMinutes(useAsleep ? night.asleepMinutes : night.inBedMinutes)
  return useAsleep
    ? t('debugHealth.night.asleep', { date: night.date, ...duration })
    : t('debugHealth.night.inBed', { date: night.date, ...duration })
}

// Apple built-in sources are named after the device ("Sam's iPhone"), so the export never includes them by name.
const exportSourceNames = (t: TFunction, sources: readonly HealthDataSource[]): string => {
  if (sources.length === 0) {
    return t('debugHealth.sources.none')
  }
  const names = sources.map((source) => (source.isBuiltInDevice ? t('debugHealth.sources.builtInDevice') : source.name))
  return [...new Set(names)].join(', ')
}

// Text for the share sheet and the device test sheet: counts, percentages and app names only.
// Per-day step counts and sleep times stay on the phone.
export const buildHealthSummaryText = (t: TFunction, report: HealthCoverageReport, meta: HealthSummaryMeta): string => {
  const { stepsCoverage, sleepCoverage } = report
  return [
    t('debugHealth.export.title'),
    t(platformLabelKey(report.platform)),
    t('debugHealth.details.osVersion', { version: meta.osVersion }),
    t('debugHealth.details.appVersion', { version: meta.appVersion }),
    t('debugHealth.details.timeZone', { timeZone: report.timeZone }),
    t('debugHealth.details.readAt', { time: formatLocalDateTime(report.generatedAt) }),
    '',
    t('debugHealth.sections.access'),
    t(permissionLabelKey(report.platform, report.permission)),
    ...accessLineKeys(report.permission).map((key) => t(key)),
    '',
    t('debugHealth.sections.steps', { days: stepsCoverage.totalDays }),
    t('debugHealth.coverage.daysWithSteps', {
      count: stepsCoverage.daysWithSteps,
      total: stepsCoverage.totalDays,
      percent: stepsCoverage.percentWithSteps,
    }),
    t('debugHealth.coverage.daysAtLeast', {
      threshold: stepsCoverage.threshold,
      count: stepsCoverage.daysAtLeastThreshold,
      total: stepsCoverage.totalDays,
      percent: stepsCoverage.percentAtLeastThreshold,
    }),
    '',
    t('debugHealth.sections.sleep', { days: sleepCoverage.totalNights }),
    t('debugHealth.coverage.nightsWithSleep', {
      count: sleepCoverage.nightsWithSleep,
      total: sleepCoverage.totalNights,
      percent: sleepCoverage.percentWithSleep,
    }),
    '',
    t('debugHealth.sections.sources'),
    t('debugHealth.sources.stepsLine', { names: exportSourceNames(t, report.sources.steps) }),
    t('debugHealth.sources.sleepLine', { names: exportSourceNames(t, report.sources.sleep) }),
    '',
    t('debugHealth.export.noDailyValues'),
  ].join('\n')
}
