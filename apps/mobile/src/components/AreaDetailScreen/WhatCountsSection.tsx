import type { TranslationKey } from '@tothe100/core-i18n'
import { latestReadingFor, type ComponentResult, type PillarId, type ScoringInput } from '@tothe100/core-scoring'
import type { HealthNumberRecord } from '@tothe100/platform-storage'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, useWindowDimensions, View, type ViewInstance } from 'react-native'
import {
  currentReadingFor,
  partGapFor,
  partHelpKey,
  partNameKey,
  partStatusFor,
  type AreaAction,
  type AreaState,
  type PartGapContext,
  type Formatters,
  type HealthNumberId,
  type Message,
} from '../../areaDetail'
import type { EntryQuestion } from '../../areasToAdd'
import { largeTextFontScale, spacing } from '../../consts'
import { connectHealthLabelKeys, healthScreenFor } from '../../healthAccess'
import { useOnboarding, type SaveBloodSugarChoice } from '../../hooks'
import { keepWordsWhole } from '../../japaneseBreaks'
import { hasSavedReadings, isReadingCurrent, type SavedReadings } from '../../savedReadings'
import { useReadingText } from '../HealthNumbers/hooks'
import { AppText, DividedCard, TextLink } from '../OnboardingParts'
import { BloodSugarRow } from './BloodSugarRow'
import { linkForAction } from './NextStepCard'
import type { OpenAreaLink, OpenHealthScreen } from './types'

export type WhatCountsSectionProps = {
  pillar: PillarId
  state: AreaState
  parts: readonly ComponentResult[]
  input: ScoringInput | null
  format: Formatters
  wheelchair: boolean
  smokeAtHome: boolean | null
  // Local date of today's check-in day, for the Health numbers "Measured" line.
  measuredDate: (daysAgo: number) => string
  gapContext: PartGapContext
  savedReadings: SavedReadings
  // Today's check-in day.
  today: string
  // "Last added {monthYear}. You can add a new one."
  expiredLine: (day: string) => string
  readingDate: (day: string) => string
  onOpen: OpenAreaLink
  onOpenReadings: OpenAreaLink
  // The readings with their values, for the Health numbers rows. Read by ReadingsWhatCounts.
  records?: readonly HealthNumberRecord[]
  onOpenHealth: OpenHealthScreen
  // Without it blood sugar can't be left out here.
  onLeaveOutSugar?: SaveBloodSugarChoice
}

type RowProps = { testID: string; name: string; help: string | null; line: string | null }

// One screen-reader element per part (16.1): "{part}. {help}. {status}."
const PartRow = ({ testID, name, help, line }: RowProps) => (
  <View accessible accessibilityLabel={[name, help, line].filter(Boolean).join('. ')} testID={testID} style={styles.row}>
    <AppText variant="strong">{name}</AppText>
    {help ? <AppText variant="secondary">{help}</AppText> : null}
    {line ? <AppText variant="quiet">{keepWordsWhole(line)}</AppText> : null}
  </View>
)

type GapLinkProps = {
  action: AreaAction
  question?: EntryQuestion
  part: string
  onOpen: OpenAreaLink
  onOpenHealth: OpenHealthScreen
  testID: string
}

const GapLink = ({ action, question, part, onOpen, onOpenHealth, testID }: GapLinkProps) => {
  const { t } = useTranslation()
  const { healthLink, services } = useOnboarding()
  const linkRef = useRef<ViewInstance>(null)
  const healthScreen = action === 'checkSettings' ? healthScreenFor(healthLink) : null
  const link = linkForAction(action, { question })
  if (!healthScreen && !link) return null
  const healthLabelKey = healthScreen === 'connectHealth' ? connectHealthLabelKeys[services.healthAdapter.platform] : 'home.checkSettings'
  return (
    <View style={styles.addLink}>
      <TextLink
        ref={linkRef}
        isFlush
        isEndAligned
        label={t(healthScreen ? healthLabelKey : 'pillar.detail.addPart')}
        accessibilityLabel={healthScreen ? undefined : t('pillar.detail.addPartA11y', { part })}
        onPress={() => {
          if (healthScreen) onOpenHealth(healthScreen, linkRef)
          else if (link) onOpen(link)
        }}
        testID={testID}
      />
    </View>
  )
}

// Lines of parts that have an answer, so "Parts you haven't added" isn't about them (5.2, Alcohol; 6.2, Building).
const notAPartToAdd: ReadonlySet<TranslationKey> = new Set<TranslationKey>(['pillar.detail.savedNotMeasured', 'pillar.detail.gapCheckIn'])

// Slot E (section 6). With the score off, part names and help lines only (4.2).
export const WhatCountsSection = ({ pillar, state, parts, input, format, wheelchair, smokeAtHome, measuredDate, gapContext, savedReadings, today, expiredLine, readingDate, onOpen, onOpenReadings, records = [], onOpenHealth, onLeaveOutSugar }: WhatCountsSectionProps) => {
  const { t } = useTranslation()
  const text = (message: Message | null) => (message ? t(message.key, message.params ?? {}) : null)
  const showStatus = state !== 'scoreOff'
  const isLarge = useWindowDimensions().fontScale >= largeTextFontScale
  let hasGap = false

  const rows = parts.map((part) => {
    const name = t(partNameKey(pillar, part.id, wheelchair))
    const helpKey = partHelpKey(pillar, part.id)
    const help = helpKey ? t(helpKey) : null
    if (pillar === 'healthNumbers') {
      const savedOn = savedReadings.latestOn[part.id as HealthNumberId]
      const savedLine = savedOn === undefined ? null : isReadingCurrent(savedOn, today) ? t('pillar.healthNumbers.measured', { date: readingDate(savedOn) }) : expiredLine(savedOn)
      // The one the score reads, in the same version, so the value belongs to the date and the answer under it: the values
      // are read separately, and one of the two reads can fail.
      const latest = latestReadingFor(part.id as HealthNumberId, savedReadings.readings, today)
      const record = latest && isReadingCurrent(latest.measuredOn, today) ? (records.find(({ id, updatedAt }) => id === latest.id && updatedAt === latest.changedAt) ?? null) : null
      const row = <ReadingRow key={part.id} record={record} part={part} input={input} showStatus={showStatus} savedLine={savedLine} isAreaMeasured={gapContext.savedLineKey === null} measuredDate={measuredDate} onOpen={onOpen} />
      if (part.id !== 'bloodSugar' || !showStatus || !onLeaveOutSugar) return row
      return (
        <BloodSugarRow key={part.id} onLeaveOut={onLeaveOutSugar}>
          {row}
        </BloodSugarRow>
      )
    }
    if (!showStatus) return <PartRow key={part.id} testID={`area.detail.part.${part.id}`} name={name} help={help} line={null} />
    if (part.earned !== null) {
      const status = text(partStatusFor(pillar, part.id, input, format, wheelchair))
      return <PartRow key={part.id} testID={`area.detail.part.${part.id}`} name={name} help={help} line={status} />
    }
    const gap = partGapFor(pillar, part.id, gapContext)
    if (!('key' in gap.line) || !notAPartToAdd.has(gap.line.key)) hasGap = true
    return (
      <View key={part.id}>
        <PartRow testID={`area.detail.part.${part.id}`} name={name} help={help} line={'expiredOn' in gap.line ? expiredLine(gap.line.expiredOn) : text(gap.line)} />
        {gap.action ? (
          <GapLink action={gap.action} question={gap.question} part={name} onOpen={onOpen} onOpenHealth={onOpenHealth} testID={`area.detail.addPart.${part.id}`} />
        ) : null}
      </View>
    )
  })

  // Smoke-free home line (F8): the user's own answer, only when answered.
  const homeLine =
    pillar === 'smokeFree' && showStatus && smokeAtHome !== null ? (
      <View accessible testID="area.detail.part.smokeFreeHome" style={styles.row}>
        <AppText>{t(smokeAtHome ? 'pillar.smokeFree.home.someone' : 'pillar.smokeFree.home.noOne')}</AppText>
      </View>
    ) : null

  return (
    <View testID="area.detail.whatCounts" style={styles.section}>
      <View style={styles.besideCard}>
        <AppText variant="question">{t('pillar.detail.whatCounts')}</AppText>
      </View>
      <DividedCard testID="area.detail.whatCounts.card">
        {rows}
        {homeLine}
        {pillar === 'healthNumbers' && showStatus && hasSavedReadings(savedReadings) ? (
          <View style={isLarge && styles.belowLink}>
            <TextLink isFlush isRoomy={isLarge} label={t('pillar.healthNumbers.seeAll')} onPress={() => onOpenReadings({ to: 'pastReadings' })} testID="area.detail.readings.seeAll" />
          </View>
        ) : null}
      </DividedCard>
      {hasGap ? (
        <View testID="area.detail.gapHelper" style={styles.besideCard}>
          <AppText variant="secondary">{t('pillar.detail.gapHelper')}</AppText>
        </View>
      ) : null}
    </View>
  )
}

type ReadingRowProps = {
  // The saved reading of the row, for its value. Null without one, and until it is read.
  record: HealthNumberRecord | null
  part: ComponentResult
  input: ScoringInput | null
  showStatus: boolean
  // A saved reading the score doesn't read: too old, or left out. Null without one.
  savedLine: string | null
  // False: the card above already says that the saved readings don't count.
  isAreaMeasured: boolean
  measuredDate: (daysAgo: number) => string
  onOpen: OpenAreaLink
}

const targetAnswerKeys = { yes: 'common.yes', no: 'common.no', notSure: 'common.notSure' } as const

// Health numbers (section 10): blood pressure, blood sugar, cholesterol. Never high, low, normal, a range or a colour.
// TODO(Sulaman): the target answer sheet (F7 part 2, Q-H3).
const ReadingRow = ({ record, part, input, showStatus, savedLine, isAreaMeasured, measuredDate, onOpen }: ReadingRowProps) => {
  const { t } = useTranslation()
  const readingText = useReadingText()
  const isLarge = useWindowDimensions().fontScale >= largeTextFontScale
  const id = part.id as HealthNumberId
  const name = t(`pillar.healthNumbers.${id}.name`)
  const reading = showStatus ? currentReadingFor(id, input) : null
  const lines = reading
    ? [
        t('pillar.healthNumbers.measured', { date: measuredDate(reading.measuredDaysAgo) }),
        t('pillar.healthNumbers.targetLine', { answer: t(targetAnswerKeys[reading.inTargetRange]) }),
        reading.inTargetRange === 'notSure' ? t('pillar.healthNumbers.askDoctor') : null,
        part.earned === null && isAreaMeasured ? t('pillar.healthNumbers.savedNotCounted') : null,
      ]
    : [showStatus ? (savedLine ?? t('pillar.detail.notAddedYet')) : null]
  const value = record && showStatus ? readingText(record) : null
  const spokenValue = value && id !== 'bloodPressure' ? `${value.type}, ${value.spoken}` : value?.spoken

  return (
    <View style={reading ? null : styles.notAdded}>
      <View accessible accessibilityLabel={[name, spokenValue, ...lines].filter(Boolean).join('. ')} testID={`area.detail.reading.${id}`} style={[styles.row, !reading && styles.besideLink]}>
        <AppText variant="strong">{name}</AppText>
        {value ? <AppText variant="quiet">{value.shown}</AppText> : null}
        {lines.map((line) => (line ? <AppText key={line} variant="quiet">{line}</AppText> : null))}
      </View>
      {showStatus ? (
        <View style={[styles.addLink, !reading && styles.linkBeside]}>
          <TextLink
            isFlush
            isEndAligned
            isRoomy={isLarge}
            label={t('pillar.healthNumbers.addReading')}
            accessibilityLabel={t('pillar.healthNumbers.addReadingA11y', { number: name })}
            onPress={() => onOpen({ to: 'healthNumberEntry', number: id })}
            testID={`area.detail.readingAdd.${id}`}
          />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.cardGap,
  },
  besideCard: {
    marginHorizontal: 4,
  },
  row: {
    gap: 2,
    paddingVertical: 10,
  },
  addLink: {
    alignItems: 'flex-end',
  },
  // "Add a reading" beside "Not added yet" when both fit, else under it, at the end side (looks-2026-12-25, notes.md 27).
  notAdded: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    columnGap: spacing.cardGap,
  },
  // Keeps the tap area off the words of the link above, at large text.
  belowLink: {
    marginTop: spacing.item,
  },
  // 12 at the bottom puts the last line level with the 48 pt link.
  besideLink: {
    paddingBottom: 12,
  },
  // Under the text: 12 - 4 = 8 between them.
  linkBeside: {
    marginStart: 'auto',
    marginTop: -4,
  },
})
