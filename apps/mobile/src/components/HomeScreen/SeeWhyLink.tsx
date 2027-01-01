import { useTranslation } from 'react-i18next'
import type { TrendStatus } from '../../homeState'
import type { ScoreReasonLink } from '../../scoreReasonLink'
import { TextLink } from '../OnboardingParts'

// Row 7 (a fall, no area added or paused): Why your score moved. Row 8 (an area added or paused, either direction):
// How your score works at What changed this week (score display rules, #424).
export const seeWhyLinkFor = (trend: TrendStatus): ScoreReasonLink => (trend.areasChanged ? { to: 'whatChanged' } : { to: 'whyScoreMoved' })

export type SeeWhyLinkProps = {
  trend: TrendStatus
  onOpen: (link: ScoreReasonLink) => void
  testID: string
}

// "See why" under the trend line, on Home's score card and weekly review step 1; nothing when the trend has none.
export const SeeWhyLink = ({ trend, onOpen, testID }: SeeWhyLinkProps) => {
  const { t } = useTranslation()
  if (!trend.seeWhy) return null
  return <TextLink isFlush role="link" label={t('home.score.seeWhy')} onPress={() => onOpen(seeWhyLinkFor(trend))} testID={testID} />
}
