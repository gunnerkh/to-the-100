import type { DrinkDetail, GoodGroup, LimitGroup } from '@tothe100/core-ai-extraction'
import type { TFunction } from 'i18next'
import { snapGoodGroupOptions, snapLimitGroupOptions } from '../../consts'
import { alcoholGramsOf, displayDrinkCount, isAlcoholic, snapLanguageOf, volumeOf } from '../../snapDrinks'
import type { SnapItem } from '../../snapItems'

// The words on an item chip (snap-confirm 4.1). Good and limit groups use the same words and weight.

export const groupLabel = (t: TFunction, group: GoodGroup | LimitGroup): string => {
  const option = [...snapGoodGroupOptions, ...snapLimitGroupOptions].find((entry) => entry.value === group)
  return option ? t(option.labelKey) : group
}

const groupsLine = (t: TFunction, item: SnapItem): string => {
  const groups = [...item.goodGroups, ...item.limitGroups]
  if (groups.length === 0) return t('snap.item.noGroup')
  return t('snap.item.countsAs', { groups: groups.map((group) => groupLabel(t, group)).join(t('snap.item.groupSeparator')) })
}

export const drinkSizeText = (t: TFunction, drink: DrinkDetail, language: string): string => {
  const ml = new Intl.NumberFormat(language).format(volumeOf(drink, snapLanguageOf(language)))
  return drink.count > 1 ? t('snap.drink.sizeEach', { ml }) : t('snap.drink.size', { ml })
}

// "Beer × 2" for alcohol (kind and amount); the AI's name for everything else.
export const itemTitle = (t: TFunction, item: SnapItem): string => {
  if (item.section === 'drink' && item.drink && isAlcoholic(item.drink.kind)) {
    return t('snap.drink.times', { kind: t(`snap.drinkKind.${item.drink.kind}`), count: item.drink.count })
  }
  return item.name
}

// Line 2, without the "Not sure" words. Null when the chip has no second line (time with people).
export const itemDetail = (t: TFunction, item: SnapItem, language: string): string | null => {
  switch (item.section) {
    case 'food':
      return groupsLine(t, item)
    case 'drink': {
      const drink = item.drink
      if (!drink) return null
      if (!isAlcoholic(drink.kind)) return groupsLine(t, item)
      const count = displayDrinkCount(alcoholGramsOf(drink, snapLanguageOf(language)))
      return t('snap.drink.line', { size: drinkSizeText(t, drink, language), count })
    }
    case 'activity':
      return item.activity?.minutes ? t('snap.item.minutes', { count: item.activity.minutes }) : t('snap.item.minutesUnknown')
    case 'people':
      return null
  }
}

// Screen reader: "Lentil soup. Not sure, check this. Counts as: Beans or soy · Vegetables." (snap-confirm 4.3)
export const itemA11yLabel = (t: TFunction, item: SnapItem, language: string): string =>
  [itemTitle(t, item), item.notSure ? t('snap.item.unsureA11y') : null, itemDetail(t, item, language)]
    .filter((part): part is string => part !== null)
    .join('. ')
