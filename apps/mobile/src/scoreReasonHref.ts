import type { ScoreReasonLink } from './scoreReasonLink'

// Where "See why" goes (score display rules rows 7 and 8), from Home's score card and weekly review step 1: a fall with
// no area added or paused opens Why your score moved; an area added or paused opens How your score works at What
// changed this week (pillar-detail 14.4). Both are pushed, so Back returns to where the link was.
export const scoreReasonHref = (link: ScoreReasonLink) =>
  link.to === 'whyScoreMoved' ? '/why-score-moved' : ({ pathname: '/how-score-works', params: { section: 'whatChanged' } } as const)
