import type { ComponentResult, PillarId, ScoringInput } from '@tothe100/core-scoring'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, Text, View, type ViewInstance } from 'react-native'
import {
  partGapFor,
  partHelpKey,
  partNameKey,
  partStatusFor,
  type AreaAction,
  type AreaState,
  type Formatters,
  type HealthNumberId,
  type Message,
} from '../../areaDetail'
import { maxFontSizeMultiplier, spacing, typography } from '../../consts'
import { connectHealthLabelKeys } from '../../healthAccess'
import { useOnboarding, useThemeColors } from '../../hooks'
import { AppText, TextLink } from '../OnboardingParts'
import { linkForAction } from './NextStepCard'
import type { OpenAreaLink, OpenConnectStep } from './types'

export type WhatCountsSectionProps = {
  pillar: PillarId
  state: AreaState
  parts: readonly ComponentResult[]
  input: ScoringInput | null
  format: Formatters
  wheelchair: boolean
  heightCm: number | null
  smokeAtHome: boolean | null
  // Local date of today's check-in day, for the Health numbers "Measured" line.
  measuredDate: (daysAgo: number) => string
  onOpen: OpenAreaLink
  onConnectHealth: OpenConnectStep
}

// Part name: body size, bold (6.1).
const PartName = ({ children }: { children: string }) => {
  const themeColors = useThemeColors()
  return (
    <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.name, { color: themeColors.text }]}>
      {children}
    </Text>
  )
}

type RowProps = { testID: string; name: string; help: string | null; line: string | null }

// One screen-reader element per part (16.1): "{part}. {help}. {status}."
const PartRow = ({ testID, name, help, line }: RowProps) => (
  <View accessible accessibilityLabel={[name, help, line].filter(Boolean).join('. ')} testID={testID} style={styles.row}>
    <PartName>{name}</PartName>
    {help ? <AppText variant="secondary">{help}</AppText> : null}
    {line ? <AppText>{line}</AppText> : null}
  </View>
)

type GapLinkProps = {
  action: AreaAction
  pillar: PillarId
  part: string
  onOpen: OpenAreaLink
  onConnectHealth: OpenConnectStep
  testID: string
}

const GapLink = ({ action, pillar, part, onOpen, onConnectHealth, testID }: GapLinkProps) => {
  const { t } = useTranslation()
  const { healthLink, services } = useOnboarding()
  const linkRef = useRef<ViewInstance>(null)
  const isDevice = action === 'checkSettings'
  // Nothing to check on a phone that can't share health data, or before the phone's status is known.
  if (isDevice && healthLink !== 'connected' && healthLink !== 'notConnected') return null
  const isConnect = isDevice && healthLink === 'notConnected'
  const label = isConnect ? t(connectHealthLabelKeys[services.healthAdapter.platform]) : t(isDevice ? 'home.checkSettings' : 'pillar.detail.addPart')
  return (
    <View style={styles.addLink}>
      <TextLink
        ref={linkRef}
        label={label}
        accessibilityLabel={isDevice ? undefined : t('pillar.detail.addPartA11y', { part })}
        onPress={() => (isConnect ? onConnectHealth(linkRef) : onOpen(linkForAction(action, pillar)))}
        testID={testID}
      />
    </View>
  )
}

// Slot E (section 6). With the score off, part names and help lines only (4.2).
export const WhatCountsSection = ({ pillar, state, parts, input, format, wheelchair, heightCm, smokeAtHome, measuredDate, onOpen, onConnectHealth }: WhatCountsSectionProps) => {
  const { t } = useTranslation()
  const text = (message: Message | null) => (message ? t(message.key, message.params ?? {}) : null)
  const showStatus = state !== 'scoreOff'
  let hasGap = false

  const rows = parts.map((part) => {
    const name = t(partNameKey(pillar, part.id, wheelchair))
    const helpKey = partHelpKey(pillar, part.id)
    const help = helpKey ? t(helpKey) : null
    if (pillar === 'healthNumbers') {
      return <ReadingRow key={part.id} part={part} input={input} showStatus={showStatus} measuredDate={measuredDate} onOpen={onOpen} />
    }
    if (!showStatus) return <PartRow key={part.id} testID={`area.detail.part.${part.id}`} name={name} help={help} line={null} />
    if (part.earned !== null) {
      const status = text(partStatusFor(pillar, part.id, input, format, wheelchair))
      return <PartRow key={part.id} testID={`area.detail.part.${part.id}`} name={name} help={help} line={status} />
    }
    hasGap = true
    const gap = partGapFor(pillar, part.id, heightCm)
    return (
      <View key={part.id} style={styles.gapRow}>
        <PartRow testID={`area.detail.part.${part.id}`} name={name} help={help} line={text(gap.line)} />
        {gap.action ? (
          <GapLink action={gap.action} pillar={pillar} part={name} onOpen={onOpen} onConnectHealth={onConnectHealth} testID={`area.detail.addPart.${part.id}`} />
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
      <AppText variant="question">{t('pillar.detail.whatCounts')}</AppText>
      {rows}
      {homeLine}
      {hasGap ? (
        <View testID="area.detail.gapHelper">
          <AppText variant="secondary">{t('pillar.detail.gapHelper')}</AppText>
        </View>
      ) : null}
    </View>
  )
}

type ReadingRowProps = {
  part: ComponentResult
  input: ScoringInput | null
  showStatus: boolean
  measuredDate: (daysAgo: number) => string
  onOpen: OpenAreaLink
}

const targetAnswerKeys = { yes: 'common.yes', no: 'common.no', notSure: 'common.notSure' } as const

// Health numbers (section 10): blood pressure, blood sugar, cholesterol. Never high, low, normal, a range or a colour.
// TODO(Sulaman): the value as entered, and the target answer sheet, from the stored readings (F7 part 2, Q-H3).
const ReadingRow = ({ part, input, showStatus, measuredDate, onOpen }: ReadingRowProps) => {
  const { t } = useTranslation()
  const id = part.id as HealthNumberId
  const name = t(`pillar.healthNumbers.${id}.name`)
  const reading = input?.healthNumbers?.[id] ?? null
  const counted = showStatus && part.earned !== null && reading !== null
  const lines = counted
    ? [
        t('pillar.healthNumbers.measured', { date: measuredDate(reading.measuredDaysAgo) }),
        t('pillar.healthNumbers.targetLine', { answer: t(targetAnswerKeys[reading.inTargetRange]) }),
        reading.inTargetRange === 'notSure' ? t('pillar.healthNumbers.askDoctor') : null,
      ]
    : [showStatus ? t('pillar.detail.notAddedYet') : null]

  return (
    <View style={styles.gapRow}>
      <View accessible accessibilityLabel={[name, ...lines].filter(Boolean).join('. ')} testID={`area.detail.reading.${id}`} style={styles.row}>
        <PartName>{name}</PartName>
        {lines.map((line) => (line ? <AppText key={line}>{line}</AppText> : null))}
      </View>
      {showStatus ? (
        <View style={styles.addLink}>
          <TextLink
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
    gap: spacing.card,
  },
  row: {
    gap: 2,
  },
  gapRow: {
    gap: 2,
  },
  name: {
    fontSize: typography.body,
    lineHeight: typography.body * 1.4,
    fontWeight: '600',
  },
  addLink: {
    alignItems: 'flex-end',
  },
})
