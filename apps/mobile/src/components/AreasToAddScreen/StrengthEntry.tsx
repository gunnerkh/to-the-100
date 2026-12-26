import { checkInDayFor } from '@tothe100/core-scoring'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TypedNumbersContext, useAreasToAdd, useEntrySave, useOnboarding, useTypedNumbers, useWeeklyReview } from '../../hooks'
import { currentReviewWeekFor } from '../../weeklyReview'
import { StrengthQuestion } from '../WeeklyReviewScreen'
import { EntryFooter } from './EntryFooter'
import { EntryFrame } from './EntryFrame'
import type { EntryProps } from './types'

type Answer = { days: number | null; typedAtEraseCount?: number }

export const StrengthEntry = ({ onSaved, onBack }: EntryProps) => {
  const { t } = useTranslation()
  const { save } = useAreasToAdd()
  const { answers, services } = useOnboarding()
  const { weeks } = useWeeklyReview().data
  const { run, message, show, clear } = useEntrySave()
  const typedNumbers = useTypedNumbers()
  const [week] = useState(() => currentReviewWeekFor(checkInDayFor(services.now()), answers.rhythm.reviewDay))
  const [answer, setAnswer] = useState<Answer>(() => ({ days: weeks.find((entry) => entry.weekStart === week.weekStart)?.strengthDays ?? null }))
  // "Save" takes a number still open in the field, before the next render.
  const latest = useRef(answer)

  const change = (next: Answer) => {
    latest.current = next
    setAnswer(next)
    clear()
  }

  const saveAnswer = () =>
    run(async () => {
      typedNumbers.saveAll()
      const { days, typedAtEraseCount } = latest.current
      if (days === null) show(t('areasToAdd.needValue'))
      else if (await save.strengthDays(days, typedAtEraseCount)) onSaved()
      else show(t('common.saveError'))
    })

  return (
    <EntryFrame testID="area.add.strength" onBack={onBack} footer={<EntryFooter onSave={saveAnswer} message={message} />}>
      <TypedNumbersContext.Provider value={typedNumbers}>
        <StrengthQuestion
          week={week}
          weeks={weeks}
          record={{ strengthDays: answer.days }}
          answer={({ strengthDays = null }, typedAtEraseCount) => change({ days: strengthDays, typedAtEraseCount })}
          questionVariant="title"
          testIDPrefix="area.add.strength"
        />
      </TypedNumbersContext.Provider>
    </EntryFrame>
  )
}
