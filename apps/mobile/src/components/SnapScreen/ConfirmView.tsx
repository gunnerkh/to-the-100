import type { ImageKind } from '@tothe100/core-ai-extraction'
import { healthSaveRefusalOf } from '@tothe100/platform-storage'
import { useEffect, useRef, useState, type ComponentRef, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { Image, StyleSheet, useWindowDimensions, View, type Pressable, type ViewInstance } from 'react-native'
import { focusOn } from '../../accessibilityFocus'
import { largeTextFontScale, radius, spacing } from '../../consts'
import { newNotice, type Notice } from '../../hooks'
import type { CapturedPhoto } from '../../snapCapture'
import {
  itemsToCheck,
  liveItems,
  replaceItem,
  sectionsOf,
  setRemoved,
  titleKeyFor,
  type SnapItem,
  type SnapSource,
} from '../../snapItems'
import { NotSavedLine, type RefusedSave } from '../NotSaved'
import { AppText, PrimaryButton, SecondaryButton, StatusMessage } from '../OnboardingParts'
import { AddItemView } from './AddItemView'
import { AiLabel } from './AiLabel'
import { DiscardDialog } from './DiscardDialog'
import { DrinkEditor } from './DrinkEditor'
import { ItemChip } from './ItemChip'
import { ItemEditor } from './ItemEditor'
import { SnapFrame } from './SnapFrame'

export type ConfirmViewProps = {
  source: SnapSource
  imageKind: ImageKind
  photo: CapturedPhoto | null
  transcript: string | null
  initialItems: SnapItem[]
  newId: () => string
  // False while the health agreement doesn't count: no alcoholic drink can be chosen (RF-250).
  offersAlcohol: boolean
  // Things in the read that can't be saved yet were left out: one line says so.
  hasLeftOut?: boolean
  // "Looks right". False when nothing in the list can be saved. Rejects when the write fails or the health agreement refuses
  // it. Either way the screen stays open and says so.
  onLooksRight: (items: SnapItem[]) => Promise<boolean>
  // "Retake photo" or "Say it again": a new read (the replaced result has already counted).
  onRedo: () => void
  // Closes without saving anything (rule 1). While "Looks right" is saving it only closes; the save goes on.
  onDiscard: () => void
  // "Type it" after a voice read that wasn't understood opens straight on "Add an item".
  startsAdding?: boolean
  // An item name typed in "Add an item" or changed in the item editor, for the automatic Need help check
  // (need-help.md 4.1, "Type it"; RF-11).
  onTypedText?: (text: string) => void
  // Where focus goes back to when the automatic Need help sheet closes (RF-88): "Add an item", which the typed
  // item came from; the list is showing again by then.
  addButtonRef?: Ref<ComponentRef<typeof Pressable>>
}

type SubView = { name: 'list' } | { name: 'edit'; id: string } | { name: 'add' }

const sectionTitleKey = {
  food: 'snap.section.food',
  drink: 'snap.section.drinks',
  activity: 'snap.section.activity',
  people: 'snap.section.people',
} as const

// The confirm screen (snap-confirm 3-7). Nothing is saved until "Looks right"; closing in any way discards.
export const ConfirmView = ({
  source,
  imageKind,
  photo,
  transcript,
  initialItems,
  hasLeftOut = false,
  newId,
  offersAlcohol,
  onLooksRight,
  onRedo,
  onDiscard,
  startsAdding = false,
  onTypedText,
  addButtonRef,
}: ConfirmViewProps) => {
  const { t } = useTranslation()
  const { fontScale } = useWindowDimensions()
  const [items, setItems] = useState<SnapItem[]>(initialItems)
  const [view, setView] = useState<SubView>(startsAdding ? { name: 'add' } : { name: 'list' })
  const [hasEdits, setHasEdits] = useState(false)
  const [showsDiscard, setShowsDiscard] = useState(false)
  const [saveError, setSaveError] = useState<Notice | null>(null)
  const [refused, setRefused] = useState<RefusedSave | null>(null)
  const [nothingToSave, setNothingToSave] = useState<Notice | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  // From the tap itself: a second tap in the same moment comes before the next render.
  const isSavingNow = useRef(false)
  const showSaving = (next: boolean) => {
    isSavingNow.current = next
    setIsSaving(next)
  }
  const [lastRemovedId, setLastRemovedId] = useState<string | null>(null)
  const undoRef = useRef<ViewInstance | null>(null)
  const emptyRef = useRef<ViewInstance | null>(null)
  const isLarge = fontScale >= largeTextFontScale
  const live = liveItems(items)
  const toCheck = itemsToCheck(items)

  useEffect(() => {
    if (lastRemovedId) focusOn(undoRef)
  }, [lastRemovedId])

  const change = (next: SnapItem[]) => {
    setItems(next)
    setHasEdits(true)
    setSaveError(null)
    setRefused(null)
    setNothingToSave(null)
  }

  const close = () => {
    // The log is being saved: "Discard" would be untrue.
    if (isSavingNow.current) return onDiscard()
    // Close without edits discards straight away; after an edit, one small dialog (snap-confirm 7.3).
    if (hasEdits) return setShowsDiscard(true)
    onDiscard()
  }

  const looksRight = async () => {
    if (live.length === 0) {
      // Never greyed out: it points to the line that says why (snap-confirm 4.7).
      focusOn(emptyRef)
      return
    }
    if (isSavingNow.current) return
    showSaving(true)
    try {
      if (await onLooksRight(items)) return
      setSaveError(null)
      setRefused(null)
      setNothingToSave(newNotice())
      showSaving(false)
    } catch (error) {
      const refusedAs = healthSaveRefusalOf(error)
      setRefused(refusedAs && { refusedAs, notice: newNotice() })
      setSaveError(refusedAs ? null : newNotice())
      showSaving(false)
    }
  }

  if (view.name === 'add') {
    return (
      <AddItemView
        newId={newId}
        offersAlcohol={offersAlcohol}
        onBack={() => setView({ name: 'list' })}
        onAdd={(item, opensEditor) => {
          change([...items, item])
          onTypedText?.(item.name)
          setView(opensEditor ? { name: 'edit', id: item.id } : { name: 'list' })
        }}
      />
    )
  }

  if (view.name === 'edit') {
    const item = items.find((entry) => entry.id === view.id)
    if (item) {
      const editorProps = {
        item,
        onBack: () => setView({ name: 'list' }),
        onDone: (next: SnapItem) => {
          change(replaceItem(items, next))
          // A renamed item is free text the person typed: it goes through the same check (RF-11).
          if (next.name !== item.name) onTypedText?.(next.name)
          setView({ name: 'list' })
        },
        onRemove: () => {
          change(setRemoved(items, item.id, true))
          setLastRemovedId(item.id)
          setView({ name: 'list' })
        },
      }
      return item.section === 'drink' ? <DrinkEditor {...editorProps} offersAlcohol={offersAlcohol} /> : <ItemEditor {...editorProps} />
    }
  }

  const thumbnail = photo ? (
    <View style={styles.source}>
      <Image
        source={{ uri: photo.uri }}
        accessibilityLabel={t('snap.photoA11yLabel')}
        style={[styles.thumbnail, isLarge && styles.thumbnailSmall]}
        testID="snap.confirm.thumbnail"
      />
      {photo.isFileLeft ? null : <AppText variant="secondary">{t('snap.photoDeleted')}</AppText>}
    </View>
  ) : null

  let itemIndex = 0
  const sections = sectionsOf(items).map(({ section, items: sectionItems }) => (
    <View key={section} style={styles.section} testID={`snap.confirm.section.${section}`}>
      <AppText variant="question">{t(sectionTitleKey[section])}</AppText>
      {sectionItems.map((item) => {
        const index = itemIndex
        itemIndex += 1
        return (
          <ItemChip
            key={item.id}
            item={item}
            index={index}
            fontScale={fontScale}
            isBusy={isSaving}
            onChange={() => setView({ name: 'edit', id: item.id })}
            onRemove={() => {
              change(setRemoved(items, item.id, true))
              setLastRemovedId(item.id)
            }}
            onUndo={() => {
              change(setRemoved(items, item.id, false))
              setLastRemovedId(null)
            }}
            undoRef={item.id === lastRemovedId ? undoRef : undefined}
          />
        )
      })}
    </View>
  ))

  return (
    <SnapFrame
      title={t(titleKeyFor(source, imageKind))}
      onClose={close}
      testID="snap.confirm"
      footer={
        showsDiscard ? (
          <DiscardDialog source={source} onKeep={() => setShowsDiscard(false)} onDiscard={onDiscard} />
        ) : (
          <>
            {saveError ? <StatusMessage text={t('snap.error.saveFailed')} notice={saveError} testID="snap.confirm.saveError" /> : null}
            {refused ? <NotSavedLine refused={refused} /> : null}
            {nothingToSave ? <StatusMessage text={t('snap.nothingToSave')} notice={nothingToSave} testID="snap.confirm.nothingToSave" /> : null}
            <PrimaryButton label={t('common.looksRight')} onPress={() => void looksRight()} testID="snap.confirm.looksRight" isBusy={isSaving} />
            <SecondaryButton
              label={t(source === 'photo' ? 'snap.retake' : 'snap.sayAgain')}
              onPress={onRedo}
              isBusy={isSaving}
              testID={source === 'photo' ? 'snap.confirm.retake' : 'snap.confirm.sayAgain'}
            />
          </>
        )
      }
    >
      <AiLabel testID="snap.confirm.aiLabel" />
      {toCheck > 0 ? <AppText testID="snap.confirm.checkLine">{t('snap.checkLine', { count: toCheck })}</AppText> : null}
      {/* No "deleted" line: the phone's keyboard did the dictation and only text was read, so there was never a
          recording to delete (RF-06; Dr. Fatima F-03, Halimat H-03). */}
      {transcript ? (
        <View style={styles.source} testID="snap.confirm.transcript">
          <AppText>{t('snap.transcript', { text: transcript })}</AppText>
        </View>
      ) : null}
      {hasLeftOut ? <AppText testID="snap.confirm.leftOut">{t('snap.leftOut')}</AppText> : null}
      {isLarge ? null : thumbnail}
      {sections}
      {live.length === 0 ? (
        <View ref={emptyRef} accessible accessibilityLiveRegion="polite" testID="snap.confirm.empty">
          <AppText>{t('snap.empty')}</AppText>
        </View>
      ) : null}
      <SecondaryButton ref={addButtonRef} label={t('snap.add.button')} onPress={() => setView({ name: 'add' })} testID="snap.confirm.add" isBusy={isSaving} />
      {isLarge ? thumbnail : null}
    </SnapFrame>
  )
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.item,
  },
  source: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.item,
  },
  thumbnail: {
    width: 72,
    height: 72,
    borderRadius: radius.face,
  },
  thumbnailSmall: {
    width: 56,
    height: 56,
  },
})
