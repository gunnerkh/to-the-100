import { useEffect } from 'react'
import { AppState } from 'react-native'
import type { LanguageSetting } from '../languageChoice'

/** Without a choice the app follows the phone's language, also when it was changed while the app was open. */
export const useLanguageRefresh = (setting: Pick<LanguageSetting, 'refresh'>) => {
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void setting.refresh()
    })
    return () => subscription.remove()
  }, [setting])
}
