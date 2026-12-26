import { useEffect } from 'react'
import { AppState } from 'react-native'
import type { LanguageSetting } from '../languageChoice'

/**
 * Without a choice the app follows the phone's language, also when it was changed while the app was open. Once at the start
 * too: a choice that couldn't be read then is read again at once, not only after the person leaves and comes back.
 */
export const useLanguageRefresh = (setting: Pick<LanguageSetting, 'refresh'>) => {
  useEffect(() => {
    void setting.refresh()
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void setting.refresh()
    })
    return () => subscription.remove()
  }, [setting])
}
