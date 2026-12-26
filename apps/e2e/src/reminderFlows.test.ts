import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createI18n, en, flattenKeys } from '@tothe100/core-i18n'
import { describe, expect, it } from 'vitest'
import { appHasTestId, readAppTestIds } from './appTestIds'
import { extractTestIds, flowMatchesText, isRunnableByDefault, listFlows, listSubflows, needsSeedLink, textWithSubflows } from './flows'
import { reminderTestIds, reviewDayChoiceTestIds } from './reminderTestIds'
import { isValidTestId } from './testIds'

// Me → Notifications (docs/design/notifications.md NT7, story NT7): the walk-through and its test IDs.
const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const mobileSource = join(packageRoot, '..', 'mobile', 'src')
const flows = listFlows(join(packageRoot, 'flows'))
const allFiles = [...flows, ...listSubflows(join(packageRoot, 'flows'))]
const appIds = readAppTestIds(mobileSource, new Set(flattenKeys(en)))
const reminderFlows = flows.filter((flow) => flow.tags.includes('reminders'))
const { t } = createI18n({ language: 'en' })
const separator = t('settings.notifications.summarySeparator')
const checkInAt = (time: string) => t('settings.notifications.summaryCheckIn', { time })
const reviewOnSunday = t('settings.notifications.summaryReview', { day: 'Sunday' })

describe('Reminder settings flow', () => {
  it('is reminder-settings.yaml, which runs by default and needs no seed', () => {
    expect(reminderFlows.map((flow) => flow.name)).toEqual(['reminder-settings.yaml'])
    expect(reminderFlows.every((flow) => isRunnableByDefault(flow) && !needsSeedLink(flow))).toBe(true)
  })

  it('selects only test IDs the app sets', () => {
    const ids = reminderFlows.flatMap((flow) => textWithSubflows(flow.path, flow.text).flatMap(extractTestIds))
    expect([...new Set(ids)].filter((testId) => !appHasTestId(appIds, testId))).toEqual([])
  })

  it('expects the strings from core-i18n', () => {
    const text = reminderFlows[0]?.text ?? ''
    const expected = [
      t('settings.notifications.title'),
      [checkInAt('20:00'), reviewOnSunday].join(separator),
      [checkInAt('19:00'), reviewOnSunday].join(separator),
      reviewOnSunday,
      t('settings.notifications.summaryOff'),
      ...['20:00', '19:00'].map((time) => t('settings.notifications.checkIn.timeA11y', { time })),
      ...['18:00', '21:00'].map((time) => t('settings.notifications.review.timeA11y', { time })),
      ...['08:00', '19:30', '19:00', '21:00'].map((time) => `${t('settings.notifications.time')}, ${time}`),
      ...(['decrease', 'increase'] as const).map((direction) => t(`common.stepper.${direction}`, { label: t('settings.notifications.time') })),
      t('settings.notifications.review.timeHelper', { from: '08:00', to: '21:00' }),
      t('settings.notifications.quietHours', { from: '21:30', to: '08:00' }),
    ]
    expect(expected.filter((line) => !flowMatchesText(text, line))).toEqual([])
  })

  it('every flow uses only listed IDs of this screen, and never waits for the review day choice', () => {
    for (const flow of allFiles) {
      const used = extractTestIds(flow.text).filter((testId) => /^(tabs\.)?me\.notifications(\.|$)/.test(testId))
      expect(used.filter((testId) => ![...reminderTestIds, ...reviewDayChoiceTestIds].includes(testId)), flow.name).toEqual([])
      const lines = flow.text.split('\n')
      lines.forEach((line, index) => {
        if (!reviewDayChoiceTestIds.some((testId) => line.trim() === `id: ${testId}`)) return
        expect(lines[index - 1]?.trim(), `${flow.name}:${index + 1}`).toBe('- assertNotVisible:')
      })
    }
  })
})

describe('Reminder settings test IDs', () => {
  const listed = [...reminderTestIds, ...reviewDayChoiceTestIds]

  it('follow the convention, each once', () => {
    expect(listed.filter((testId) => !isValidTestId(testId))).toEqual([])
    expect(new Set(listed).size).toBe(listed.length)
  })

  it('are all set by the app', () => {
    // `${testID}Helper` ends inside a segment, which the reader of the app's IDs doesn't follow.
    const timeRow = readFileSync(join(mobileSource, 'components', 'NotificationsScreen', 'TimeRow.tsx'), 'utf8')
    expect(timeRow).toContain('testID={`${testID}Helper`}')
    expect(listed.filter((testId) => testId !== 'me.notifications.review.timeHelper' && !appHasTestId(appIds, testId))).toEqual([])
  })
})
