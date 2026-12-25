import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { clearPatch, isCardAnswered, toggleMoodTag, type MoodTag } from '../../checkInAnswers'
import { moodFaceOptions, moodTagOptions } from '../../consts'
import { MultiChoice, TextLink } from '../OnboardingParts'
import { CheckInCard } from './CheckInCard'
import { FaceScale } from './FaceScale'
import type { CardProps } from './types'

export type MoodCardProps = CardProps & { onNeedHelp: () => void }

// Card B (always, records today). "What's affecting your mood?" opens the chips in place only when tapped.
// "Need help?" is always on the first row and never depends on the face chosen (compliance 2.2 rule 4).
export const MoodCard = ({ answers, onAnswer, onFinished, onLayout, headerRef, onNeedHelp }: MoodCardProps) => {
  const { t } = useTranslation()
  const [showsTags, setShowsTags] = useState((answers.moodTags?.length ?? 0) > 0)

  return (
    <CheckInCard
      title={t('term.mood.question')}
      testID="checkIn.mood"
      cardName={t('checkIn.cardName.mood')}
      isAnswered={isCardAnswered('mood', answers)}
      onClear={() => {
        setShowsTags(false)
        onAnswer(clearPatch.mood)
      }}
      headerAction={<TextLink label={t('help.link')} role="link" onPress={onNeedHelp} isFlush testID="checkIn.mood.needHelp" />}
      onLayout={onLayout}
      headerRef={headerRef}
    >
      <FaceScale
        question={t('term.mood.question')}
        options={moodFaceOptions}
        selected={answers.mood as 1 | 2 | 3 | 4 | 5 | null}
        onSelect={(mood) => {
          if (mood === answers.mood) return
          const isFirstAnswer = answers.mood === null
          onAnswer({ mood })
          if (isFirstAnswer) onFinished()
        }}
        testIDPrefix="checkIn.mood.answer"
      />
      {answers.mood !== null && !showsTags ? (
        <TextLink label={t('checkIn.mood.affectingQuestion')} onPress={() => setShowsTags(true)} isFlush testID="checkIn.mood.affecting" />
      ) : null}
      {answers.mood !== null && showsTags ? (
        <MultiChoice<MoodTag>
          question={t('checkIn.mood.affectingQuestion')}
          options={moodTagOptions.map((option) => ({
            value: option.value,
            label: t(option.labelKey),
            testID: `checkIn.mood.option.${option.id}`,
          }))}
          selected={(answers.moodTags ?? []) as MoodTag[]}
          onToggle={(tag) => onAnswer(toggleMoodTag(tag))}
        />
      ) : null}
    </CheckInCard>
  )
}
