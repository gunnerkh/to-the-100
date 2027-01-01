import { closePeopleAnswerFor } from '@tothe100/core-scoring'
import { healthSaveRefusalOf } from '@tothe100/platform-storage'
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { Text } from 'react-native'
import { focusOn } from '../../accessibilityFocus'
import { useAreasToAdd, useEntrySave } from '../../hooks'
import { ClosePeopleQuestion, GroupsQuestion, PurposeQuestion } from '../WeeklyReviewScreen'
import { EntryStatus } from './EntryFooter'
import { EntryFrame } from './EntryFrame'
import type { EntryProps } from './types'

// The questions with answer buttons: the tap saves and closes. After a failed save the answer stays ticked, and a tap on
// it tries again. While one is being saved the others do nothing, so the ticked answer is the saved one.
// Without `onRefused` the save never says that the health agreement refused it (the setup answers, until RF-250 part 4).
export const useAnswerTap = (onSaved: () => void, onRefused?: EntryProps['onRefused']) => {
  const { t } = useTranslation()
  const { run, isSaving, message, show, clear } = useEntrySave()
  // `onDone`: when this answer doesn't close the screen.
  const save = (answer: () => Promise<boolean>, onDone: () => void = onSaved) =>
    run(async () => {
      clear()
      try {
        if (await answer()) onDone()
        else show(t('common.saveError'))
      } catch (error) {
        const refusedAs = healthSaveRefusalOf(error)
        if (refusedAs && onRefused) onRefused(refusedAs)
        else show(t('common.saveError'))
      }
    })
  return { save, isSaving, message }
}

export const ClosePeopleEntry = ({ onSaved, onRefused, onBack }: EntryProps) => {
  const areas = useAreasToAdd()
  const { save, isSaving, message } = useAnswerTap(onSaved, onRefused)
  const [value, setValue] = useState<number | null>(null)
  const choose = (chosen: number) => {
    if (isSaving()) return
    setValue(chosen)
    save(() => areas.save.closePeople(closePeopleAnswerFor(chosen)))
  }
  return (
    <EntryFrame testID="area.add.closePeople" onBack={onBack}>
      <ClosePeopleQuestion value={value} onSelect={choose} showIntro={false} questionVariant="title" testIDPrefix="area.add" />
      <EntryStatus message={message} />
    </EntryFrame>
  )
}

export const GroupsEntry = ({ onSaved, onRefused, onBack }: EntryProps) => {
  const areas = useAreasToAdd()
  const { save, isSaving, message } = useAnswerTap(onSaved, onRefused)
  const [value, setValue] = useState<number | null>(null)
  const choose = (chosen: number) => {
    if (isSaving()) return
    setValue(chosen)
    save(() => areas.save.groups(chosen === 1))
  }
  return (
    <EntryFrame testID="area.add.groups" onBack={onBack}>
      <GroupsQuestion value={value} onSelect={choose} showIntro={false} questionVariant="title" testIDPrefix="area.add" />
      <EntryStatus message={message} />
    </EntryFrame>
  )
}

// Two statements, one per screen. Nothing is saved before the second answer.
export const PurposeEntry = ({ onSaved, onRefused, onBack }: EntryProps) => {
  const areas = useAreasToAdd()
  const { save, isSaving, message } = useAnswerTap(onSaved, onRefused)
  const [first, setFirst] = useState<number | null>(null)
  const [second, setSecond] = useState<number | null>(null)
  const [index, setIndex] = useState<0 | 1>(0)
  const statementRef = useRef<ComponentRef<typeof Text> | null>(null)
  const shownIndex = useRef<number>(index)

  // The page stays, so the screen reader is taken to the statement that is new on it.
  useEffect(() => {
    if (shownIndex.current === index) return undefined
    shownIndex.current = index
    const frame = focusOn(statementRef)
    return () => cancelAnimationFrame(frame)
  }, [index])

  const back = useCallback(() => (index === 0 ? onBack() : setIndex(0)), [index, onBack])
  const choose = (value: number) => {
    if (isSaving()) return
    if (index === 0) {
      setFirst(value)
      setIndex(1)
      return
    }
    setSecond(value)
    if (first !== null) save(() => areas.save.purpose([first, value]))
  }

  return (
    <EntryFrame testID="area.add.purpose" onBack={back}>
      <PurposeQuestion
        key={index}
        index={index}
        value={index === 0 ? first : second}
        onSelect={choose}
        showIntro={false}
        questionRef={statementRef}
        questionVariant="title"
        testIDPrefix="area.add"
      />
      <EntryStatus message={index === 1 ? message : null} />
    </EntryFrame>
  )
}
