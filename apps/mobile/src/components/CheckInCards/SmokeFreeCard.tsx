import { useTranslation } from 'react-i18next'
import { useWindowDimensions, View } from 'react-native'
import { clearPatch, isCardAnswered } from '../../checkInAnswers'
import { largestTextFontScale } from '../../consts'
import { useOptionalQuitPlan } from '../../hooks'
import { AppText, SingleChoice } from '../OnboardingParts'
import { CheckInCard } from './CheckInCard'
import type { CardProps } from './types'

type SmokeFreeChoice = 'yes' | 'slipped'

// Card E (quit mode, from the quit date; a day card). A slip gets one kind line, plain text, and changes nothing else.
export const SmokeFreeCard = ({ answers, onAnswer, onFinished, dayTag, onLayout, headerRef }: CardProps) => {
  const { t } = useTranslation()
  const { fontScale } = useWindowDimensions()
  // Vapers get the vape question and reply (quit-plan 7, 12.5): never "smoke-free" days for a vaper.
  const isVaper = useOptionalQuitPlan()?.product === 'vape'
  const selected: SmokeFreeChoice | null = answers.smokeFree === null ? null : answers.smokeFree ? 'yes' : 'slipped'

  return (
    <CheckInCard
      eyebrow={dayTag}
      title={t(
        isVaper
          ? dayTag
            ? 'checkIn.smokeFree.questionVapeYesterday'
            : 'checkIn.smokeFree.questionVape'
          : dayTag
            ? 'checkIn.smokeFree.questionYesterday'
            : 'checkIn.smokeFree.question',
      )}
      testID="checkIn.smokeFree"
      cardName={t('checkIn.cardName.smokeFree')}
      isAnswered={isCardAnswered('smokeFree', answers)}
      onClear={() => onAnswer(clearPatch.smokeFree)}
      onLayout={onLayout}
      headerRef={headerRef}
    >
      <SingleChoice<SmokeFreeChoice>
        options={[
          { value: 'yes', label: t('common.yes'), testID: 'checkIn.smokeFree.answer.yes' },
          { value: 'slipped', label: t('checkIn.smokeFree.slipped'), testID: 'checkIn.smokeFree.answer.slipped' },
        ]}
        selected={selected}
        onSelect={(choice) => {
          if (choice === selected) return
          const isFirstAnswer = answers.smokeFree === null
          onAnswer({ smokeFree: choice === 'yes' })
          if (isFirstAnswer) onFinished()
        }}
        layout={fontScale >= largestTextFontScale ? 'fill' : 'chip'}
      />
      {answers.smokeFree === false ? (
        <View accessibilityLiveRegion="polite" testID="checkIn.smokeFree.slipMessage">
          <AppText>{t(isVaper ? 'checkIn.smokeFree.slippedReplyVape' : 'checkIn.smokeFree.slippedReply')}</AppText>
        </View>
      ) : null}
    </CheckInCard>
  )
}
