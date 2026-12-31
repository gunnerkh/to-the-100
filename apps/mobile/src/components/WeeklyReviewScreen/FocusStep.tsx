import type { PillarId, ScoreResult } from '@tothe100/core-scoring'
import type { FocusInput, FocusRecord } from '@tothe100/platform-storage'
import { useEffect, useLayoutEffect, useMemo, useState, type MutableRefObject, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native'
import { alcoholCaution, areaPickerOrder, focusIdeaById, levelLabelKeys, maxFontSizeMultiplier, minTapTarget, pillarLabelKeys, radius, spacing, typography, type TypicalDay } from '../../consts'
import { useIdeaGone, useThemeColors, type FocusOffer } from '../../hooks'
import { isSameFocusSlot } from '../../focusDays'
import { canCarryFocusForward, focusAreasFor, focusToSave, ideasFor, isOfferedIdea, suggestedAreaFor, type FocusChoice, type IdeaFilter, type IdeaOffer } from '../../weeklyReview'
import { AnswerButton, AppText, TextLink } from '../OnboardingParts'

export type FocusPickerInput = {
  // Worked out when the focus step opens, so it uses the answers just given (section 8).
  result: ScoreResult
  current: FocusRecord | null
  focusWeekStart: string
  dismissed: readonly PillarId[]
  fallbackPillar: PillarId | null
  typicalDay: TypicalDay | null
  // Who is offered which idea (wheelchair, smoking at home, recent steps, the alcohol caution, a low BMI, the tobacco
  // status, one-offs held back for 4 focus weeks).
  offer: IdeaOffer
  // An idea can go while the picker is open (`useFocusOffer`).
  ideaCanGo?: boolean
  // A quit plan is active (scoring spec 9): Smoke-free is neither suggested nor offered.
  hasActiveQuitPlan: boolean
  // `review`: step 5 of the weekly review. `choose`: Home's "Choose a focus", which starts today. `change` and
  // `changeNext`: focus detail's "Change focus" for this week or (S7) next week: no "Keep", nothing ticked saves nothing.
  // `changeNext` without a focus saved for next week has the title of `review`.
  variant?: FocusPickerVariant
  // A change inside a week that already has a focus: the first day that counts (architecture 5.3.6).
  countsFrom?: string | null
}

export type FocusPickerVariant = 'review' | 'choose' | 'change' | 'changeNext'

const titleKeys = {
  review: 'weeklyReview.focus.title',
  choose: 'home.focus.titleNone',
  change: 'weeklyReview.focus.changeTitle',
  changeNext: 'weeklyReview.focus.changeTitleNext',
} as const

const helperKeys = { change: 'weeklyReview.focus.changeHelper', changeNext: 'weeklyReview.focus.changeHelperTomorrow' } as const

const isChange = (variant: FocusPickerVariant | undefined): variant is 'change' | 'changeNext' => variant === 'change' || variant === 'changeNext'

export type FocusPicker = {
  mode: 'ideas' | 'areas'
  area: PillarId | null
  choice: FocusChoice
  areas: PillarId[]
  setChoice: (choice: FocusChoice) => void
  openAreas: () => void
  // Back from "Choose an area": nothing changed.
  closeAreas: () => void
  pickArea: (area: PillarId) => void
  // The row "Save" writes, or null when there is nothing to save (no focus this week and nothing ticked).
  toSave: () => FocusInput | null
  // The ticked idea went a moment ago (RF-267): a tap on "Save" was meant for it.
  isMeantForOldIdea: () => boolean
}

const noChoice: FocusChoice = { kind: 'none' }

const chosenIdeaId = (choice: FocusChoice, current: FocusRecord | null): string | null =>
  choice.kind === 'idea' ? choice.idea.id : choice.kind === 'keep' ? (current?.action ?? null) : null

// The filter "Ideas for {area}" uses, so the areas offered and the ideas shown always agree (no-ideas rule, 8.2).
export const ideaFilterFor = ({ offer, typicalDay, current }: Pick<FocusPickerInput, 'offer' | 'typicalDay' | 'current'>): IdeaFilter => ({
  ...offer,
  typicalDay,
  excludeAction: current?.action ?? null,
})

export const useFocusPicker = ({
  result,
  current,
  focusWeekStart,
  dismissed,
  fallbackPillar,
  typicalDay,
  hasActiveQuitPlan,
  offer,
  ideaCanGo = false,
  variant,
  countsFrom,
}: FocusPickerInput): FocusPicker => {
  const { t } = useTranslation()
  // The score and dismissed areas as they were when the step opened (section 8), but the idea guards follow the
  // offer: if the BMI turns low while the step is open, Body stops being suggested at once (Malik S1, RF-02).
  const [opened] = useState(() => ({ result, dismissed, fallbackPillar, hasActiveQuitPlan }))
  const filter = useMemo(() => ideaFilterFor({ offer, typicalDay, current }), [offer, typicalDay, current])
  const suggested = useMemo(
    () => suggestedAreaFor(opened.result, opened.dismissed, opened.fallbackPillar, opened.hasActiveQuitPlan, filter),
    [opened, filter],
  )
  const [mode, setMode] = useState<'ideas' | 'areas'>('ideas')
  // The area picked in "Choose another area", else the suggestion. A picked Body area falls back with a low BMI.
  const [pickedArea, setPickedArea] = useState<PillarId | null>(null)
  const area = pickedArea !== null && !(offer.lowBmi && pickedArea === 'body') ? pickedArea : suggested
  const [picked, setChoice] = useState<FocusChoice>({ kind: 'none' })
  // A tick goes with its idea, and doesn't come back with it.
  const hasGone =
    (picked.kind === 'idea' && !isOfferedIdea(picked.idea, offer)) || (picked.kind === 'keep' && !canCarryFocusForward(current, hasActiveQuitPlan, offer))
  const choice: FocusChoice = hasGone ? noChoice : picked
  if (hasGone) setChoice(noChoice)
  const isMeantForOldIdea = useIdeaGone({
    isShown: chosenIdeaId(choice, current) === alcoholCaution.freeDayIdeaId,
    isOffered: offer.canOfferAlcoholFreeDay,
    canGo: ideaCanGo,
    // Focus stays; the question is open again (Halimat).
    onGone: () => AccessibilityInfo.announceForAccessibility(t('home.focus.pick')),
  })
  const areas = useMemo(() => focusAreasFor(result, areaPickerOrder, hasActiveQuitPlan, filter), [result, hasActiveQuitPlan, filter])
  return {
    mode,
    area,
    choice,
    areas,
    setChoice,
    openAreas: () => setMode('areas'),
    closeAreas: () => setMode('ideas'),
    pickArea: (next) => {
      setPickedArea(next)
      // Any tick is cleared when the area changes.
      setChoice({ kind: 'none' })
      setMode('ideas')
    },
    toSave: () => focusToSave(choice, { focusWeekStart, current, suggested, hasActiveQuitPlan, offer, countsFrom, canKeep: !isChange(variant) }),
    isMeantForOldIdea,
  }
}

const isSameChoice = (one: FocusChoice, other: FocusChoice): boolean =>
  one.kind === 'idea' && other.kind === 'idea' ? one.idea.id === other.idea.id : one.kind === other.kind

export type FocusToSave = { focus: FocusInput | null } | 'notYet' | 'no' | 'changed'

/**
 * What "Save" may write now: the same rule as for showing the idea (Dr. Fatima, RF-267). Without a choice, this week's
 * focus is only carried on, so the week is saved without an idea that isn't known to be right. Always read: another phone can
 * be found a moment before the screen hears it. `changed`: something else was ticked meanwhile, the step was closed, or another
 * phone's review moved the focus to another week, so nothing is saved.
 */
export const checkFocusToSave = async (handle: RefObject<FocusPicker | null>, checkIdea: FocusOffer['checkIdea']): Promise<FocusToSave> => {
  const picker = handle.current
  const focus = picker?.toSave() ?? null
  if (!picker || !focus) return { focus }
  const check = await checkIdea(focus.action)
  const now = handle.current
  const focusNow = now?.toSave()
  if (!now || !focusNow || !isSameChoice(picker.choice, now.choice) || !isSameFocusSlot(focus, focusNow)) return 'changed'
  if (check === 'yes') return { focus }
  return picker.choice.kind === 'none' ? { focus: null } : check
}

export type FocusIdeasProps = { picker: FocusPicker; input: FocusPickerInput }

// Step 5 "Next week's focus": three ideas for the suggested area, "Keep this week's focus" and "Choose another area".
// Nothing is pre-selected; points are never shown.
export const FocusIdeas = ({ picker, input }: FocusIdeasProps) => {
  const { t } = useTranslation()
  const ideas = picker.area ? ideasFor(picker.area, ideaFilterFor(input)) : []
  const currentIdea = input.current ? focusIdeaById(input.current.action) : undefined
  const variant = input.variant ?? 'review'
  const showsKeep =
    !isChange(variant) && canCarryFocusForward(input.current, input.hasActiveQuitPlan, input.offer) && !ideas.some((idea) => idea.id === input.current?.action)
  const isTicked = (id: string) => picker.choice.kind === 'idea' && picker.choice.idea.id === id
  const total = ideas.length + (showsKeep ? 1 : 0)

  return (
    <>
      <AppText variant="title">
        {t(titleKeys[variant === 'changeNext' && !input.current ? 'review' : variant])}
      </AppText>
      {isChange(variant) ? (
        <AppText variant="secondary" testID="weeklyReview.focus.changeHelper">
          {t(helperKeys[variant])}
        </AppText>
      ) : null}
      {picker.area && ideas.length > 0 ? (
        <>
          <AppText variant="secondary">
            {t('weeklyReview.focus.ideasFor', { area: t(pillarLabelKeys[picker.area]) })}
          </AppText>
          <View style={styles.list} accessibilityRole="radiogroup">
            {ideas.map((idea, index) => (
              <AnswerButton
                key={idea.id}
                label={t(idea.labelKey)}
                isSelected={isTicked(idea.id)}
                onPress={() => picker.setChoice({ kind: 'idea', idea })}
                accessibilityLabel={t('weeklyReview.answerA11yLabel', { label: t(idea.labelKey), position: index + 1, count: total })}
                testID={`weeklyReview.focus.idea${index}`}
              />
            ))}
          </View>
        </>
      ) : null}
      {showsKeep ? (
        <AnswerButton
          label={`${t('weeklyReview.focus.keep')}\n${currentIdea ? t(currentIdea.labelKey) : t(pillarLabelKeys[input.current?.pillar as PillarId])}`}
          isSelected={picker.choice.kind === 'keep'}
          onPress={() => picker.setChoice({ kind: 'keep' })}
          testID="weeklyReview.focus.keep"
        />
      ) : null}
      <TextLink label={t('weeklyReview.focus.otherArea')} onPress={picker.openAreas} testID="weeklyReview.focus.otherArea" />
    </>
  )
}

export type FocusScreenProps = {
  input: FocusPickerInput
  // The parent's footer ("Save my week") and Back read the picker through this.
  handle: MutableRefObject<FocusPicker | null>
  onModeChange: (mode: FocusPicker['mode']) => void
  // Another idea was picked, or the tick went: a message about the last "Save" goes.
  onChoiceChange?: () => void
}

// Mounted when the focus step opens, so the suggestion uses the score after this review's answers (section 8).
export const FocusScreen = ({ input, handle, onModeChange, onChoiceChange }: FocusScreenProps) => {
  const picker = useFocusPicker(input)
  useLayoutEffect(() => {
    handle.current = picker
  })
  useLayoutEffect(
    () => () => {
      handle.current = null
    },
    [handle],
  )
  useEffect(() => onModeChange(picker.mode), [picker.mode, onModeChange])
  useEffect(() => onChoiceChange?.(), [picker.choice, onChoiceChange])
  return picker.mode === 'areas' ? <AreaPicker picker={picker} result={input.result} /> : <FocusIdeas picker={picker} input={input} />
}

export type AreaPickerProps = { picker: FocusPicker; result: ScoreResult }

// "Choose an area": measured areas in Home's group order, each with its level word.
export const AreaPicker = ({ picker, result }: AreaPickerProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  return (
    <>
      <AppText variant="title">{t('weeklyReview.areaPicker.title')}</AppText>
      <AppText variant="secondary">{t('weeklyReview.areaPicker.helper')}</AppText>
      {picker.areas.map((area) => {
        const level = result.pillars.find((pillar) => pillar.id === area)?.level
        const levelText = level && level in levelLabelKeys ? t(levelLabelKeys[level as keyof typeof levelLabelKeys]) : null
        const name = t(pillarLabelKeys[area])
        return (
          <Pressable
            key={area}
            accessibilityRole="button"
            accessibilityLabel={levelText ? `${name}, ${levelText}` : name}
            onPress={() => picker.pickArea(area)}
            testID={`weeklyReview.areaPicker.area.${area}`}
            style={({ pressed }) => [styles.area, { borderColor: themeColors.border, backgroundColor: themeColors.card, opacity: pressed ? 0.7 : 1 }]}
          >
            <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.areaName, { color: themeColors.text }]}>
              {name}
            </Text>
            {levelText ? (
              <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.level, { color: themeColors.secondaryText }]}>
                {levelText}
              </Text>
            ) : null}
          </Pressable>
        )
      })}
    </>
  )
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.item,
  },
  area: {
    minHeight: minTapTarget,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    alignContent: 'center',
    justifyContent: 'space-between',
    gap: spacing.item,
    borderWidth: 1,
    borderRadius: radius.answer,
    paddingHorizontal: spacing.card,
    paddingVertical: spacing.item,
  },
  areaName: {
    flexShrink: 1,
    fontSize: typography.body,
  },
  level: {
    fontSize: typography.secondary,
    marginStart: 'auto',
  },
})
