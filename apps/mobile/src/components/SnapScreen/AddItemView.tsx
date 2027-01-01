import type { GoodGroup, ItemSection, LimitGroup } from '@tothe100/core-ai-extraction'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, TextInput, View } from 'react-native'
import { maxFontSizeMultiplier, minTapTarget, radius, snapGoodGroupOptions, snapLimitGroupOptions, spacing, typography } from '../../consts'
import { newNotice, useThemeColors, type Notice } from '../../hooks'
import { snapLanguageOf } from '../../snapDrinks'
import { blankItem, canSaveSection, itemFromDish, sectionOrder, suggestDishes, type SnapItem } from '../../snapItems'
import { AppText, MultiChoice, PrimaryButton, SecondaryButton, SingleChoice, StatusMessage } from '../OnboardingParts'
import { SnapFrame } from './SnapFrame'
import { groupLabel } from './snapText'

export type AddItemViewProps = {
  newId: () => string
  offersAlcohol: boolean
  // `opensEditor`: a drink, activity or "time with people" added by hand goes straight to its editor, where the
  // kind, size or minutes are chosen.
  onAdd: (item: SnapItem, opensEditor: boolean) => void
  onBack: () => void
  // "Type it" after a failed voice read opens here.
  initialText?: string
}

const sectionLabelKey = {
  food: 'snap.section.food',
  drink: 'snap.section.drinks',
  activity: 'snap.section.activity',
  people: 'snap.section.people',
} as const

// "Add an item" (snap-confirm 4.6): typed, with suggestions from the on-phone dish list. Never calls the AI, so it
// never counts as an AI log and works offline. The keyboard's own microphone gives dictation.
export const AddItemView = ({ newId, offersAlcohol, onAdd, onBack, initialText = '' }: AddItemViewProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const [section, setSection] = useState<ItemSection>('food')
  const [text, setText] = useState(initialText)
  const [goodGroups, setGoodGroups] = useState<GoodGroup[]>([])
  const [limitGroups, setLimitGroups] = useState<LimitGroup[]>([])
  const [needsNameNotice, setNeedsNameNotice] = useState<Notice | null>(null)
  const hasName = section === 'food' || section === 'drink'
  const suggestions = section === 'food' || section === 'drink' ? suggestDishes(text, snapLanguageOf(i18n.language), section, offersAlcohol) : []

  const toggle = <Group extends string>(list: Group[], group: Group): Group[] =>
    list.includes(group) ? list.filter((entry) => entry !== group) : [...list, group]

  const add = () => {
    const name = text.trim()
    if (hasName && name.length === 0) {
      setNeedsNameNotice(newNotice())
      return
    }
    const item = blankItem(section, newId(), name)
    if (section === 'food') onAdd({ ...item, goodGroups, limitGroups }, false)
    else if (section === 'activity') onAdd({ ...item, name: t('snap.activityKind.walk') }, true)
    else if (section === 'people') onAdd({ ...item, name: t('snap.people.family') }, true)
    // A typed drink that isn't in the dish list: the user picks the kind (it could be tea or beer).
    else onAdd({ ...item, drink: { kind: 'water', volumeMl: null, count: 1, strengthPercent: null } }, true)
  }

  return (
    <SnapFrame
      title={t('snap.add.title')}
      onBack={onBack}
      backTestID="snap.add.back"
      testID="snap.add"
      footer={
        <>
          <PrimaryButton label={t('snap.add.add')} onPress={add} testID="snap.add.add" />
          <SecondaryButton label={t('common.back')} onPress={onBack} testID="snap.add.cancel" />
        </>
      }
    >
      <SingleChoice<ItemSection>
        options={sectionOrder.filter(canSaveSection).map((value) => ({ value, label: t(sectionLabelKey[value]), testID: `snap.add.section.${value}` }))}
        selected={section}
        onSelect={setSection}
        layout="chip"
      />
      {hasName ? (
        <View style={styles.field}>
          <AppText>{t('snap.add.fieldLabel')}</AppText>
          <TextInput
            accessibilityLabel={t('snap.add.fieldLabel')}
            placeholder={t('snap.add.placeholder')}
            placeholderTextColor={themeColors.secondaryText}
            testID="snap.add.field"
            value={text}
            onChangeText={(next) => {
              setText(next)
              setNeedsNameNotice(null)
            }}
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            style={[styles.input, { color: themeColors.text, borderColor: themeColors.border, backgroundColor: themeColors.card }]}
          />
        </View>
      ) : null}
      {needsNameNotice ? <StatusMessage text={t('snap.add.needsName')} notice={needsNameNotice} testID="snap.add.needsName" /> : null}
      {suggestions.length > 0 ? (
        <View style={styles.field} testID="snap.add.suggestions">
          <AppText variant="secondary">{t('snap.add.suggestions')}</AppText>
          {suggestions.map((dish, index) => (
            <SecondaryButton
              key={dish.name}
              label={dish.name}
              accessibilityLabel={
                dish.goodGroups.length + dish.limitGroups.length > 0
                  ? `${dish.name}. ${t('snap.item.countsAs', {
                      groups: [...dish.goodGroups, ...dish.limitGroups].map((group) => groupLabel(t, group)).join(t('snap.item.groupSeparator')),
                    })}`
                  : dish.name
              }
              onPress={() => onAdd(itemFromDish(dish, newId()), false)}
              testID={`snap.add.suggestion.${index}`}
            />
          ))}
        </View>
      ) : null}
      {section === 'food' ? (
        <>
          <MultiChoice<GoodGroup>
            question={t('snap.add.countsAs')}
            options={snapGoodGroupOptions.map((option) => ({ value: option.value, label: t(option.labelKey), testID: `snap.add.group.${option.id}` }))}
            selected={goodGroups}
            onToggle={(group) => setGoodGroups(toggle(goodGroups, group))}
          />
          <MultiChoice<LimitGroup>
            question={t('snap.edit.anyOfThese')}
            options={snapLimitGroupOptions.map((option) => ({ value: option.value, label: t(option.labelKey), testID: `snap.add.group.${option.id}` }))}
            selected={limitGroups}
            onToggle={(group) => setLimitGroups(toggle(limitGroups, group))}
          />
        </>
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
