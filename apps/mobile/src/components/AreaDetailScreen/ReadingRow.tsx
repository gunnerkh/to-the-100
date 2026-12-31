import type { AnsweredHealthReading, ComponentResult, ScoringInput, StoredHealthReading } from '@tothe100/core-scoring'
import type { HealthNumberRecord, ImportedReadingRecord } from '@tothe100/platform-storage'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, useWindowDimensions, View, type ViewInstance } from 'react-native'
import type { FocusRef } from '../../accessibilityFocus'
import { currentReadingFor, type HealthNumberId } from '../../areaDetail'
import { largeTextFontScale, spacing } from '../../consts'
import { spokenLines } from '../../spokenLines'
import { useImportedText, useReadingText, type ReadingText } from '../HealthNumbers/hooks'
import { AppText, TextLink } from '../OnboardingParts'
import type { OpenAreaLink } from './types'
import { useReadingReturn } from './useReadingReturn'

export type ReadingRowProps = {
  // The reading that decides, from the last 12 months, for its value. Null without one, and until it is read.
  record: HealthNumberRecord | ImportedReadingRecord | null
  // The same reading as the score has it: known also when the values can't be read. Null when it is older or there is none.
  answered: AnsweredHealthReading | null
  // A blood pressure from the health app without an answer, and its numbers once they are read.
  unanswered: StoredHealthReading | null
  unansweredRecord: ImportedReadingRecord | null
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

type Line = string | null

const targetAnswerKeys = { yes: 'common.yes', no: 'common.no', notSure: 'common.notSure' } as const

const Lines = ({ lines }: { lines: readonly Line[] }) => lines.map((line) => (line ? <AppText key={line} variant="quiet">{line}</AppText> : null))

// Health numbers (section 10): blood pressure, blood sugar, cholesterol. Never high, low, normal, a range or a colour.
// TODO(Sulaman): the target answer sheet for typed readings (F7 part 2, Q-H3).
export const ReadingRow = ({ record, answered, unanswered, unansweredRecord, part, input, showStatus, savedLine, isAreaMeasured, measuredDate, onOpen }: ReadingRowProps) => {
  const { t } = useTranslation()
  const readingText = useReadingText()
  const importedText = useImportedText()
  const isLarge = useWindowDimensions().fontScale >= largeTextFontScale
  const rowRef = useRef<ViewInstance>(null)
  const targetRef = useRef<ViewInstance>(null)
  const unansweredRef = useRef<ViewInstance>(null)
  const questionRef = useRef<ViewInstance>(null)

  const id = part.id as HealthNumberId
  const name = t(`pillar.healthNumbers.${id}.name`)
  const reading = showStatus ? currentReadingFor(id, input) : null
  const waiting = showStatus ? unanswered : null
  const elsewhere = t('healthNumbers.list.numbersElsewhere')

  const valueOf = (saved: HealthNumberRecord | ImportedReadingRecord): ReadingText | null => {
    if (saved.source !== 'health') return readingText(saved)
    return saved.numbers && readingText({ numberType: 'blood_pressure', unit: 'mmHg', ...saved.numbers })
  }
  const value = record && showStatus ? valueOf(record) : null
  const spokenValue = value && id !== 'bloodPressure' ? `${value.type}, ${value.spoken}` : value?.spoken
  // From the health app: the date has its time, the source comes under it, and the target line opens the reading's own page.
  // Never a sheet here: nobody changes the answer where the numbers aren't shown (Dr. Fatima, 27 Dec 2026).
  const importedAt = reading ? (answered?.measuredAt ?? null) : null
  const imported = importedAt === null ? null : importedText({ measuredAt: importedAt, inTargetRange: null })
  const measured = (date: string) => t('pillar.healthNumbers.measured', { date })

  const targetLine = reading ? t('pillar.healthNumbers.targetLine', { answer: t(targetAnswerKeys[reading.inTargetRange]) }) : null
  const afterTarget: Line[] = reading
    ? [
        reading.inTargetRange === 'notSure' ? t('pillar.healthNumbers.askDoctor') : null,
        part.earned === null && isAreaMeasured ? t('pillar.healthNumbers.savedNotCounted') : null,
      ]
    : []
  const lines: Line[] = (() => {
    if (!showStatus) return []
    if (reading && imported) return [record?.source === 'health' && !record.numbers ? elsewhere : null, measured(imported.when), imported.source]
    if (reading) return [measured(measuredDate(reading.measuredDaysAgo)), targetLine, ...afterTarget]
    return [savedLine ?? (waiting ? null : t('pillar.detail.notAddedYet'))]
  })()

  const waitingLines = waiting?.measuredAt ? importedText({ measuredAt: waiting.measuredAt, inTargetRange: null }) : null
  const waitingValue = unansweredRecord?.numbers ? valueOf(unansweredRecord) : null
  const waitingTexts = waitingLines ? [measured(waitingLines.when), waitingLines.source, waitingLines.status] : []
  const waitingFirst = unansweredRecord && !unansweredRecord.numbers ? elsewhere : null

  const noteOpened = useReadingReturn(`${waiting?.id}.${waitingValue !== null}.${importedAt !== null}.${reading?.inTargetRange}`)
  const openReading = (readingId: string, targets: readonly FocusRef[]) => {
    noteOpened(targets)
    onOpen({ to: 'pastReading', id: readingId })
  }

  // "Add a reading" beside "Not added yet".
  const isLinkBeside = !reading && !waiting
  // The target line of a reading from the health app is a link, without the 10 under it that a text has.
  const isUnderLink = imported !== null && !afterTarget.some(Boolean)
  return (
    <View style={isLinkBeside ? styles.notAdded : null}>
      <View ref={rowRef} accessible accessibilityLabel={spokenLines([name, spokenValue, ...lines])} testID={`area.detail.reading.${id}`} style={[styles.row, isLinkBeside && styles.besideLink]}>
        <AppText variant="strong">{name}</AppText>
        {value ? <AppText variant="quiet">{value.shown}</AppText> : null}
        <Lines lines={lines} />
      </View>
      {imported && answered && targetLine ? (
        <>
          <TextLink ref={targetRef} isFlush isRoomy={isLarge} label={targetLine} onPress={() => openReading(answered.id, [targetRef, rowRef])} testID={`area.detail.reading.${id}.target`} />
          {afterTarget.some(Boolean) ? (
            <View accessible accessibilityLabel={spokenLines(afterTarget)} style={styles.afterTarget}>
              <Lines lines={afterTarget} />
            </View>
          ) : null}
        </>
      ) : null}
      {waiting && waitingLines ? (
        <View style={reading || savedLine ? [styles.second, isUnderLink && styles.underLink] : null}>
          <View ref={unansweredRef} accessible accessibilityLabel={spokenLines([waitingValue?.spoken, waitingFirst, ...waitingTexts])} testID={`area.detail.reading.${id}.unanswered`} style={styles.unanswered}>
            {waitingValue ? <AppText variant="quiet">{waitingValue.shown}</AppText> : null}
            <Lines lines={[waitingFirst, ...waitingTexts]} />
          </View>
          {waitingValue ? (
            <TextLink ref={questionRef} isFlush isRoomy={isLarge} label={t('pillar.healthNumbers.targetRange')} onPress={() => openReading(waiting.id, [questionRef, unansweredRef, rowRef])} testID={`area.detail.reading.${id}.answer`} />
          ) : null}
        </View>
      ) : null}
      {showStatus ? (
        <View style={[styles.addLink, isLinkBeside && styles.linkBeside]}>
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
  row: {
    gap: 2,
    paddingVertical: 10,
  },
  addLink: {
    alignItems: 'flex-end',
  },
  afterTarget: {
    gap: 2,
    paddingBottom: 10,
  },
  unanswered: {
    gap: 2,
    paddingBottom: 10,
  },
  // 12 below the reading above, with the 10 under its last line.
  second: {
    marginTop: 2,
  },
  underLink: {
    marginTop: 12,
  },
  // "Add a reading" beside "Not added yet" when both fit, else under it, at the end side (looks-2026-12-25, notes.md 27).
  notAdded: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    columnGap: spacing.cardGap,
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
