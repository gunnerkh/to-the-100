import type { GoodGroup, LimitGroup } from '@tothe100/core-ai-extraction'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, TextInput, View } from 'react-native'
import {
  activityChoices,
  activityMinutesStepper,
  maxFontSizeMultiplier,
  minTapTarget,
  peopleChoices,
  radius,
  snapGoodGroupOptions,
  snapLimitGroupOptions,
  spacing,
  typography,
} from '../../consts'
import { useThemeColors } from '../../hooks'
import { confirmEdit, type SnapItem } from '../../snapItems'
import { AppText, MultiChoice, PrimaryButton, SingleChoice, Stepper, TextLink } from '../OnboardingParts'
import { SnapFrame } from './SnapFrame'

export type ItemEditorProps = {
  item: SnapItem
  // "Done": the change is kept and the "Not sure" mark goes (snap-confirm 4.4).
  onDone: (item: SnapItem) => void
  // Back arrow without "Done" keeps the item as it was.
  onBack: () => void
  onRemove: () => void
}

type GoodChip = GoodGroup | 'noGroup'

// Inside the same sheet, never a second sheet (snap-confirm 4.4). Food, activity and time with people.
export const ItemEditor = ({ item, onDone, onBack, onRemove }: ItemEditorProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const [draft, setDraft] = useState<SnapItem>(item)
  const hasNoGroup = draft.goodGroups.length === 0 && draft.limitGroups.length === 0
  const goodSelected: GoodChip[] = hasNoGroup ? ['noGroup'] : [...draft.goodGroups]

  const toggleGood = (chip: GoodChip) => {
    // "Not in a food group" is a single choice that clears the others.
    if (chip === 'noGroup') {
      setDraft({ ...draft, goodGroups: [], limitGroups: [] })
      return
    }
    const next = draft.goodGroups.includes(chip) ? draft.goodGroups.filter((group) => group !== chip) : [...draft.goodGroups, chip]
    setDraft({ ...draft, goodGroups: next })
  }

  const toggleLimit = (chip: LimitGroup) => {
    const next = draft.limitGroups.includes(chip) ? draft.limitGroups.filter((group) => group !== chip) : [...draft.limitGroups, chip]
    setDraft({ ...draft, limitGroups: next })
  }

  return (
    <SnapFrame
      title={t('snap.edit.title')}
      onBack={onBack}
      backTestID="snap.edit.back"
      backLabel={t('snap.edit.back')}
      testID="snap.edit"
      footer={
        <>
          <PrimaryButton label={t('snap.edit.done')} onPress={() => onDone(confirmEdit(draft))} testID="snap.edit.done" />
          <TextLink label={t('snap.edit.removeItem')} onPress={onRemove} testID="snap.edit.remove" />
        </>
      }
    >
      {draft.section === 'food' ? (
        <>
          <View style={styles.field}>
            <AppText>{t('snap.edit.name')}</AppText>
            <TextInput
              accessibilityLabel={t('snap.edit.name')}
              testID="snap.edit.name"
              value={draft.name}
              onChangeText={(name) => setDraft({ ...draft, name })}
              maxFontSizeMultiplier={maxFontSizeMultiplier}
              style={[styles.input, { color: themeColors.text, borderColor: themeColors.border, backgroundColor: themeColors.card }]}
            />
          </View>
          <MultiChoice<GoodChip>
            question={t('snap.edit.countsAs')}
            options={[
              ...snapGoodGroupOptions.map((option) => ({ value: option.value, label: t(option.labelKey), testID: `snap.edit.group.${option.id}` })),
              { value: 'noGroup' as const, label: t('snap.item.noGroup'), testID: 'snap.edit.group.noGroup' },
            ]}
            selected={goodSelected}
            onToggle={toggleGood}
          />
          <MultiChoice<LimitGroup>
            question={t('snap.edit.anyOfThese')}
            options={snapLimitGroupOptions.map((option) => ({ value: option.value, label: t(option.labelKey), testID: `snap.edit.group.${option.id}` }))}
            selected={[...draft.limitGroups]}
            onToggle={toggleLimit}
          />
        </>
      ) : null}
      {draft.section === 'activity' && draft.activity ? (
        <>
          <SingleChoice
            question={t('snap.edit.activity')}
            options={activityChoices.map((kind) => ({ value: kind, label: t(`snap.activityKind.${kind}`), testID: `snap.edit.activity.${kind}` }))}
            selected={draft.activity.kind}
            onSelect={(kind) => setDraft({ ...draft, name: t(`snap.activityKind.${kind}`), activity: { kind, minutes: draft.activity?.minutes ?? null } })}
            layout="chip"
          />
          <Stepper
            label={t('snap.edit.minutes')}
            testID="snap.edit.minutes"
            value={draft.activity.minutes}
            onChange={(minutes) => setDraft({ ...draft, activity: draft.activity ? { ...draft.activity, minutes } : null })}
            min={activityMinutesStepper.min}
            max={activityMinutesStepper.max}
            step={activityMinutesStepper.step}
            start={activityMinutesStepper.start}
            format={(minutes) => t('snap.item.minutes', { count: minutes })}
          />
        </>
      ) : null}
      {draft.section === 'people' && draft.people ? (
        <SingleChoice
          question={t('snap.edit.who')}
          options={peopleChoices.map((kind) => ({ value: kind, label: t(`snap.people.${kind}`), testID: `snap.edit.people.${kind}` }))}
          selected={draft.people.kind}
          onSelect={(kind) => setDraft({ ...draft, name: t(`snap.people.${kind}`), people: { kind } })}
        />
      ) : null}
    </SnapFrame>
  )
}

const styles = StyleSheet.create({
  field: {
    gap: spacing.item,
  },
  input: {
    minHeight: minTapTarget,
    borderWidth: 1,
    borderRadius: radius.answer,
    paddingHorizontal: spacing.card,
    paddingVertical: spacing.item,
    fontSize: typography.body,
  },
})
