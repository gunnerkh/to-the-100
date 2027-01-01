import type { TranslationKey } from '@tothe100/core-i18n'
import { latestReadingFor, type ComponentResult, type PillarId, type ScoringInput, type StoredHealthReading } from '@tothe100/core-scoring'
import type { HealthNumberRecord, ImportedReadingRecord } from '@tothe100/platform-storage'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, useWindowDimensions, View, type ViewInstance } from 'react-native'
import {
  partGapFor,
  partHelpKey,
  hasUnreadPart,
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
import { useOnboarding, type MeasureLines, type SaveBloodSugarChoice } from '../../hooks'
import { keepWordsWhole } from '../../japaneseBreaks'
import { hasSavedReadings, isReadingCurrent, unansweredReadingOf, type SavedReadings } from '../../savedReadings'
import { AppText, DividedCard, TextLink } from '../OnboardingParts'
import { AreaLoadError } from './AreaLoadError'
import { BloodSugarRow } from './BloodSugarRow'
import { linkForAction } from './NextStepCard'
import { ReadingRow } from './ReadingRow'
import type { OpenAreaLink, OpenHealthScreen } from './types'

export type WhatCountsSectionProps = {
  pillar: PillarId
  state: AreaState
  parts: readonly ComponentResult[]
  input: ScoringInput | null
  format: Formatters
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
  imported?: readonly ImportedReadingRecord[]
  onOpenHealth: OpenHealthScreen
  // Without it blood sugar can't be left out here.
  onLeaveOutSugar?: SaveBloodSugarChoice
  onTryAgain: () => void
  // The lines of Body's weight and waist: they aren't in the score's input.
  measureLines?: MeasureLines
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
export const WhatCountsSection = ({ pillar, state, parts, input, format, smokeAtHome, measuredDate, gapContext, savedReadings, today, expiredLine, readingDate, onOpen, onOpenReadings, records = [], imported = [], onOpenHealth, onLeaveOutSugar, onTryAgain, measureLines }: WhatCountsSectionProps) => {
  const { t } = useTranslation()
  const text = (message: Message | null) => (message ? t(message.key, message.params ?? {}) : null)
  const showStatus = state !== 'scoreOff'
  const isLarge = useWindowDimensions().fontScale >= largeTextFontScale
  let hasGap = false
  const isPartUnread = showStatus && hasUnreadPart(pillar, parts, gapContext)

  const rows = parts.map((part) => {
    const name = t(partNameKey(pillar, part.id))
    const helpKey = partHelpKey(pillar, part.id)
    const help = helpKey ? t(helpKey) : null
    if (pillar === 'healthNumbers') {
      const id = part.id as HealthNumberId
      const latest = latestReadingFor(id, savedReadings.readings, today)
      const unanswered = id === 'bloodPressure' ? unansweredReadingOf(savedReadings) : null
      // One without an answer has its own lines.
      const savedOn = unanswered ? latest?.measuredOn : savedReadings.latestOn[id]
      const savedLine = savedOn === undefined ? null : isReadingCurrent(savedOn, today) ? t('pillar.healthNumbers.measured', { date: readingDate(savedOn) }) : expiredLine(savedOn)
      // The one the score reads, in the same version, so the value belongs to the date and the answer under it: the values
      // are read separately, and one of the two reads can fail.
      const answered = latest && isReadingCurrent(latest.measuredOn, today) ? latest : null
      const isSameVersion = (stored: StoredHealthReading | null) => (record: { id: string; updatedAt: string }) => record.id === stored?.id && record.updatedAt === stored.changedAt
      const row = (
        <ReadingRow
          key={part.id}
          record={[...records, ...imported].find(isSameVersion(answered)) ?? null}
          answered={answered}
          unanswered={unanswered}
          unansweredRecord={imported.find(isSameVersion(unanswered)) ?? null}
          part={part}
          input={input}
          showStatus={showStatus}
          savedLine={savedLine}
          isAreaMeasured={gapContext.savedLineKey === null}
          measuredDate={measuredDate}
          onOpen={onOpen}
        />
      )
      if (part.id !== 'bloodSugar' || !showStatus || !onLeaveOutSugar) return row
      return (
        <BloodSugarRow key={part.id} onLeaveOut={onLeaveOutSugar}>
          {row}
        </BloodSugarRow>
      )
    }
    if (!showStatus) return <PartRow key={part.id} testID={`area.detail.part.${part.id}`} name={name} help={help} line={null} />
    if (part.earned !== null) {
      // A newer weight or waist may be saved, so no line that says which one counts.
      const isMeasureUnread = pillar === 'body' && gapContext.isUnread
      const measureLine = isMeasureUnread ? null : (measureLines?.[part.id] ?? null)
      const status = pillar === 'body' ? measureLine : text(partStatusFor(pillar, part.id, input, format))
      const partRow = <PartRow key={part.id} testID={`area.detail.part.${part.id}`} name={name} help={help} line={status} />
      if (pillar !== 'smokeFree') return partRow
      // Always there: "Yes" keeps counting without a new question, so the page must offer the change (Dr. Fatima, RF-285).
      return (
        <View key={part.id}>
          {partRow}
          <View style={styles.addLink}>
            <TextLink isFlush isEndAligned label={t('pillar.detail.changeAnswer')} accessibilityLabel={t('pillar.detail.changeAnswerA11y', { part: name })} onPress={() => onOpen({ to: 'tobaccoAnswer' })} testID="area.detail.changeTobacco" />
          </View>
        </View>
      )
    }
    const gap = partGapFor(pillar, part.id, gapContext)
    if (gap.line === 'unread') return <PartRow key={part.id} testID={`area.detail.part.${part.id}`} name={name} help={help} line={null} />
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
      {isPartUnread ? <AreaLoadError onTryAgain={onTryAgain} testID="area.detail.partsError" /> : null}
      {hasGap ? (
        <View testID="area.detail.gapHelper" style={styles.besideCard}>
          <AppText variant="secondary">{t('pillar.detail.gapHelper')}</AppText>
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
  // Keeps the tap area off the words of the link above, at large text.
  belowLink: {
    marginTop: spacing.item,
  },
})
