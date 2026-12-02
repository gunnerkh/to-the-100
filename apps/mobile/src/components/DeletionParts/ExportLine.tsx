import { useTranslation } from 'react-i18next'
import { TextLink } from '../OnboardingParts'

export type ExportLineProps = {
  // Leaves the delete screen the way Cancel does and lands on Me → Privacy and data, where the Export row is.
  onPress: () => void
  // Literal, so the e2e ID check sees it.
  testID: 'me.deleteHealth.exportLine' | 'me.deleteAccount.exportLine'
}

// "To keep a copy, export your data first." on step 1 of both deletes (W8): a link, not a step. It never starts the
// export itself: the person reads the Export row's notice that the file isn't protected once it leaves the app first
// (Dr. Fatima H6, approving Halimat's #148).
// TODO(Sulaman): the whole line is the link until a key holds the link words alone (Halimat: "export your data").
export const ExportLine = ({ onPress, testID }: ExportLineProps) => {
  const { t } = useTranslation()
  return <TextLink label={t('me.privacy.deleteAccount.exportLine')} onPress={onPress} role="link" testID={testID} />
}
