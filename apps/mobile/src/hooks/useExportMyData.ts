import { useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { ExportMyData } from '../exportFlow'
import { useAppLock } from './useAppLock'

/**
 * Export my data with app lock's check and its own reason line, `me.privacy.export.authReason` (other-screens "Export
 * my data", step 1). The reason is read when the prompt opens, so a language change since is used. One export at a
 * time: the same instance for the life of the screen.
 */
export const useExportMyData = (createExport: (confirmIdentity: () => Promise<boolean>) => ExportMyData): ExportMyData => {
  const { t } = useTranslation()
  const { confirmIdentity } = useAppLock()
  const confirmForExport = useRef(() => confirmIdentity(t('me.privacy.export.authReason')))
  confirmForExport.current = () => confirmIdentity(t('me.privacy.export.authReason'))
  return useMemo(() => createExport(() => confirmForExport.current()), [createExport])
}
