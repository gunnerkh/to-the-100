import type { CheckInAnswers } from '@tothe100/platform-storage'
import type { RefObject } from 'react'
import type { LayoutChangeEvent, ViewInstance } from 'react-native'
import type { AnswersChange, AnswersPatch } from '../../checkInAnswers'

export type CardProps = {
  // The stored answers for the day this card records (empty answers when nothing is saved yet).
  answers: CheckInAnswers
  // The local day this card records, "YYYY-MM-DD".
  day: string
  // The formatting locale from localeFor (language plus the phone's region): the Sleep card's clock times (RF-108).
  locale: string
  // Saves at once (daily check-in 4: every answer is saved the moment it is tapped).
  // A tap on a list passes a change on, not the finished list (RF-165).
  onAnswer: (change: AnswersPatch | AnswersChange) => void
  // Called when a single-answer card gets its first answer, so the sheet can bring the next card up.
  onFinished: () => void
  // "Yesterday · Saturday 28 November" on day cards that ask about yesterday (daily check-in 4.3).
  dayTag?: string
  onLayout?: (event: LayoutChangeEvent) => void
  // The card's title, for moving screen reader focus to it.
  headerRef?: RefObject<ViewInstance | null>
  // Opens Snap or say: the Food card's button ("choose"), the Drinks card microphone ("voice"). Left out:
  // neither shows.
  onSnapOrSay?: (mode: 'choose' | 'voice') => void
  // Weekly review "Fill in other days" (5.6): "that day" wording, test IDs under weeklyReview.otherDays (food, limit, drinks), and no
  // Snap or say (a log always records today).
  pastDay?: boolean
}
