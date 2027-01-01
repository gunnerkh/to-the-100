import { checkInDayFor } from '@tothe100/core-scoring'
import { healthSaveRefusalOf } from '@tothe100/platform-storage'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TypedNumbersContext, useAreasToAdd, useEntrySave, useOnboarding, useReviewDays, useTypedNumbers, useWeeklyReview } from '../../hooks'
import { currentReviewWeekFor } from '../../weeklyReview'
import { StrengthQuestion } from '../WeeklyReviewScreen'
import { EntryFooter } from './EntryFooter'
import { EntryFrame } from './EntryFrame'
import type { EntryProps } from './types'

// `givenAtEraseCount`: days chosen before a health erase, tapped or typed, are not saved after it.
type Answer = { days: number | null; givenAtEraseCount?: number }

export const StrengthEntry = ({ onSaved, onRefused, onBack }: EntryProps) => {
  const { t } = useTranslation()
  const { save } = useAreasToAdd()
  const { services } = useOnboarding()
  const { history } = useReviewDays()
  const { data, eraseCountNow } = useWeeklyReview()
  const { weeks } = data
  const { run, message, show, clear } = useEntrySave()
  const typedNumbers = useTypedNumbers()
  const [week] = useState(() => currentReviewWeekFor(checkInDayFor(services.now()), history))
  const [answer, setAnswer] = useState<Answer>(() => ({
    days: weeks.find((entry) => entry.weekStart === week.weekStart)?.strengthDays ?? null,
    givenAtEraseCount: eraseCountNow(),
  }))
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
      const { days, givenAtEraseCount } = latest.current
      if (days === null) {
        show(t('areasToAdd.needValue'))
        return
      }
      try {
        if (await save.strengthDays(week.weekStart, days, givenAtEraseCount)) onSaved()
        else show(t('common.saveError'))
      } catch (error) {
        const refusedAs = healthSaveRefusalOf(error)
        if (refusedAs) onRefused(refusedAs)
        else show(t('common.saveError'))
      }
    })

  return (
    <EntryFrame testID="area.add.strength" onBack={onBack} footer={<EntryFooter onSave={saveAnswer} message={message} />}>
      <TypedNumbersContext.Provider value={typedNumbers}>
        <StrengthQuestion
          week={week}
          weeks={weeks}
          record={{ strengthDays: answer.days }}
          answer={({ strengthDays = null }, typedAtEraseCount) => change({ days: strengthDays, givenAtEraseCount: typedAtEraseCount ?? eraseCountNow() })}
          questionVariant="title"
          testIDPrefix="area.add.strength"
        />
      </TypedNumbersContext.Provider>
    </EntryFrame>
  )
}
