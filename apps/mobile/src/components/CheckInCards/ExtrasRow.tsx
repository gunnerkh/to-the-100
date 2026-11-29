import type { CheckInAnswers } from '@tothe100/platform-storage'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { toggleItem, type AnswersPatch, type ExtraType } from '../../checkInAnswers'
import { extraOptions, spacing } from '../../consts'
import { MultiChoice } from '../OnboardingParts'

export type ExtrasRowProps = {
  answers: CheckInAnswers
  onAnswer: (patch: AnswersPatch) => void
}

// Optional row after the last card, on Sundays and on days the user has Extras turned on. Badges only, no points,
// not counted in the answered line (glossary G45). An Extra nobody tapped is "not recorded".
export const ExtrasRow = ({ answers, onAnswer }: ExtrasRowProps) => {
  const { t } = useTranslation()
  return (
    <View testID="checkIn.extras" style={styles.row}>
      <MultiChoice<ExtraType>
        question={t('checkIn.extras.question')}
        options={extraOptions.map((option) => ({
          value: option.value,
          label: t(option.labelKey),
          testID: `checkIn.extras.option.${option.id}`,
        }))}
        selected={(answers.extras ?? []) as ExtraType[]}
        onToggle={(extra) => onAnswer({ extras: toggleItem(answers.extras, extra) })}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: spacing.item,
  },
})
