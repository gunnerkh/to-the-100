import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, Text } from 'react-native'
import { aiConsentPlaceholders } from '../../consts'
import { AppText, PrimaryButton, SecondaryButton, StatusMessage, TextLink } from '../OnboardingParts'
import { SnapFrame } from './SnapFrame'

// Which secondary button the screen shows (snap-confirm 15.2): "Choose foods instead" from Snap or say and the
// gallery, "Not now" from the Drinks card microphone and from Me. Lab report import ("Type the numbers instead",
// `aiConsent.decline.lab`) is not built yet.
export type AiConsentDecline = 'chooseFoods' | 'notNow'

const declineLabelKey = { chooseFoods: 'snap.chooseFoodsInstead', notNow: 'common.notNow' } as const

const paragraphs = ['who', 'what', 'kept', 'lab', 'choice'] as const
const moreParagraphs = ['why', 'sent', 'whoWhere', 'howLong', 'rights', 'legal'] as const

export type AiConsentViewProps = {
  // After a major version change: the "We've changed how AI reading works" line first (15.5).
  isChanged: boolean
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
// Nothing is pre-selected and there is no checkbox: the agreement line says what "Agree and continue" means, and it
// sits in the sticky footer with the buttons, so it is always seen with them, also at 200% text (15.7).
export const AiConsentView = ({ isChanged, decline, isSaving, hasSaveError, onAgree, onDecline, onClose }: AiConsentViewProps) => {
  const { t } = useTranslation()
  const [showsMore, setShowsMore] = useState(false)
  const whenIdle = (action: () => void) => () => {
    if (!isSaving) action()
  }

  if (showsMore) {
    return (
      <SnapFrame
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
      title={t('aiConsent.title')}
      onClose={onClose}
      testID="snap.aiConsent"
      footer={
        <>
          {hasSaveError ? <StatusMessage text={t('aiConsent.saveError')} testID="snap.aiConsent.saveError" /> : null}
          <AppText testID="snap.aiConsent.statement">{t('aiConsent.statement', aiConsentPlaceholders)}</AppText>
          <PrimaryButton label={t('aiConsent.agree')} onPress={whenIdle(onAgree)} testID="snap.aiConsent.agree" />
          <SecondaryButton label={t(declineLabelKey[decline])} onPress={whenIdle(onDecline)} testID="snap.aiConsent.decline" />
        </>
      }
    >
      {isChanged ? <AppText testID="snap.aiConsent.changed">{t('aiConsent.changed')}</AppText> : null}
      <AppText testID="snap.aiConsent.intro">{t('aiConsent.intro')}</AppText>
      {paragraphs.map((name) => (
        <Paragraph
          key={name}
          lead={t(`aiConsent.${name}.lead`)}
          body={t(`aiConsent.${name}.body`, aiConsentPlaceholders)}
          testID={`snap.aiConsent.paragraph.${name}`}
        />
      ))}
      <TextLink label={t('aiConsent.readMore')} onPress={() => setShowsMore(true)} testID="snap.aiConsent.readMore" />
    </SnapFrame>
  )
}

const styles = StyleSheet.create({
  lead: {
    fontWeight: '700',
  },
})
