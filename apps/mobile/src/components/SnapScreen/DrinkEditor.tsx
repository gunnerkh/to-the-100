import { drinkStrengthsPercent, type DrinkDetail, type DrinkKind, type DrinkStrengthPercent } from '@tothe100/core-ai-extraction'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, TextInput, View } from 'react-native'
import {
  alcoholKindChoices,
  drinkCountStepper,
  drinkSizeOptionsMl,
  maxFontSizeMultiplier,
  minTapTarget,
  otherSizeStepper,
  radius,
  softDrinkChoices,
  spacing,
  typography,
} from '../../consts'
import { useThemeColors } from '../../hooks'
import { alcoholGramsOf, displayDrinkCount, hasVariableStrength, isAlcoholic, snapLanguageOf, volumeOf } from '../../snapDrinks'
import { confirmEdit, type SnapItem } from '../../snapItems'
import { AppText, PrimaryButton, SingleChoice, Stepper, TextLink } from '../OnboardingParts'
import { SnapFrame } from './SnapFrame'

export type DrinkEditorProps = {
  item: SnapItem
  // False: only the drink's own kind is shown, if it is alcoholic already.
  offersAlcohol: boolean
  onDone: (item: SnapItem) => void
  onBack: () => void
  onRemove: () => void
}

type KindChip = DrinkKind | 'notAlcohol'
type SizeChip = number | 'other'
type StrengthChip = DrinkStrengthPercent | 'notSure'

const fallbackDrink = (kind: DrinkKind): DrinkDetail => ({ kind, volumeMl: null, count: 1, strengthPercent: null })

// The drink editor (snap-confirm 5.3): kind, size, strength (chuhai and "Something else" only), how many, and a live
// "About 2.6 drinks" line. No slider.
export const DrinkEditor = ({ item, offersAlcohol, onDone, onBack, onRemove }: DrinkEditorProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const language = snapLanguageOf(i18n.language)
  const [draft, setDraft] = useState<SnapItem>(item)
  const [showsSoftDrinks, setShowsSoftDrinks] = useState(item.drink ? !isAlcoholic(item.drink.kind) : !offersAlcohol)
  const drink = draft.drink ?? fallbackDrink(offersAlcohol ? 'beer' : 'water')
  const alcoholic = isAlcoholic(drink.kind)
  const sizes = drinkSizeOptionsMl[language][drink.kind] ?? []
  const volume = volumeOf(drink, language)
  const [showsOtherSize, setShowsOtherSize] = useState(drink.volumeMl !== null && !sizes.includes(drink.volumeMl))
  const count = displayDrinkCount(alcoholGramsOf(drink, language))

  const setDrink = (change: Partial<DrinkDetail>, extra: Partial<SnapItem> = {}) =>
    setDraft({ ...draft, ...extra, drink: { ...drink, ...change } })

  const chooseKind = (chip: KindChip) => {
    if (chip === 'notAlcohol') {
      setShowsSoftDrinks(true)
      return
    }
    setShowsSoftDrinks(!isAlcoholic(chip))
    setShowsOtherSize(false)
    // A sugary drink counts as "Sugary drinks"; other soft drinks are in no food group (labelling guide 3.3).
    const limitGroups = chip === 'sugaryDrink' ? (['sugaryDrinks'] as const) : ([] as const)
    setDrink(
      { kind: chip, volumeMl: null, strengthPercent: null },
      { name: t(`snap.drinkKind.${chip}`), limitGroups: [...limitGroups], goodGroups: [] },
    )
  }

  const kindOptions: { value: KindChip; label: string; testID: string }[] = [
    ...alcoholKindChoices[language].filter((kind) => offersAlcohol || kind === drink.kind).map((kind) => ({ value: kind, label: t(`snap.drinkKind.${kind}`), testID: `snap.editDrink.kind.${kind}` })),
    { value: 'notAlcohol', label: t('snap.edit.notAlcohol'), testID: 'snap.editDrink.kind.notAlcohol' },
  ]
  const softOptions = softDrinkChoices.map((kind) => ({ value: kind, label: t(`snap.drinkKind.${kind}`), testID: `snap.editDrink.kind.${kind}` }))

  const selectedSize: SizeChip | null = showsOtherSize ? 'other' : sizes.includes(volume) ? volume : null
  const selectedStrength: StrengthChip = drink.strengthPercent ?? 'notSure'

  return (
    <SnapFrame
      title={t('snap.edit.drinkTitle')}
      onBack={onBack}
      backTestID="snap.editDrink.back"
      testID="snap.editDrink"
      footer={
        <>
          <PrimaryButton label={t('snap.edit.done')} onPress={() => onDone(confirmEdit({ ...draft, drink }))} testID="snap.editDrink.done" />
          <TextLink label={t('snap.edit.removeItem')} onPress={onRemove} testID="snap.editDrink.remove" />
        </>
      }
    >
      <SingleChoice<KindChip>
        question={t('snap.edit.kind')}
        options={kindOptions}
        selected={showsSoftDrinks ? 'notAlcohol' : drink.kind}
        onSelect={chooseKind}
        layout="chip"
      />
      {showsSoftDrinks ? (
        <SingleChoice<DrinkKind> options={softOptions} selected={alcoholic ? null : drink.kind} onSelect={chooseKind} layout="chip" />
      ) : null}
      {alcoholic ? (
        <>
          <SingleChoice<SizeChip>
            question={t('snap.edit.size')}
            options={[
              ...sizes.map((ml) => ({
                value: ml,
                label: t('snap.drink.size', { ml: new Intl.NumberFormat(i18n.language).format(ml) }),
                testID: `snap.editDrink.size.${ml}`,
              })),
              { value: 'other' as const, label: t('snap.edit.otherSize'), testID: 'snap.editDrink.size.other' },
            ]}
            selected={selectedSize}
            onSelect={(size) => {
              if (size === 'other') {
                setShowsOtherSize(true)
                if (drink.volumeMl === null) setDrink({ volumeMl: volume })
                return
              }
              setShowsOtherSize(false)
              setDrink({ volumeMl: size })
            }}
            layout="chip"
          />
          {showsOtherSize ? (
            <View style={styles.field}>
              <AppText>{t('snap.edit.otherSizeLabel')}</AppText>
              <TextInput
                accessibilityLabel={t('snap.edit.otherSizeLabel')}
                testID="snap.editDrink.otherSize"
                keyboardType="number-pad"
                value={String(drink.volumeMl ?? volume)}
                onChangeText={(text) => {
                  const ml = Number(text.replace(/\D/g, ''))
                  if (Number.isFinite(ml) && ml >= otherSizeStepper.min && ml <= otherSizeStepper.max) setDrink({ volumeMl: ml })
                }}
                maxFontSizeMultiplier={maxFontSizeMultiplier}
                style={[styles.input, { color: themeColors.text, borderColor: themeColors.border, backgroundColor: themeColors.card }]}
              />
            </View>
          ) : null}
          {hasVariableStrength(drink.kind) ? (
            <SingleChoice<StrengthChip>
              question={t('snap.edit.strength')}
              options={[
                ...drinkStrengthsPercent.map((percent) => ({
                  value: percent,
                  label: t('snap.edit.percent', { value: percent }),
                  testID: `snap.editDrink.strength.${percent}`,
                })),
                { value: 'notSure' as const, label: t('snap.edit.strengthNotSure'), testID: 'snap.editDrink.strength.notSure' },
              ]}
              selected={selectedStrength}
              onSelect={(strength) => setDrink({ strengthPercent: strength === 'notSure' ? null : strength })}
              layout="chip"
            />
          ) : null}
          <Stepper
            label={t('snap.edit.howMany')}
            testID="snap.editDrink.count"
            value={drink.count}
            onChange={(next) => setDrink({ count: next })}
            min={drinkCountStepper.min}
            max={drinkCountStepper.max}
            step={1}
            start={1}
            format={(value) => new Intl.NumberFormat(i18n.language).format(value)}
          />
          <View accessibilityLiveRegion="polite">
            <AppText testID="snap.editDrink.total">{t('snap.edit.total', { count })}</AppText>
          </View>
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
