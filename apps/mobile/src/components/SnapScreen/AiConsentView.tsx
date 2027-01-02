import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, Text, View } from 'react-native'
import type { PauseReason } from '../../healthConsent'
import { aiConsentPlaceholders, radius, spacing } from '../../consts'
import { useAgreementMessages, useThemeColors } from '../../hooks'
import { AppText, ConsentCheckbox, PrimaryButton, SecondaryButton, StatusMessage, StatusMessageRoom, TextLink } from '../OnboardingParts'
import { SnapFrame } from './SnapFrame'

// Which secondary button the screen shows (snap-confirm 15.2): "Choose foods instead" from Snap or say and the
// gallery, "Not now" from the Drinks card microphone and from Me. Lab report import ("Type the numbers instead",
// `aiConsent.decline.lab`) is not built yet.
export type AiConsentDecline = 'chooseFoods' | 'notNow'

const declineLabelKey = { chooseFoods: 'snap.chooseFoodsInstead', notNow: 'common.notNow' } as const

const paragraphs = ['who', 'what', 'kept', 'lab', 'choice'] as const
const moreParagraphs = ['why', 'sent', 'whoWhere', 'howLong', 'rights', 'legal'] as const

export type AiConsentViewProps = {
  // Why it is asked again, in the first line: a major version change (15.5) or another country (RF-172). Null: no line.
  reason: PauseReason | null
  // The per-market checkbox variant (consent ruling 2; on for Azerbaijan): one unticked box labelled with the
  // agreement line instead of the statement, and the same button, never disabled.
  usesCheckbox: boolean
  decline: AiConsentDecline
  // While the decision is being stored; taps are ignored meanwhile.
  isSaving: boolean
  hasSaveError: boolean
  onAgree: () => void
  onDecline: () => void
  // ✕, swipe down or Android back: nothing is stored (15.3).
  onClose: () => void
}

// The bold lead words and the rest of the paragraph as one text, so a screen reader reads them together. Japanese
// leads end in a full-width colon and need no space.
const Paragraph = ({ lead, body, testID }: { lead: string; body: string; testID: string }) => (
  <AppText testID={testID}>
    <Text style={styles.lead}>{lead}</Text>
    {lead.endsWith('：') ? '' : ' '}
    {body}
  </AppText>
)

// The AI reading consent (snap-confirm 15.2, Dr. Fatima): a full-height sheet before anything is captured or sent.
// Nothing is pre-selected: the agreement line says what "Agree and continue" means and is directly above it. At every
// text size everything but ✕ scrolls together, so the whole explanation can be read on a small phone (15.7, consent
// ruling 2, RF-169). In a checkbox market the line is the box's label, in the same place; tapping the button unticked
// shows "Tick the box to continue.", and the secondary button is a "no" whether the box is ticked or not. Only that
// line or the save error may come between the agreement line and the button.
export const AiConsentView = ({ reason, usesCheckbox, decline, isSaving, hasSaveError, onAgree, onDecline, onClose }: AiConsentViewProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const [showsMore, setShowsMore] = useState(false)
  const [isTicked, setIsTicked] = useState(false)
  const messages = useAgreementMessages(hasSaveError ? 'saveError' : null)
  const whenIdle = (action: () => void) => () => {
    if (!isSaving) action()
  }
  const agree = () => {
    if (usesCheckbox && !isTicked) {
      messages.showTickBox()
      return
    }
    messages.onAnswer()
    onAgree()
  }
  const declineAnswer = () => {
    messages.onAnswer()
    onDecline()
  }

  const footerMessage = messages.isTickBoxShown ? 'tickBox' : messages.shownFailure

  // The two pages have their own `key`, or one would open where the other was scrolled to.
  if (showsMore) {
    return (
      <SnapFrame
        key="more"
        title={t('aiConsent.more.title')}
        onBack={() => setShowsMore(false)}
        backTestID="snap.aiConsent.more.back"
        testID="snap.aiConsent.more"
      >
        {moreParagraphs.map((name) => (
          <Paragraph
            key={name}
            lead={t(`aiConsent.more.${name}.lead`)}
            body={t(`aiConsent.more.${name}.body`, aiConsentPlaceholders)}
            testID={`snap.aiConsent.more.${name}`}
          />
        ))}
      </SnapFrame>
    )
  }

  return (
    <SnapFrame
      key="agreement"
      title={t('aiConsent.title')}
      hasPageTitle
      onClose={onClose}
      testID="snap.aiConsent"
      largeTextStep="aiConsent"
      scrollsAtEverySize
      keepsCloseVisible
      footerMessage={footerMessage}
      hasFooterMessageRoom={messages.room !== null}
      footer={
        <>
          {usesCheckbox ? (
            <ConsentCheckbox
              label={t('aiConsent.statementCheckbox', aiConsentPlaceholders)}
              isChecked={isTicked}
              testID="snap.aiConsent.checkbox"
              onToggle={() => {
                setIsTicked((ticked) => !ticked)
                messages.onBoxTap()
              }}
            />
          ) : (
            <AppText testID="snap.aiConsent.statement">{t('aiConsent.statement', aiConsentPlaceholders)}</AppText>
          )}
          {footerMessage === 'tickBox' ? <StatusMessage key="tickBox" text={t('aiConsent.tickBoxError')} notice={messages.tickBoxNotice} testID="snap.aiConsent.tickBoxError" /> : null}
          {messages.room ? <StatusMessageRoom key="room" text={t(messages.room === 'tickBox' ? 'aiConsent.tickBoxError' : 'aiConsent.saveError')} /> : null}
          {footerMessage === 'saveError' ? <StatusMessage key="saveError" text={t('aiConsent.saveError')} testID="snap.aiConsent.saveError" /> : null}
          <PrimaryButton label={t('aiConsent.agree')} onPress={whenIdle(agree)} testID="snap.aiConsent.agree" />
          <SecondaryButton label={t(declineLabelKey[decline])} onPress={whenIdle(declineAnswer)} testID="snap.aiConsent.decline" />
        </>
      }
    >
      {reason === 'textChanged' ? <AppText testID="snap.aiConsent.changed">{t('aiConsent.changed')}</AppText> : null}
      {reason === 'countryChanged' ? <AppText testID="snap.aiConsent.countryChanged">{t('aiConsent.countryChanged')}</AppText> : null}
      <View style={[styles.card, { backgroundColor: themeColors.card }]}>
        <AppText testID="snap.aiConsent.intro">{t('aiConsent.intro')}</AppText>
        {paragraphs.map((name) => (
          <Paragraph
            key={name}
            lead={t(`aiConsent.${name}.lead`)}
            body={t(`aiConsent.${name}.body`, aiConsentPlaceholders)}
            testID={`snap.aiConsent.paragraph.${name}`}
          />
        ))}
      </View>
      <TextLink label={t('aiConsent.readMore')} onPress={() => setShowsMore(true)} testID="snap.aiConsent.readMore" />
    </SnapFrame>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.card,
  },
  lead: {
    fontWeight: '600',
  },
})
