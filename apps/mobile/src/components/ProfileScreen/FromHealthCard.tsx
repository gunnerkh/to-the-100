import { healthSaveRefusalOf, isHealthErasedError } from '@tothe100/platform-storage'
import type { HealthProfileDetail } from '@tothe100/platform-health'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Platform, StyleSheet, View } from 'react-native'
import { radius, spacing } from '../../consts'
import { useOnboarding, useThemeColors, useUnits } from '../../hooks'
import { keepFromHealthWhole } from '../../japaneseBreaks'
import { notSavedToast } from '../../notSavedToast'
import { canReadHealth } from '../../onboardingFlow'
import type { FoundInHealthApp } from '../../profileFromHealth'
import { AppText } from '../OnboardingParts'
import { FromHealthItem, type FromHealthResult } from './FromHealthItem'
import { fromHealthPartsOf, type FromHealthPart } from './fromHealthParts'
import { joinSentences } from './joinSentences'

export type FromHealthCardProps = {
  found: FoundInHealthApp
  // The card went at a tap on it: the screen reader needs another place.
  onGone: () => void
}

// A part as it was at the tap. It stays as it is until the page is closed, whatever the profile says by then.
type Answered = { part: FromHealthPart; result: FromHealthResult | 'saving' }

// Profile's card that asks before a detail from the health app is saved (docs/design/profile.md 10). Parts only ever leave it:
// it never grows while Profile is open.
export const FromHealthCard = ({ found, onGone }: FromHealthCardProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const { answers, answersHealthEraseCount, healthConsent, services, editProfile } = useOnboarding()
  const unit = useUnits().length
  const [answered, setAnswered] = useState<Partial<Record<HealthProfileDetail, Answered>>>({})
  const [isGone, setGone] = useState(false)
  const input = { details: found.details, profile: answers.profile, unit, now: services.now(), t, language: i18n.language }
  const current = fromHealthPartsOf(input)
  const [offered, setOffered] = useState(() => current.map(({ detail }) => detail))

  // Erased since the reading, also by another phone, or health information off: what was found isn't shown any more.
  const isOutdated = !canReadHealth(healthConsent, answers) || (answersHealthEraseCount !== undefined && answersHealthEraseCount !== found.healthEraseCount)
  if (isOutdated && !isGone) setGone(true)

  const shown = offered.flatMap((detail) => {
    const before = answered[detail]
    const part = before?.part ?? current.find((one) => one.detail === detail)
    return part ? [{ part, result: before && before.result !== 'saving' ? before.result : null }] : []
  })
  // The profile has it now: it doesn't come back when the profile changes again.
  if (shown.length < offered.length) setOffered(shown.map(({ part }) => part.detail))

  if (isGone || shown.length === 0) return null

  const keep = (part: FromHealthPart, result: Answered['result'] | null) =>
    setAnswered((known) => ({ ...known, [part.detail]: result === null ? undefined : { part, result } }))

  // True: answered. False: it wasn't saved, and the buttons stay.
  const answer = async (part: FromHealthPart, result: FromHealthResult, store: () => Promise<boolean>): Promise<boolean> => {
    keep(part, 'saving')
    try {
      const isSaved = await store()
      keep(part, isSaved ? result : null)
      return isSaved
    } catch (error) {
      keep(part, null)
      const refusedAs = healthSaveRefusalOf(error)
      if (refusedAs === null && !isHealthErasedError(error)) return false
      setGone(true)
      onGone()
      if (refusedAs !== null && result === 'saved') notSavedToast.show(refusedAs)
      return true
    }
  }

  const save = (part: FromHealthPart) => answer(part, 'saved', () => editProfile(part.change, { healthEraseCount: found.healthEraseCount }))
  const dontSave = (part: FromHealthPart) =>
    answer(part, 'notSaved', async () => {
      if (!services.profileFromHealth) return false
      await services.profileFromHealth.noteNotSaved(part.detail, found.healthEraseCount)
      return true
    })

  const healthApp = t(Platform.OS === 'ios' ? 'pillar.source.appleHealth' : 'pillar.source.healthConnect')
  const title = t('profile.fromHealth.title')
  const where = joinSentences(i18n.language, t('connectedData.found', { healthApp }), t('profile.fromHealth.optional'))
  return (
    <View style={[styles.card, { backgroundColor: themeColors.card }]} testID="me.profile.fromHealth">
      <View style={styles.top}>
        <AppText variant="question" accessibilityLabel={title}>
          {keepFromHealthWhole(title)}
        </AppText>
        <AppText variant="secondary" accessibilityLabel={where}>
          {keepFromHealthWhole(where)}
        </AppText>
      </View>
      {shown.map(({ part, result }) => (
        <FromHealthItem key={part.detail} part={part} result={result} onSave={() => save(part)} onDontSave={() => dontSave(part)} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.cardGap,
  },
  top: {
    gap: spacing.item / 2,
  },
})
