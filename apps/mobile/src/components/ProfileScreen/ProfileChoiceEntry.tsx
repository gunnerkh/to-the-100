import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../consts'
import { useEntrySave, useOnboarding } from '../../hooks'
import type { Sex } from '../../onboardingAnswers'
import type { ProfileChange, SaveProfile } from '../../profileFields'
import { EntryFrame } from '../AreasToAddScreen'
import { AnswerButton, AppText, StatusMessage } from '../OnboardingParts'
import { sexLabelKeys } from './consts'

export type ProfileChoiceEntryProps = {
  field: 'sex' | 'wheelchair'
  save: SaveProfile
  onSaved: () => void
  onBack: () => void
}

type Answer = { id: string; label: string; isSelected: boolean; change: ProfileChange }

const sexIds: readonly (readonly [Sex, string])[] = [
  ['female', 'female'],
  ['male', 'male'],
  ['unspecified', 'preferNotToSay'],
]

// Sex, or the wheelchair question: a tap saves and closes (profile 1).
export const ProfileChoiceEntry = ({ field, save, onSaved, onBack }: ProfileChoiceEntryProps) => {
  const { t } = useTranslation()
  const { sex, wheelchair } = useOnboarding().answers.profile
  const { run, message, show, clear } = useEntrySave()
  const title = t(field === 'sex' ? 'onboarding.profile.sex' : 'onboarding.profile.wheelchair')
  const answers: Answer[] =
    field === 'sex'
      ? sexIds.map(([value, id]) => ({ id, label: t(sexLabelKeys[value]), isSelected: sex === value, change: { sex: value } }))
      : [
          { id: 'yes', label: t('common.yes'), isSelected: wheelchair === true, change: { wheelchair: true } },
          { id: 'no', label: t('common.no'), isSelected: wheelchair === false, change: { wheelchair: false } },
        ]
  const testID = `profile.edit.${field}`

  const choose = (change: ProfileChange) => {
    clear()
    run(async () => {
      if (await save(change)) onSaved()
      else show(t('common.saveError'))
    })
  }

  return (
    <EntryFrame testID={testID} backTestID={`profile.edit.${field}.back`} onBack={onBack}>
      <AppText variant="title">{title}</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel={title} style={styles.answers}>
        {answers.map(({ id, label, isSelected, change }) => (
          <AnswerButton key={id} label={label} isSelected={isSelected} onPress={() => choose(change)} testID={`${testID}.answer.${id}`} />
        ))}
      </View>
      {message ? <StatusMessage text={message.text} notice={message.notice} testID={`${testID}.error`} /> : null}
    </EntryFrame>
  )
}

const styles = StyleSheet.create({
  answers: {
    gap: spacing.item,
  },
})
